import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import { db, initDatabase, initializeStudentAcademicRecords } from './server/db.ts';
import {
  createSession,
  destroySession,
  getSessionFromHeader,
  hashPassword,
  optionalAuth,
  requireAuth,
  requireRole,
  sanitizeExternalHttpUrl,
  validateSafeDataUrl,
  verifyEnvPasscode,
  verifyPassword,
} from './server/security.ts';
import type { AuthedRequest } from './server/security.ts';
import { runCampusAIChat } from './server/ai.ts';
import type { ChatHistoryTurn } from './server/ai.ts';

initDatabase();

const app = express();
app.use(express.json({ limit: '4mb' }));

// Live SSE Notification Hub
interface SSEClient {
  id: string;
  userId: number | null;
  res: Response;
}
const sseClients = new Set<SSEClient>();

function broadcastNotification(notif: {
  userId: number | null;
  title: string;
  message: string;
  category: string;
  targetModule: string;
}): void {
  const info = db
    .prepare(
      'INSERT INTO notifications (user_id, title, message, category, target_module) VALUES (?, ?, ?, ?, ?)'
    )
    .run(notif.userId, notif.title, notif.message, notif.category, notif.targetModule);

  const created = db.prepare('SELECT * FROM notifications WHERE id = ?').get(info.lastInsertRowid);
  const payload = `data: ${JSON.stringify(created)}\n\n`;

  for (const client of sseClients) {
    if (notif.userId === null || client.userId === notif.userId) {
      try {
        client.res.write(payload);
      } catch {
        sseClients.delete(client);
      }
    }
  }
}

// ==========================================
// 1. AUTHENTICATION & FIRST-RUN CLAIM FLOW
// ==========================================
app.get('/api/auth/bootstrap-status', (_req: Request, res: Response) => {
  const adminRow = db.prepare("SELECT email, password_hash FROM users WHERE role = 'admin' LIMIT 1").get() as
    | { email: string; password_hash: string | null }
    | undefined;
  const facultyRow = db.prepare("SELECT email, password_hash FROM users WHERE role = 'faculty' LIMIT 1").get() as
    | { email: string; password_hash: string | null }
    | undefined;
  const studentRow = db
    .prepare("SELECT email, password_hash FROM users WHERE email = 'student@scetngp.edu.in' LIMIT 1")
    .get() as { email: string; password_hash: string | null } | undefined;

  const envAdminConfigured = Boolean(process.env.CAMPUS360_ADMIN_PASSCODE?.trim());

  res.json({
    envAdminConfigured,
    adminClaimed: envAdminConfigured || Boolean(adminRow?.password_hash),
    adminEmail: adminRow?.email ?? 'admin@scetngp.edu.in',
    facultyClaimed: Boolean(facultyRow?.password_hash),
    facultyEmail: facultyRow?.email ?? 'faculty@scetngp.edu.in',
    sampleStudentClaimed: Boolean(studentRow?.password_hash),
    sampleStudentEmail: studentRow?.email ?? 'student@scetngp.edu.in',
  });
});

app.post('/api/auth/claim-role', (req: Request, res: Response) => {
  const { role, password } = req.body as { role?: string; password?: string };
  if (!role || !['admin', 'faculty', 'student'].includes(role)) {
    res.status(400).json({ error: 'Valid role (student, faculty, admin) is required.' });
    return;
  }
  if (!password || String(password).trim().length < 6) {
    res.status(400).json({ error: 'Choose a password of at least 6 characters.' });
    return;
  }

  if (role === 'admin' && process.env.CAMPUS360_ADMIN_PASSCODE?.trim()) {
    res.status(403).json({ error: 'Admin passcode is already managed via server environment configuration.' });
    return;
  }

  const targetEmail =
    role === 'admin'
      ? 'admin@scetngp.edu.in'
      : role === 'faculty'
      ? 'faculty@scetngp.edu.in'
      : 'student@scetngp.edu.in';

  const existing = db
    .prepare('SELECT id, email, password_hash, role, full_name, department_code, roll_or_emp_id, semester, phone FROM users WHERE email = ?')
    .get(targetEmail) as
    | {
        id: number;
        email: string;
        password_hash: string | null;
        role: 'student' | 'faculty' | 'admin';
        full_name: string;
        department_code: string;
        roll_or_emp_id: string;
        semester: number;
        phone: string;
      }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Role profile not found.' });
    return;
  }
  if (existing.password_hash) {
    res.status(409).json({ error: 'This account has already been claimed. Please sign in with your password.' });
    return;
  }

  const hashed = hashPassword(String(password));
  const updated = db
    .prepare('UPDATE users SET password_hash = ? WHERE id = ? AND password_hash IS NULL')
    .run(hashed, existing.id);

  if (updated.changes === 0) {
    res.status(409).json({ error: 'Account was already claimed.' });
    return;
  }

  const token = createSession(existing);
  res.json({
    token,
    user: {
      id: existing.id,
      email: existing.email,
      role: existing.role,
      full_name: existing.full_name,
      department_code: existing.department_code,
      roll_or_emp_id: existing.roll_or_emp_id,
      semester: existing.semester,
      phone: existing.phone,
    },
  });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const { full_name, email, password, department_code, roll_or_emp_id, semester, phone } = req.body as Record<
    string,
    unknown
  >;

  const cleanName = String(full_name ?? '').trim();
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const cleanPass = String(password ?? '');
  const cleanDept = String(department_code ?? 'CSE').trim().toUpperCase();
  const cleanRoll = String(roll_or_emp_id ?? '').trim().toUpperCase();
  const cleanSem = Math.min(8, Math.max(1, Number(semester ?? 6) || 6));
  const cleanPhone = String(phone ?? '').trim().slice(0, 20);

  if (!cleanName || !cleanEmail.includes('@') || cleanPass.length < 6 || !cleanRoll) {
    res.status(400).json({
      error: 'Full name, valid college email, enrollment ID, and a password (min 6 chars) are required.',
    });
    return;
  }

  const dup = db
    .prepare('SELECT id FROM users WHERE email = ? OR roll_or_emp_id = ?')
    .get(cleanEmail, cleanRoll);
  if (dup) {
    res.status(409).json({ error: 'An account with this email or enrollment number already exists.' });
    return;
  }

  const hashed = hashPassword(cleanPass);
  const info = db
    .prepare(`
      INSERT INTO users (email, password_hash, role, full_name, department_code, roll_or_emp_id, semester, phone)
      VALUES (?, ?, 'student', ?, ?, ?, ?, ?)
    `)
    .run(cleanEmail, hashed, cleanName, cleanDept, cleanRoll, cleanSem, cleanPhone);

  const userId = Number(info.lastInsertRowid);
  initializeStudentAcademicRecords(userId, cleanDept);

  const user = {
    id: userId,
    email: cleanEmail,
    role: 'student' as const,
    full_name: cleanName,
    department_code: cleanDept,
    roll_or_emp_id: cleanRoll,
    semester: cleanSem,
    phone: cleanPhone,
  };

  const token = createSession(user);
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const { email, password, expectedRole } = req.body as {
    email?: string;
    password?: string;
    expectedRole?: string;
  };
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const cleanPass = String(password ?? '');

  if (!cleanEmail || !cleanPass) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const user = db
    .prepare(
      'SELECT id, email, password_hash, role, full_name, department_code, roll_or_emp_id, semester, phone FROM users WHERE email = ?'
    )
    .get(cleanEmail) as
    | {
        id: number;
        email: string;
        password_hash: string | null;
        role: 'student' | 'faculty' | 'admin';
        full_name: string;
        department_code: string;
        roll_or_emp_id: string;
        semester: number;
        phone: string;
      }
    | undefined;

  if (!user) {
    res.status(401).json({ error: 'Invalid credentials.' });
    return;
  }

  if (expectedRole && user.role !== expectedRole) {
    res.status(403).json({
      error: `This account belongs to the ${user.role.toUpperCase()} portal. Please select the ${user.role} tab.`,
    });
    return;
  }

  const envAdminPass = process.env.CAMPUS360_ADMIN_PASSCODE?.trim();
  let authenticated = false;

  if (user.role === 'admin' && envAdminPass) {
    authenticated = verifyEnvPasscode(cleanPass, envAdminPass);
  } else if (user.password_hash) {
    authenticated = verifyPassword(cleanPass, user.password_hash);
  } else {
    res.status(428).json({
      error: 'This initial portal profile has not been claimed yet. Use the First-Run Account Setup panel to set its password.',
    });
    return;
  }

  if (!authenticated) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = createSession(user);
  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
      department_code: user.department_code,
      roll_or_emp_id: user.roll_or_emp_id,
      semester: user.semester,
      phone: user.phone,
    },
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = db
    .prepare(
      'SELECT id, email, role, full_name, department_code, roll_or_emp_id, semester, phone FROM users WHERE id = ?'
    )
    .get(req.sessionUser!.userId);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({ user });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  destroySession(req.headers.authorization);
  res.json({ ok: true });
});

// ==========================================
// 2. OVERVIEW, GLOBAL SEARCH & NOTIFICATIONS
// ==========================================
app.get('/api/overview', (_req: Request, res: Response) => {
  const departments = db.prepare('SELECT * FROM departments ORDER BY id ASC').all();
  const notices = db.prepare('SELECT id, title, category, department_code, content, priority, deadline_date, attachment_name, posted_by, created_at FROM notices ORDER BY id DESC LIMIT 6').all();
  const events = db.prepare(`
    SELECT e.*, (SELECT COUNT(*) FROM event_registrations r WHERE r.event_id = e.id) AS registered_count
    FROM events e
    ORDER BY e.event_date ASC LIMIT 6
  `).all();
  const calendar = db.prepare('SELECT * FROM academic_calendar ORDER BY start_date ASC LIMIT 6').all();

  const stats = {
    departments: (db.prepare('SELECT COUNT(*) as c FROM departments').get() as { c: number }).c,
    activeNotices: (db.prepare('SELECT COUNT(*) as c FROM notices').get() as { c: number }).c,
    upcomingEvents: (db.prepare('SELECT COUNT(*) as c FROM events').get() as { c: number }).c,
    libraryTitles: (db.prepare('SELECT COALESCE(SUM(total_copies), 0) as c FROM library_books').get() as { c: number }).c,
    busRoutes: (db.prepare('SELECT COUNT(*) as c FROM bus_routes').get() as { c: number }).c,
    smartLabs: (db.prepare('SELECT COUNT(*) as c FROM classrooms_labs').get() as { c: number }).c,
  };

  res.json({ departments, notices, events, calendar, stats });
});

app.get('/api/search', (req: Request, res: Response) => {
  const q = String(req.query.q ?? '').trim();
  if (!q) {
    res.json({ results: [] });
    return;
  }
  const like = `%${q}%`;

  const notices = db
    .prepare('SELECT id, title, category AS subtitle FROM notices WHERE title LIKE ? OR content LIKE ? LIMIT 4')
    .all(like, like)
    .map((r: unknown) => ({ ...(r as object), module: 'notices', type: 'Notice' }));

  const events = db
    .prepare('SELECT id, title, venue AS subtitle FROM events WHERE title LIKE ? OR description LIKE ? LIMIT 4')
    .all(like, like)
    .map((r: unknown) => ({ ...(r as object), module: 'events', type: 'Event' }));

  const books = db
    .prepare('SELECT id, title, author AS subtitle FROM library_books WHERE title LIKE ? OR author LIKE ? LIMIT 4')
    .all(like, like)
    .map((r: unknown) => ({ ...(r as object), module: 'library', type: 'Library Book' }));

  const canteen = db
    .prepare('SELECT id, name AS title, category AS subtitle FROM canteen_items WHERE name LIKE ? OR description LIKE ? LIMIT 4')
    .all(like, like)
    .map((r: unknown) => ({ ...(r as object), module: 'canteen', type: 'Canteen Menu' }));

  const labs = db
    .prepare('SELECT id, name AS title, room_code AS subtitle FROM classrooms_labs WHERE name LIKE ? OR room_code LIKE ? LIMIT 4')
    .all(like, like)
    .map((r: unknown) => ({ ...(r as object), module: 'labs', type: 'Lab / Classroom' }));

  const buses = db
    .prepare('SELECT id, route_name AS title, bus_number AS subtitle FROM bus_routes WHERE route_name LIKE ? OR stops_schedule LIKE ? LIMIT 4')
    .all(like, like)
    .map((r: unknown) => ({ ...(r as object), module: 'bus', type: 'Bus Route' }));

  res.json({ results: [...notices, ...events, ...books, ...canteen, ...labs, ...buses] });
});

app.get('/api/notifications', optionalAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.sessionUser?.userId ?? null;
  const rows = uid
    ? db
        .prepare('SELECT * FROM notifications WHERE user_id IS NULL OR user_id = ? ORDER BY id DESC LIMIT 25')
        .all(uid)
    : db.prepare('SELECT * FROM notifications WHERE user_id IS NULL ORDER BY id DESC LIMIT 15').all();
  res.json({ notifications: rows });
});

app.post('/api/notifications/:id/read', optionalAuth, (req: Request, res: Response) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

app.get('/api/notifications/stream', (req: Request, res: Response) => {
  const token = typeof req.query.token === 'string' ? `Bearer ${req.query.token}` : req.headers.authorization;
  const session = getSessionFromHeader(token);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const client: SSEClient = {
    id: `${Date.now()}-${Math.random()}`,
    userId: session?.userId ?? null,
    res,
  };
  sseClients.add(client);
  res.write(`data: ${JSON.stringify({ type: 'connected' })}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(client);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(client);
  });
});

// ==========================================
// 3. SMART NOTICE BOARD
// ==========================================
app.get('/api/notices', (_req: Request, res: Response) => {
  const notices = db.prepare('SELECT * FROM notices ORDER BY id DESC').all();
  res.json({ notices });
});

app.post('/api/notices', requireRole('faculty', 'admin'), (req: AuthedRequest, res: Response) => {
  try {
    const { title, category, department_code, content, priority, deadline_date, attachment_name, attachment_data } =
      req.body as Record<string, string | undefined>;

    if (!title?.trim() || !content?.trim()) {
      res.status(400).json({ error: 'Notice title and content are required.' });
      return;
    }

    const validData = validateSafeDataUrl(attachment_data);
    const info = db
      .prepare(`
        INSERT INTO notices (title, category, department_code, content, priority, deadline_date, attachment_name, attachment_data, posted_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        title.trim(),
        (category || 'Announcement').trim(),
        (department_code || 'ALL').trim(),
        content.trim(),
        (priority || 'Standard').trim(),
        deadline_date || null,
        validData ? (attachment_name || 'Attachment') : null,
        validData,
        req.sessionUser!.fullName
      );

    broadcastNotification({
      userId: null,
      title: `New Notice: ${title.trim()}`,
      message: `Published by ${req.sessionUser!.fullName} (${department_code || 'ALL'})`,
      category: 'Notice',
      targetModule: 'notices',
    });

    const created = db.prepare('SELECT * FROM notices WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ notice: created });
  } catch (e: unknown) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Invalid notice payload.' });
  }
});

app.delete('/api/notices/:id', requireRole('faculty', 'admin'), (req: Request, res: Response) => {
  db.prepare('DELETE FROM notices WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ==========================================
// 4. EVENTS & ACTIVITIES
// ==========================================
app.get('/api/events', optionalAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.sessionUser?.userId ?? -1;
  const events = db
    .prepare(`
      SELECT e.*,
        (SELECT COUNT(*) FROM event_registrations r WHERE r.event_id = e.id) AS registered_count,
        EXISTS(SELECT 1 FROM event_registrations r WHERE r.event_id = e.id AND r.user_id = ?) AS is_registered
      FROM events e
      ORDER BY e.event_date ASC
    `)
    .all(uid);
  res.json({ events });
});

app.post('/api/events', requireRole('faculty', 'admin'), (req: AuthedRequest, res: Response) => {
  const { title, category, description, event_date, event_time, venue, organizer, capacity } = req.body as Record<
    string,
    unknown
  >;
  if (!String(title ?? '').trim() || !String(event_date ?? '').trim() || !String(venue ?? '').trim()) {
    res.status(400).json({ error: 'Title, date, and venue are required.' });
    return;
  }
  const info = db
    .prepare(`
      INSERT INTO events (title, category, description, event_date, event_time, venue, organizer, capacity)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      String(title).trim(),
      String(category || 'Technical').trim(),
      String(description || '').trim(),
      String(event_date).trim(),
      String(event_time || '10:00 AM').trim(),
      String(venue).trim(),
      String(organizer || req.sessionUser!.fullName).trim(),
      Math.max(10, Number(capacity || 100))
    );

  broadcastNotification({
    userId: null,
    title: `Event Announced: ${String(title).trim()}`,
    message: `Scheduled on ${String(event_date).trim()} at ${String(venue).trim()}`,
    category: 'Event',
    targetModule: 'events',
  });

  res.status(201).json({ id: info.lastInsertRowid });
});

app.post('/api/events/:id/register', requireAuth, (req: AuthedRequest, res: Response) => {
  const eventId = Number(req.params.id);
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as
    | { id: number; title: string; capacity: number }
    | undefined;
  if (!event) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  const count = (
    db.prepare('SELECT COUNT(*) as c FROM event_registrations WHERE event_id = ?').get(eventId) as { c: number }
  ).c;
  if (count >= event.capacity) {
    res.status(400).json({ error: 'Event capacity reached.' });
    return;
  }

  try {
    db.prepare('INSERT INTO event_registrations (event_id, user_id, team_or_note) VALUES (?, ?, ?)').run(
      eventId,
      req.sessionUser!.userId,
      String((req.body as { note?: string })?.note ?? '').trim()
    );

    broadcastNotification({
      userId: req.sessionUser!.userId,
      title: 'Event Registration Confirmed',
      message: `Your participation for "${event.title}" is confirmed.`,
      category: 'Event',
      targetModule: 'events',
    });

    res.status(201).json({ ok: true });
  } catch {
    res.status(409).json({ error: 'You are already registered for this event.' });
  }
});

app.delete('/api/events/:id', requireRole('admin'), (req: Request, res: Response) => {
  db.prepare('DELETE FROM events WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ==========================================
// 5. SMART CANTEEN
// ==========================================
app.get('/api/canteen/items', (_req: Request, res: Response) => {
  const items = db.prepare('SELECT * FROM canteen_items ORDER BY category ASC, id ASC').all();
  res.json({ items });
});

app.post('/api/canteen/items', requireRole('admin'), (req: Request, res: Response) => {
  const { name, category, price, prep_mins, is_veg, description } = req.body as Record<string, unknown>;
  if (!String(name ?? '').trim() || Number(price) <= 0) {
    res.status(400).json({ error: 'Valid item name and price are required.' });
    return;
  }
  const info = db
    .prepare(
      'INSERT INTO canteen_items (name, category, price, prep_mins, available, is_veg, description) VALUES (?, ?, ?, ?, 1, ?, ?)'
    )
    .run(
      String(name).trim(),
      String(category || 'Quick Bites').trim(),
      Number(price),
      Number(prep_mins || 8),
      is_veg === false ? 0 : 1,
      String(description || '').trim()
    );
  res.status(201).json({ id: info.lastInsertRowid });
});

app.patch('/api/canteen/items/:id', requireRole('admin'), (req: Request, res: Response) => {
  const { available, price } = req.body as { available?: boolean; price?: number };
  if (typeof available === 'boolean') {
    db.prepare('UPDATE canteen_items SET available = ? WHERE id = ?').run(available ? 1 : 0, Number(req.params.id));
  }
  if (typeof price === 'number' && price > 0) {
    db.prepare('UPDATE canteen_items SET price = ? WHERE id = ?').run(price, Number(req.params.id));
  }
  res.json({ ok: true });
});

app.get('/api/canteen/orders', requireAuth, (req: AuthedRequest, res: Response) => {
  const orders =
    req.sessionUser!.role === 'admin'
      ? db
          .prepare(`
            SELECT o.*, u.full_name, u.roll_or_emp_id
            FROM canteen_orders o
            JOIN users u ON u.id = o.user_id
            ORDER BY o.id DESC
          `)
          .all()
      : db
          .prepare('SELECT * FROM canteen_orders WHERE user_id = ? ORDER BY id DESC')
          .all(req.sessionUser!.userId);
  res.json({ orders });
});

app.post('/api/canteen/orders', requireAuth, (req: AuthedRequest, res: Response) => {
  const { items, pickup_time } = req.body as {
    items?: Array<{ id: number; qty: number }>;
    pickup_time?: string;
  };
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Add at least one item to place an order.' });
    return;
  }

  let total = 0;
  const verifiedLines: Array<{ name: string; qty: number; price: number }> = [];
  for (const line of items) {
    const row = db
      .prepare('SELECT id, name, price, available FROM canteen_items WHERE id = ?')
      .get(Number(line.id)) as { id: number; name: string; price: number; available: number } | undefined;
    if (!row || !row.available) {
      res.status(400).json({ error: 'One or more selected menu items are currently unavailable.' });
      return;
    }
    const qty = Math.min(20, Math.max(1, Number(line.qty) || 1));
    total += row.price * qty;
    verifiedLines.push({ name: row.name, qty, price: row.price });
  }

  const tokenNum = `TKN-${Math.floor(100 + Math.random() * 900)}`;
  const info = db
    .prepare(`
      INSERT INTO canteen_orders (token_number, user_id, items_json, total_amount, pickup_time, status)
      VALUES (?, ?, ?, ?, ?, 'Preparing')
    `)
    .run(
      tokenNum,
      req.sessionUser!.userId,
      JSON.stringify(verifiedLines),
      total,
      String(pickup_time || 'Next Break (15 mins)').trim()
    );

  broadcastNotification({
    userId: req.sessionUser!.userId,
    title: `Canteen Order ${tokenNum} Placed`,
    message: `Total ₹${total} · Pickup at ${String(pickup_time || 'Next Break')}`,
    category: 'Canteen',
    targetModule: 'canteen',
  });

  res.status(201).json({ id: info.lastInsertRowid, token_number: tokenNum });
});

app.patch('/api/canteen/orders/:id', requireRole('admin'), (req: Request, res: Response) => {
  const { status } = req.body as { status?: string };
  const orderId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM canteen_orders WHERE id = ?').get(orderId) as
    | { user_id: number; token_number: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const cleanStatus = String(status || 'Ready for Pickup').trim();
  db.prepare('UPDATE canteen_orders SET status = ? WHERE id = ?').run(cleanStatus, orderId);

  broadcastNotification({
    userId: existing.user_id,
    title: `Canteen Token ${existing.token_number}: ${cleanStatus}`,
    message: `Your Smart Canteen order status is now "${cleanStatus}".`,
    category: 'Canteen',
    targetModule: 'canteen',
  });

  res.json({ ok: true });
});

// ==========================================
// 6. SCHOLARSHIP PORTAL
// ==========================================
app.get('/api/scholarships', optionalAuth, (req: AuthedRequest, res: Response) => {
  const scholarships = db.prepare('SELECT * FROM scholarships ORDER BY deadline ASC').all();
  const applications = req.sessionUser
    ? req.sessionUser.role === 'admin'
      ? db
          .prepare(`
            SELECT a.*, s.title AS scholarship_title, u.full_name, u.roll_or_emp_id
            FROM scholarship_applications a
            JOIN scholarships s ON s.id = a.scholarship_id
            JOIN users u ON u.id = a.user_id
            ORDER BY a.id DESC
          `)
          .all()
      : db
          .prepare(`
            SELECT a.*, s.title AS scholarship_title
            FROM scholarship_applications a
            JOIN scholarships s ON s.id = a.scholarship_id
            WHERE a.user_id = ?
            ORDER BY a.id DESC
          `)
          .all(req.sessionUser.userId)
    : [];

  res.json({ scholarships, applications });
});

app.post('/api/scholarships', requireRole('admin'), (req: Request, res: Response) => {
  const { title, provider, benefit, eligibility, required_docs, deadline, official_url } = req.body as Record<
    string,
    string | undefined
  >;
  if (!title?.trim() || !deadline?.trim()) {
    res.status(400).json({ error: 'Title and deadline are required.' });
    return;
  }
  const safeUrl = sanitizeExternalHttpUrl(official_url) || 'https://scholarships.gov.in';
  const info = db
    .prepare(`
      INSERT INTO scholarships (title, provider, benefit, eligibility, required_docs, deadline, official_url)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      title.trim(),
      (provider || 'SCET / Govt Portal').trim(),
      (benefit || 'Tuition Support').trim(),
      (eligibility || 'Enrolled B.Tech Students').trim(),
      (required_docs || 'Bonafide & Income Certificate').trim(),
      deadline.trim(),
      safeUrl
    );

  broadcastNotification({
    userId: null,
    title: `New Scholarship: ${title.trim()}`,
    message: `Application deadline: ${deadline.trim()}`,
    category: 'Scholarship',
    targetModule: 'scholarships',
  });

  res.status(201).json({ id: info.lastInsertRowid });
});

app.post('/api/scholarships/:id/apply', requireAuth, (req: AuthedRequest, res: Response) => {
  const schId = Number(req.params.id);
  const { annual_income, category, document_ref } = req.body as Record<string, string | undefined>;
  if (!annual_income?.trim() || !document_ref?.trim()) {
    res.status(400).json({ error: 'Annual income and official portal application/document reference ID are required.' });
    return;
  }
  try {
    db.prepare(`
      INSERT INTO scholarship_applications (scholarship_id, user_id, annual_income, category, document_ref)
      VALUES (?, ?, ?, ?, ?)
    `).run(schId, req.sessionUser!.userId, annual_income.trim(), (category || 'General').trim(), document_ref.trim());
    res.status(201).json({ ok: true });
  } catch {
    res.status(409).json({ error: 'You have already logged an application tracking entry for this scholarship.' });
  }
});

app.patch('/api/scholarships/applications/:id', requireRole('admin'), (req: Request, res: Response) => {
  const { status } = req.body as { status?: string };
  const appId = Number(req.params.id);
  const row = db.prepare('SELECT user_id FROM scholarship_applications WHERE id = ?').get(appId) as
    | { user_id: number }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }
  db.prepare('UPDATE scholarship_applications SET status = ? WHERE id = ?').run(
    String(status || 'Verified by Institute').trim(),
    appId
  );
  broadcastNotification({
    userId: row.user_id,
    title: 'Scholarship Application Updated',
    message: `Status changed to: ${String(status || 'Verified by Institute').trim()}`,
    category: 'Scholarship',
    targetModule: 'scholarships',
  });
  res.json({ ok: true });
});

// ==========================================
// 7. CLEANLINESS, WASHROOM, WATER HYGIENE & GRIEVANCE
// ==========================================
app.get('/api/water-inspections', (_req: Request, res: Response) => {
  const inspections = db.prepare('SELECT * FROM water_inspections ORDER BY id ASC').all();
  res.json({ inspections });
});

app.post('/api/water-inspections', requireRole('faculty', 'admin'), (req: AuthedRequest, res: Response) => {
  const { station_code, station_name, building, floor, tds_ppm, filter_stage_status, verified_status, remarks } =
    req.body as Record<string, unknown>;
  if (!String(station_code ?? '').trim() || !String(station_name ?? '').trim()) {
    res.status(400).json({ error: 'Station code and name are required.' });
    return;
  }
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
  db.prepare(`
    INSERT INTO water_inspections (station_code, station_name, building, floor, last_inspected_at, inspector_name, tds_ppm, filter_stage_status, verified_status, remarks)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(station_code) DO UPDATE SET
      last_inspected_at = excluded.last_inspected_at,
      inspector_name = excluded.inspector_name,
      tds_ppm = excluded.tds_ppm,
      filter_stage_status = excluded.filter_stage_status,
      verified_status = excluded.verified_status,
      remarks = excluded.remarks
  `).run(
    String(station_code).trim().toUpperCase(),
    String(station_name).trim(),
    String(building || 'Main Academic Block').trim(),
    String(floor || 'Ground Floor').trim(),
    nowStr,
    req.sessionUser!.fullName,
    Number(tds_ppm || 90),
    String(filter_stage_status || 'UV + RO Active').trim(),
    String(verified_status || 'Verified Safe').trim(),
    String(remarks || 'Verified physical water test completed.').trim()
  );
  res.status(201).json({ ok: true });
});

app.get('/api/complaints', optionalAuth, (req: AuthedRequest, res: Response) => {
  const moduleType = typeof req.query.module_type === 'string' ? req.query.module_type : null;
  const session = req.sessionUser;

  let rows = db
    .prepare(`
      SELECT c.*, u.full_name AS reporter_name
      FROM complaints c
      LEFT JOIN users u ON u.id = c.user_id
      ${moduleType ? 'WHERE c.module_type = ?' : ''}
      ORDER BY c.id DESC
    `)
    .all(...(moduleType ? [moduleType] : [])) as Array<Record<string, unknown>>;

  // Enforce strict confidentiality & anonymity rules
  rows = rows
    .filter((row) => {
      if (row.module_type === 'grievance' || row.is_confidential === 1) {
        if (!session) return false;
        if (session.role === 'admin') return true;
        return row.user_id === session.userId;
      }
      return true;
    })
    .map((row) => ({
      ...row,
      reporter_name: row.is_anonymous ? 'Anonymous Campus Report' : row.reporter_name || 'Campus Member',
    }));

  res.json({ complaints: rows });
});

app.post('/api/complaints', optionalAuth, (req: AuthedRequest, res: Response) => {
  try {
    const { module_type, category, building, floor_or_area, description, image_data, is_anonymous, is_confidential } =
      req.body as Record<string, unknown>;

    const mod = String(module_type || 'cleanliness');
    if (!['cleanliness', 'washroom', 'water', 'grievance'].includes(mod)) {
      res.status(400).json({ error: 'Invalid complaint module.' });
      return;
    }
    if (mod === 'grievance' && !req.sessionUser) {
      res.status(401).json({ error: 'Please sign in to submit a confidential student grievance.' });
      return;
    }
    if (!String(description ?? '').trim() || !String(building ?? '').trim()) {
      res.status(400).json({ error: 'Building location and issue description are required.' });
      return;
    }

    const validImage = validateSafeDataUrl(image_data as string | undefined);
    const prefix =
      mod === 'cleanliness' ? 'CLN' : mod === 'washroom' ? 'WSH' : mod === 'water' ? 'WTR' : 'GRV';
    const ticketCode = `${prefix}-2026-${Math.floor(100 + Math.random() * 899)}`;

    const anonFlag = Boolean(is_anonymous) ? 1 : 0;
    const confFlag = mod === 'grievance' || Boolean(is_confidential) ? 1 : 0;

    const info = db
      .prepare(`
        INSERT INTO complaints (ticket_code, module_type, category, building, floor_or_area, description, image_data, is_anonymous, is_confidential, user_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        ticketCode,
        mod,
        String(category || 'General Maintenance').trim(),
        String(building).trim(),
        String(floor_or_area || 'Ground Floor').trim(),
        String(description).trim(),
        validImage,
        anonFlag,
        confFlag,
        req.sessionUser?.userId ?? null
      );

    if (req.sessionUser) {
      broadcastNotification({
        userId: req.sessionUser.userId,
        title: `Ticket ${ticketCode} Logged`,
        message: `Your ${mod} report at ${String(building).trim()} has been queued for action.`,
        category: 'Complaint',
        targetModule: mod,
      });
    }

    res.status(201).json({ id: info.lastInsertRowid, ticket_code: ticketCode });
  } catch (e: unknown) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Invalid report upload.' });
  }
});

app.patch('/api/complaints/:id', requireRole('faculty', 'admin'), (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { status, assigned_staff, resolution_note } = req.body as Record<string, string | undefined>;

  const existing = db.prepare('SELECT * FROM complaints WHERE id = ?').get(id) as
    | { user_id: number | null; ticket_code: string; module_type: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Complaint ticket not found.' });
    return;
  }

  db.prepare(`
    UPDATE complaints
    SET status = COALESCE(?, status),
        assigned_staff = COALESCE(?, assigned_staff),
        resolution_note = COALESCE(?, resolution_note),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(status?.trim() || null, assigned_staff?.trim() || null, resolution_note?.trim() || null, id);

  if (existing.user_id) {
    broadcastNotification({
      userId: existing.user_id,
      title: `Ticket ${existing.ticket_code} Updated`,
      message: `Status: ${status || 'Updated'} ${resolution_note ? `· ${resolution_note}` : ''}`,
      category: 'Complaint',
      targetModule: existing.module_type,
    });
  }

  res.json({ ok: true });
});

// ==========================================
// 8. SMART ATTENDANCE
// ==========================================
app.get('/api/attendance', requireAuth, (req: AuthedRequest, res: Response) => {
  const subjects = db.prepare('SELECT * FROM subjects ORDER BY code ASC').all();
  if (req.sessionUser!.role === 'student') {
    initializeStudentAcademicRecords(req.sessionUser!.userId);
    const records = db
      .prepare(`
        SELECT a.*, s.code, s.name, s.faculty_name
        FROM attendance_summary a
        JOIN subjects s ON s.id = a.subject_id
        WHERE a.user_id = ?
        ORDER BY s.code ASC
      `)
      .all(req.sessionUser!.userId);

    const corrections = db
      .prepare(`
        SELECT c.*, s.code AS subject_code, s.name AS subject_name
        FROM attendance_corrections c
        JOIN subjects s ON s.id = c.subject_id
        WHERE c.user_id = ?
        ORDER BY c.id DESC
      `)
      .all(req.sessionUser!.userId);

    res.json({ subjects, records, corrections });
    return;
  }

  // Faculty / Admin roster view
  const roster = db
    .prepare(`
      SELECT a.*, u.full_name, u.roll_or_emp_id, u.department_code, s.code, s.name
      FROM attendance_summary a
      JOIN users u ON u.id = a.user_id
      JOIN subjects s ON s.id = a.subject_id
      WHERE u.role = 'student'
      ORDER BY u.roll_or_emp_id ASC, s.code ASC
    `)
    .all();

  const corrections = db
    .prepare(`
      SELECT c.*, u.full_name, u.roll_or_emp_id, s.code AS subject_code, s.name AS subject_name
      FROM attendance_corrections c
      JOIN users u ON u.id = c.user_id
      JOIN subjects s ON s.id = c.subject_id
      ORDER BY c.id DESC
    `)
    .all();

  res.json({ subjects, records: roster, corrections });
});

app.post('/api/attendance/mark', requireRole('faculty', 'admin'), (req: Request, res: Response) => {
  const { record_id, present } = req.body as { record_id?: number; present?: boolean };
  const row = db.prepare('SELECT * FROM attendance_summary WHERE id = ?').get(Number(record_id)) as
    | { id: number; user_id: number; attended_classes: number; total_classes: number }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Attendance record not found.' });
    return;
  }
  const nextAtt = row.attended_classes + (present ? 1 : 0);
  const nextTot = row.total_classes + 1;
  db.prepare(
    "UPDATE attendance_summary SET attended_classes = ?, total_classes = ?, last_updated = datetime('now') WHERE id = ?"
  ).run(nextAtt, nextTot, row.id);
  res.json({ ok: true });
});

app.post('/api/attendance/corrections', requireRole('student'), (req: AuthedRequest, res: Response) => {
  const { subject_id, date_of_class, reason } = req.body as {
    subject_id?: number;
    date_of_class?: string;
    reason?: string;
  };
  if (!subject_id || !date_of_class?.trim() || !reason?.trim()) {
    res.status(400).json({ error: 'Subject, class date, and justification reason are required.' });
    return;
  }
  db.prepare('INSERT INTO attendance_corrections (user_id, subject_id, date_of_class, reason) VALUES (?, ?, ?, ?)').run(
    req.sessionUser!.userId,
    Number(subject_id),
    date_of_class.trim(),
    reason.trim()
  );
  res.status(201).json({ ok: true });
});

app.patch('/api/attendance/corrections/:id', requireRole('faculty', 'admin'), (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { approve, faculty_remark } = req.body as { approve?: boolean; faculty_remark?: string };
  const corr = db.prepare('SELECT * FROM attendance_corrections WHERE id = ?').get(id) as
    | { user_id: number; subject_id: number; status: string }
    | undefined;
  if (!corr) {
    res.status(404).json({ error: 'Correction request not found.' });
    return;
  }

  const newStatus = approve ? 'Approved & Credited' : 'Declined';
  db.prepare('UPDATE attendance_corrections SET status = ?, faculty_remark = ? WHERE id = ?').run(
    newStatus,
    String(faculty_remark || '').trim(),
    id
  );

  if (approve && corr.status === 'Pending Faculty Review') {
    db.prepare(
      'UPDATE attendance_summary SET attended_classes = MIN(total_classes, attended_classes + 1) WHERE user_id = ? AND subject_id = ?'
    ).run(corr.user_id, corr.subject_id);
  }

  broadcastNotification({
    userId: corr.user_id,
    title: `Attendance Correction ${newStatus}`,
    message: faculty_remark ? String(faculty_remark) : 'Faculty reviewed your attendance correction request.',
    category: 'Attendance',
    targetModule: 'attendance',
  });

  res.json({ ok: true });
});

// ==========================================
// 9. ASSIGNMENT MANAGEMENT
// ==========================================
app.get('/api/assignments', optionalAuth, (req: AuthedRequest, res: Response) => {
  const assignments = db.prepare('SELECT * FROM assignments ORDER BY due_date ASC').all();
  let submissions: unknown[] = [];
  if (req.sessionUser) {
    submissions =
      req.sessionUser.role === 'student'
        ? db.prepare('SELECT * FROM assignment_submissions WHERE user_id = ?').all(req.sessionUser.userId)
        : db
            .prepare(`
              SELECT s.*, u.full_name, u.roll_or_emp_id, a.title AS assignment_title, a.max_marks
              FROM assignment_submissions s
              JOIN users u ON u.id = s.user_id
              JOIN assignments a ON a.id = s.assignment_id
              ORDER BY s.id DESC
            `)
            .all();
  }
  res.json({ assignments, submissions });
});

app.post('/api/assignments', requireRole('faculty', 'admin'), (req: AuthedRequest, res: Response) => {
  try {
    const { title, subject_code, department_code, semester, description, due_date, max_marks, attachment_name, attachment_data } =
      req.body as Record<string, unknown>;
    if (!String(title ?? '').trim() || !String(due_date ?? '').trim()) {
      res.status(400).json({ error: 'Assignment title and due date are required.' });
      return;
    }
    const validFile = validateSafeDataUrl(attachment_data as string | undefined);
    const info = db
      .prepare(`
        INSERT INTO assignments (title, subject_code, department_code, semester, description, due_date, max_marks, attachment_name, attachment_data, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        String(title).trim(),
        String(subject_code || 'CS601').trim(),
        String(department_code || 'CSE').trim(),
        Number(semester || 6),
        String(description || '').trim(),
        String(due_date).trim(),
        Number(max_marks || 20),
        validFile ? String(attachment_name || 'Brief.pdf') : null,
        validFile,
        req.sessionUser!.fullName
      );

    broadcastNotification({
      userId: null,
      title: `New Assignment: ${String(title).trim()}`,
      message: `Due on ${String(due_date).trim()} (${String(subject_code || 'CS601')})`,
      category: 'Assignment',
      targetModule: 'assignments',
    });

    res.status(201).json({ id: info.lastInsertRowid });
  } catch (e: unknown) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Invalid assignment upload.' });
  }
});

app.post('/api/assignments/:id/submit', requireRole('student'), (req: AuthedRequest, res: Response) => {
  try {
    const assignmentId = Number(req.params.id);
    const { submission_note, file_name, file_data } = req.body as Record<string, string | undefined>;
    if (!submission_note?.trim() && !file_name?.trim()) {
      res.status(400).json({ error: 'Provide your submission notes or attach your solution file.' });
      return;
    }
    const validFile = validateSafeDataUrl(file_data);
    db.prepare(`
      INSERT INTO assignment_submissions (assignment_id, user_id, submission_note, file_name, file_data, status)
      VALUES (?, ?, ?, ?, ?, 'Submitted')
      ON CONFLICT(assignment_id, user_id) DO UPDATE SET
        submission_note = excluded.submission_note,
        file_name = excluded.file_name,
        file_data = excluded.file_data,
        status = 'Resubmitted',
        submitted_at = datetime('now')
    `).run(
      assignmentId,
      req.sessionUser!.userId,
      (submission_note || 'Solution uploaded').trim(),
      (file_name || 'Submission_Notes.txt').trim(),
      validFile
    );

    res.status(201).json({ ok: true });
  } catch (e: unknown) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Invalid file format.' });
  }
});

app.patch('/api/assignments/submissions/:id', requireRole('faculty', 'admin'), (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { marks_awarded, faculty_feedback } = req.body as { marks_awarded?: number; faculty_feedback?: string };
  const sub = db.prepare('SELECT user_id FROM assignment_submissions WHERE id = ?').get(id) as
    | { user_id: number }
    | undefined;
  if (!sub) {
    res.status(404).json({ error: 'Submission not found.' });
    return;
  }
  db.prepare(`
    UPDATE assignment_submissions
    SET marks_awarded = ?, faculty_feedback = ?, status = 'Evaluated'
    WHERE id = ?
  `).run(Number(marks_awarded ?? 0), String(faculty_feedback ?? '').trim(), id);

  broadcastNotification({
    userId: sub.user_id,
    title: 'Assignment Evaluated',
    message: `Marks awarded: ${marks_awarded ?? 0} · Feedback posted by faculty.`,
    category: 'Assignment',
    targetModule: 'assignments',
  });
  res.json({ ok: true });
});

// ==========================================
// 10. SMART BUS MANAGEMENT
// ==========================================
app.get('/api/buses', optionalAuth, (req: AuthedRequest, res: Response) => {
  const routes = db.prepare('SELECT * FROM bus_routes ORDER BY id ASC').all();
  let registrations: unknown[] = [];
  if (req.sessionUser) {
    registrations =
      req.sessionUser.role === 'admin'
        ? db
            .prepare(`
              SELECT r.*, b.bus_number, b.route_name, u.full_name, u.roll_or_emp_id
              FROM bus_registrations r
              JOIN bus_routes b ON b.id = r.route_id
              JOIN users u ON u.id = r.user_id
              ORDER BY r.id DESC
            `)
            .all()
        : db
            .prepare(`
              SELECT r.*, b.bus_number, b.route_name, b.morning_arrival, b.evening_departure
              FROM bus_registrations r
              JOIN bus_routes b ON b.id = r.route_id
              WHERE r.user_id = ?
            `)
            .all(req.sessionUser.userId);
  }
  res.json({ routes, registrations });
});

app.post('/api/buses', requireRole('admin'), (req: Request, res: Response) => {
  const { bus_number, route_name, stops_schedule, morning_arrival, evening_departure, driver_name, driver_contact, total_seats } =
    req.body as Record<string, unknown>;
  if (!String(bus_number ?? '').trim() || !String(route_name ?? '').trim()) {
    res.status(400).json({ error: 'Bus number and route name are required.' });
    return;
  }
  const info = db
    .prepare(`
      INSERT INTO bus_routes (bus_number, route_name, stops_schedule, morning_arrival, evening_departure, driver_name, driver_contact, total_seats, occupied_seats, gps_hardware_connected)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0)
    `)
    .run(
      String(bus_number).trim().toUpperCase(),
      String(route_name).trim(),
      String(stops_schedule || 'SCET Main Gate').trim(),
      String(morning_arrival || '08:40 AM').trim(),
      String(evening_departure || '04:45 PM').trim(),
      String(driver_name || 'Campus Transport Driver').trim(),
      String(driver_contact || '+91-712-2745000').trim(),
      Math.max(10, Number(total_seats || 50))
    );

  broadcastNotification({
    userId: null,
    title: `Bus Schedule Added: ${String(bus_number).trim().toUpperCase()}`,
    message: String(route_name).trim(),
    category: 'Bus',
    targetModule: 'bus',
  });
  res.status(201).json({ id: info.lastInsertRowid });
});

app.post('/api/buses/register', requireAuth, (req: AuthedRequest, res: Response) => {
  const { route_id, boarding_stop } = req.body as { route_id?: number; boarding_stop?: string };
  const route = db.prepare('SELECT * FROM bus_routes WHERE id = ?').get(Number(route_id)) as
    | { id: number; total_seats: number; occupied_seats: number }
    | undefined;
  if (!route || !boarding_stop?.trim()) {
    res.status(400).json({ error: 'Select a valid bus route and boarding stop.' });
    return;
  }
  if (route.occupied_seats >= route.total_seats) {
    res.status(400).json({ error: 'No vacant seats remaining on this bus route.' });
    return;
  }

  db.prepare(`
    INSERT INTO bus_registrations (user_id, route_id, boarding_stop, pass_status)
    VALUES (?, ?, ?, 'Pending Admin Approval')
    ON CONFLICT(user_id) DO UPDATE SET
      route_id = excluded.route_id,
      boarding_stop = excluded.boarding_stop,
      pass_status = 'Pending Admin Approval',
      applied_at = datetime('now')
  `).run(req.sessionUser!.userId, route.id, boarding_stop.trim());

  res.status(201).json({ ok: true });
});

app.patch('/api/buses/registrations/:id', requireRole('admin'), (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { pass_status } = req.body as { pass_status?: string };
  const reg = db.prepare('SELECT * FROM bus_registrations WHERE id = ?').get(id) as
    | { user_id: number; route_id: number; pass_status: string }
    | undefined;
  if (!reg) {
    res.status(404).json({ error: 'Bus pass request not found.' });
    return;
  }
  const nextStatus = String(pass_status || 'Active Bus Pass').trim();
  db.prepare('UPDATE bus_registrations SET pass_status = ? WHERE id = ?').run(nextStatus, id);

  if (nextStatus === 'Active Bus Pass' && reg.pass_status !== 'Active Bus Pass') {
    db.prepare('UPDATE bus_routes SET occupied_seats = MIN(total_seats, occupied_seats + 1) WHERE id = ?').run(
      reg.route_id
    );
  }

  broadcastNotification({
    userId: reg.user_id,
    title: `Bus Pass: ${nextStatus}`,
    message: 'Your CAMPUS360 Smart Bus Pass application status has been updated.',
    category: 'Bus',
    targetModule: 'bus',
  });
  res.json({ ok: true });
});

// ==========================================
// 11. LOST & FOUND
// ==========================================
app.get('/api/lost-found', (_req: Request, res: Response) => {
  const items = db.prepare('SELECT * FROM lost_found_items ORDER BY id DESC').all();
  res.json({ items });
});

app.post('/api/lost-found', requireAuth, (req: AuthedRequest, res: Response) => {
  try {
    const { item_type, title, category, location, incident_date, description, image_data } = req.body as Record<
      string,
      string | undefined
    >;
    if (!title?.trim() || !location?.trim()) {
      res.status(400).json({ error: 'Item title and location are required.' });
      return;
    }
    const validImage = validateSafeDataUrl(image_data);
    db.prepare(`
      INSERT INTO lost_found_items (item_type, title, category, location, incident_date, description, image_data, reported_by_id, reported_by_name, admin_verified)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      item_type === 'Found' ? 'Found' : 'Lost',
      title.trim(),
      (category || 'Personal Belonging').trim(),
      location.trim(),
      (incident_date || new Date().toISOString().slice(0, 10)).trim(),
      (description || '').trim(),
      validImage,
      req.sessionUser!.userId,
      req.sessionUser!.fullName,
      req.sessionUser!.role === 'admin' ? 1 : 0
    );
    res.status(201).json({ ok: true });
  } catch (e: unknown) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Invalid upload.' });
  }
});

app.post('/api/lost-found/:id/claim', requireAuth, (req: AuthedRequest, res: Response) => {
  const { claim_contact } = req.body as { claim_contact?: string };
  db.prepare(`
    UPDATE lost_found_items
    SET claimant_name = ?, claim_contact = ?, status = 'Claim Requested'
    WHERE id = ?
  `).run(req.sessionUser!.fullName, String(claim_contact || req.sessionUser!.email).trim(), Number(req.params.id));
  res.json({ ok: true });
});

app.patch('/api/lost-found/:id/verify', requireRole('admin'), (req: Request, res: Response) => {
  const { status, admin_verified } = req.body as { status?: string; admin_verified?: boolean };
  db.prepare(`
    UPDATE lost_found_items
    SET status = COALESCE(?, status),
        admin_verified = COALESCE(?, admin_verified)
    WHERE id = ?
  `).run(status || null, typeof admin_verified === 'boolean' ? (admin_verified ? 1 : 0) : null, Number(req.params.id));
  res.json({ ok: true });
});

// ==========================================
// 12. DIGITAL LIBRARY
// ==========================================
app.get('/api/library/books', optionalAuth, (req: AuthedRequest, res: Response) => {
  const books = db.prepare('SELECT * FROM library_books ORDER BY title ASC').all();
  const issues = req.sessionUser
    ? req.sessionUser.role === 'admin'
      ? db
          .prepare(`
            SELECT i.*, b.title, b.isbn, u.full_name, u.roll_or_emp_id
            FROM library_issues i
            JOIN library_books b ON b.id = i.book_id
            JOIN users u ON u.id = i.user_id
            ORDER BY i.id DESC
          `)
          .all()
      : db
          .prepare(`
            SELECT i.*, b.title, b.author, b.isbn
            FROM library_issues i
            JOIN library_books b ON b.id = i.book_id
            WHERE i.user_id = ?
            ORDER BY i.id DESC
          `)
          .all(req.sessionUser.userId)
    : [];
  res.json({ books, issues });
});

app.post('/api/library/books', requireRole('admin'), (req: Request, res: Response) => {
  const { isbn, title, author, department_code, rack_location, total_copies } = req.body as Record<string, unknown>;
  if (!String(isbn ?? '').trim() || !String(title ?? '').trim()) {
    res.status(400).json({ error: 'ISBN and book title are required.' });
    return;
  }
  const copies = Math.max(1, Number(total_copies || 5));
  db.prepare(`
    INSERT INTO library_books (isbn, title, author, department_code, rack_location, total_copies, available_copies)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(isbn).trim(),
    String(title).trim(),
    String(author || 'Academic Press').trim(),
    String(department_code || 'CSE').trim(),
    String(rack_location || 'Central Stack').trim(),
    copies,
    copies
  );
  res.status(201).json({ ok: true });
});

app.post('/api/library/books/:id/issue', requireAuth, (req: AuthedRequest, res: Response) => {
  const bookId = Number(req.params.id);
  const book = db.prepare('SELECT * FROM library_books WHERE id = ?').get(bookId) as
    | { id: number; title: string; available_copies: number }
    | undefined;
  if (!book || book.available_copies <= 0) {
    res.status(400).json({ error: 'No copies currently available for issue.' });
    return;
  }
  const existing = db
    .prepare("SELECT id FROM library_issues WHERE book_id = ? AND user_id = ? AND status = 'Issued'")
    .get(bookId, req.sessionUser!.userId);
  if (existing) {
    res.status(409).json({ error: 'You already have an active issue of this book.' });
    return;
  }

  const issueDate = new Date().toISOString().slice(0, 10);
  const due = new Date(Date.now() + 14 * 86400 * 1000).toISOString().slice(0, 10);

  db.prepare('UPDATE library_books SET available_copies = available_copies - 1 WHERE id = ?').run(bookId);
  db.prepare('INSERT INTO library_issues (book_id, user_id, issue_date, due_date, status) VALUES (?, ?, ?, ?, ?)').run(
    bookId,
    req.sessionUser!.userId,
    issueDate,
    due,
    'Issued'
  );
  res.status(201).json({ ok: true, due_date: due });
});

app.post('/api/library/issues/:id/return', requireAuth, (req: AuthedRequest, res: Response) => {
  const issueId = Number(req.params.id);
  const issue = db.prepare('SELECT * FROM library_issues WHERE id = ?').get(issueId) as
    | { id: number; book_id: number; user_id: number; status: string }
    | undefined;
  if (!issue || issue.status !== 'Issued') {
    res.status(404).json({ error: 'Active book issue not found.' });
    return;
  }
  if (req.sessionUser!.role !== 'admin' && issue.user_id !== req.sessionUser!.userId) {
    res.status(403).json({ error: 'Not authorized.' });
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  db.prepare("UPDATE library_issues SET status = 'Returned', return_date = ? WHERE id = ?").run(today, issueId);
  db.prepare('UPDATE library_books SET available_copies = MIN(total_copies, available_copies + 1) WHERE id = ?').run(
    issue.book_id
  );
  res.json({ ok: true });
});

// ==========================================
// 13. CLASSROOMS & LABS, EXAMS, CLUBS, EMERGENCY, CALENDAR, DOCS, FEEDBACK, COMMUNITY
// ==========================================
app.get('/api/labs', (_req: Request, res: Response) => {
  const rooms = db.prepare('SELECT * FROM classrooms_labs ORDER BY room_code ASC').all();
  const issues = db
    .prepare(`
      SELECT i.*, r.room_code, r.name AS room_name
      FROM lab_equipment_issues i
      JOIN classrooms_labs r ON r.id = i.room_id
      ORDER BY i.id DESC
    `)
    .all();
  res.json({ rooms, issues });
});

app.post('/api/labs/issues', requireAuth, (req: AuthedRequest, res: Response) => {
  const { room_id, equipment_tag, issue_description } = req.body as {
    room_id?: number;
    equipment_tag?: string;
    issue_description?: string;
  };
  if (!room_id || !equipment_tag?.trim() || !issue_description?.trim()) {
    res.status(400).json({ error: 'Room, equipment tag, and description are required.' });
    return;
  }
  db.prepare(
    'INSERT INTO lab_equipment_issues (room_id, equipment_tag, issue_description, reported_by) VALUES (?, ?, ?, ?)'
  ).run(Number(room_id), equipment_tag.trim(), issue_description.trim(), req.sessionUser!.fullName);
  res.status(201).json({ ok: true });
});

app.patch('/api/labs/issues/:id', requireRole('faculty', 'admin'), (req: Request, res: Response) => {
  const { status } = req.body as { status?: string };
  db.prepare('UPDATE lab_equipment_issues SET status = ? WHERE id = ?').run(
    String(status || 'Resolved').trim(),
    Number(req.params.id)
  );
  res.json({ ok: true });
});

app.get('/api/exams', (_req: Request, res: Response) => {
  const exams = db.prepare('SELECT * FROM examinations ORDER BY exam_date ASC').all();
  res.json({ exams });
});

app.post('/api/exams', requireRole('faculty', 'admin'), (req: Request, res: Response) => {
  const { title, exam_type, department_code, semester, subject_name, exam_date, time_slot, hall_allocation, details } =
    req.body as Record<string, unknown>;
  if (!String(title ?? '').trim() || !String(subject_name ?? '').trim()) {
    res.status(400).json({ error: 'Exam title and subject are required.' });
    return;
  }
  db.prepare(`
    INSERT INTO examinations (title, exam_type, department_code, semester, subject_name, exam_date, time_slot, hall_allocation, details)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(title).trim(),
    String(exam_type || 'Timetable').trim(),
    String(department_code || 'CSE').trim(),
    Number(semester || 6),
    String(subject_name).trim(),
    String(exam_date || new Date().toISOString().slice(0, 10)).trim(),
    String(time_slot || '10:00 AM – 01:00 PM').trim(),
    String(hall_allocation || 'Main Academic Block').trim(),
    String(details || '').trim()
  );

  broadcastNotification({
    userId: null,
    title: `Examination Update: ${String(title).trim()}`,
    message: `${String(subject_name).trim()} (${String(exam_date || '')})`,
    category: 'Examination',
    targetModule: 'exams',
  });
  res.status(201).json({ ok: true });
});

app.get('/api/clubs-placements', optionalAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.sessionUser?.userId ?? -1;
  const items = db
    .prepare(`
      SELECT c.*,
        EXISTS(SELECT 1 FROM club_placement_registrations r WHERE r.item_id = c.id AND r.user_id = ?) AS is_registered
      FROM clubs_placements c
      ORDER BY c.id DESC
    `)
    .all(uid);
  res.json({ items });
});

app.post('/api/clubs-placements', requireRole('faculty', 'admin'), (req: Request, res: Response) => {
  const { entry_type, title, category, organization_or_lead, eligibility, schedule_or_deadline, description } =
    req.body as Record<string, string | undefined>;
  if (!title?.trim()) {
    res.status(400).json({ error: 'Title is required.' });
    return;
  }
  const type = ['Club', 'Internship', 'Placement', 'Training'].includes(entry_type || '') ? entry_type! : 'Club';
  db.prepare(`
    INSERT INTO clubs_placements (entry_type, title, category, organization_or_lead, eligibility, schedule_or_deadline, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    type,
    title.trim(),
    (category || type).trim(),
    (organization_or_lead || 'SCET Cell').trim(),
    (eligibility || 'All B.Tech Students').trim(),
    (schedule_or_deadline || 'Open').trim(),
    (description || '').trim()
  );
  res.status(201).json({ ok: true });
});

app.post('/api/clubs-placements/:id/register', requireAuth, (req: AuthedRequest, res: Response) => {
  try {
    db.prepare('INSERT INTO club_placement_registrations (item_id, user_id, statement) VALUES (?, ?, ?)').run(
      Number(req.params.id),
      req.sessionUser!.userId,
      String((req.body as { statement?: string })?.statement ?? '').trim()
    );
    res.status(201).json({ ok: true });
  } catch {
    res.status(409).json({ error: 'Already registered for this opportunity.' });
  }
});

app.get('/api/emergency', optionalAuth, (req: AuthedRequest, res: Response) => {
  const contacts = db.prepare('SELECT * FROM emergency_contacts ORDER BY id ASC').all();
  const incidents =
    req.sessionUser?.role === 'admin'
      ? db.prepare('SELECT * FROM emergency_incidents ORDER BY id DESC').all()
      : [];
  res.json({ contacts, incidents });
});

app.post('/api/emergency/report', optionalAuth, (req: AuthedRequest, res: Response) => {
  const { incident_type, location, contact_phone, description } = req.body as Record<string, string | undefined>;
  if (!location?.trim() || !description?.trim()) {
    res.status(400).json({ error: 'Campus location and incident description are required.' });
    return;
  }
  db.prepare(
    'INSERT INTO emergency_incidents (incident_type, location, contact_phone, description, reported_by) VALUES (?, ?, ?, ?, ?)'
  ).run(
    (incident_type || 'Medical / Security Alert').trim(),
    location.trim(),
    (contact_phone || 'Not provided').trim(),
    description.trim(),
    req.sessionUser?.fullName || 'Campus Visitor / Student'
  );
  res.status(201).json({ ok: true });
});

app.get('/api/calendar', (_req: Request, res: Response) => {
  const entries = db.prepare('SELECT * FROM academic_calendar ORDER BY start_date ASC').all();
  res.json({ entries });
});

app.post('/api/calendar', requireRole('faculty', 'admin'), (req: Request, res: Response) => {
  const { title, event_type, start_date, end_date, department_code, description } = req.body as Record<
    string,
    string | undefined
  >;
  if (!title?.trim() || !start_date?.trim()) {
    res.status(400).json({ error: 'Title and start date are required.' });
    return;
  }
  db.prepare(`
    INSERT INTO academic_calendar (title, event_type, start_date, end_date, department_code, description)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    title.trim(),
    (event_type || 'Academic').trim(),
    start_date.trim(),
    (end_date || start_date).trim(),
    (department_code || 'ALL').trim(),
    (description || '').trim()
  );
  res.status(201).json({ ok: true });
});

app.get('/api/documents', requireAuth, (req: AuthedRequest, res: Response) => {
  if (req.sessionUser!.role === 'student') {
    initializeStudentAcademicRecords(req.sessionUser!.userId);
  }
  const documents =
    req.sessionUser!.role === 'admin'
      ? db
          .prepare(`
            SELECT d.*, u.full_name, u.roll_or_emp_id
            FROM student_documents d
            JOIN users u ON u.id = d.user_id
            ORDER BY d.id DESC
          `)
          .all()
      : db
          .prepare('SELECT * FROM student_documents WHERE user_id = ? ORDER BY id DESC')
          .all(req.sessionUser!.userId);
  res.json({ documents });
});

app.post('/api/documents', requireAuth, (req: AuthedRequest, res: Response) => {
  try {
    const { title, doc_category, file_name, file_data } = req.body as Record<string, string | undefined>;
    if (!title?.trim() || !file_name?.trim()) {
      res.status(400).json({ error: 'Document title and file are required.' });
      return;
    }
    const validData = validateSafeDataUrl(file_data);
    db.prepare(`
      INSERT INTO student_documents (user_id, title, doc_category, file_name, file_data, verification_status)
      VALUES (?, ?, ?, ?, ?, 'Pending Verification')
    `).run(
      req.sessionUser!.userId,
      title.trim(),
      (doc_category || 'Identity / Academic').trim(),
      file_name.trim(),
      validData
    );
    res.status(201).json({ ok: true });
  } catch (e: unknown) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Invalid file upload.' });
  }
});

app.patch('/api/documents/:id', requireRole('admin'), (req: Request, res: Response) => {
  const { verification_status } = req.body as { verification_status?: string };
  db.prepare('UPDATE student_documents SET verification_status = ? WHERE id = ?').run(
    String(verification_status || 'Verified').trim(),
    Number(req.params.id)
  );
  res.json({ ok: true });
});

app.get('/api/feedback', requireAuth, (req: AuthedRequest, res: Response) => {
  const items =
    req.sessionUser!.role === 'admin'
      ? db
          .prepare(`
            SELECT f.*, CASE WHEN f.is_anonymous = 1 THEN 'Anonymous Student' ELSE COALESCE(u.full_name, 'Student') END AS author_label
            FROM feedback_suggestions f
            LEFT JOIN users u ON u.id = f.user_id
            ORDER BY f.id DESC
          `)
          .all()
      : db
          .prepare('SELECT * FROM feedback_suggestions WHERE user_id = ? ORDER BY id DESC')
          .all(req.sessionUser!.userId);
  res.json({ items });
});

app.post('/api/feedback', requireAuth, (req: AuthedRequest, res: Response) => {
  const { department_code, category, message, is_anonymous } = req.body as Record<string, unknown>;
  if (!String(message ?? '').trim()) {
    res.status(400).json({ error: 'Feedback message is required.' });
    return;
  }
  db.prepare(`
    INSERT INTO feedback_suggestions (department_code, category, message, is_anonymous, user_id)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    String(department_code || 'ALL').trim(),
    String(category || 'Campus Improvement').trim(),
    String(message).trim(),
    is_anonymous ? 1 : 0,
    req.sessionUser!.userId
  );
  res.status(201).json({ ok: true });
});

app.patch('/api/feedback/:id', requireRole('admin'), (req: Request, res: Response) => {
  const { admin_response, status } = req.body as { admin_response?: string; status?: string };
  db.prepare('UPDATE feedback_suggestions SET admin_response = ?, status = ? WHERE id = ?').run(
    String(admin_response || '').trim(),
    String(status || 'Reviewed').trim(),
    Number(req.params.id)
  );
  res.json({ ok: true });
});

app.get('/api/community', (_req: Request, res: Response) => {
  const posts = db.prepare('SELECT * FROM community_posts ORDER BY id DESC').all();
  res.json({ posts });
});

app.post('/api/community', requireAuth, (req: AuthedRequest, res: Response) => {
  const { topic_tag, title, body } = req.body as Record<string, string | undefined>;
  if (!title?.trim() || !body?.trim()) {
    res.status(400).json({ error: 'Discussion title and body are required.' });
    return;
  }
  const userRow = db
    .prepare('SELECT department_code, role FROM users WHERE id = ?')
    .get(req.sessionUser!.userId) as { department_code: string; role: string };

  db.prepare(`
    INSERT INTO community_posts (author_name, author_role, department_code, topic_tag, title, body)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    req.sessionUser!.fullName,
    `${userRow.role.charAt(0).toUpperCase() + userRow.role.slice(1)} · ${userRow.department_code}`,
    userRow.department_code,
    (topic_tag || 'Peer Discussion').trim(),
    title.trim(),
    body.trim()
  );
  res.status(201).json({ ok: true });
});

app.post('/api/community/:id/like', requireAuth, (req: Request, res: Response) => {
  db.prepare('UPDATE community_posts SET likes = likes + 1 WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ==========================================
// 14. ADMIN ANALYTICS & CENTRAL MANAGEMENT
// ==========================================
app.get('/api/admin/summary', requireRole('admin'), (_req: Request, res: Response) => {
  const totalStudents = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student'").get() as { c: number }).c;
  const totalFaculty = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'faculty'").get() as { c: number }).c;
  const totalDepartments = (db.prepare('SELECT COUNT(*) as c FROM departments').get() as { c: number }).c;
  const openComplaints = (
    db.prepare("SELECT COUNT(*) as c FROM complaints WHERE status != 'Resolved'").get() as { c: number }
  ).c;
  const resolvedComplaints = (
    db.prepare("SELECT COUNT(*) as c FROM complaints WHERE status = 'Resolved'").get() as { c: number }
  ).c;
  const activeOrders = (
    db.prepare("SELECT COUNT(*) as c FROM canteen_orders WHERE status != 'Completed'").get() as { c: number }
  ).c;
  const busApplications = (db.prepare('SELECT COUNT(*) as c FROM bus_registrations').get() as { c: number }).c;
  const scholarshipApps = (db.prepare('SELECT COUNT(*) as c FROM scholarship_applications').get() as { c: number }).c;

  const users = db
    .prepare(
      'SELECT id, email, role, full_name, department_code, roll_or_emp_id, semester, phone, created_at FROM users ORDER BY id ASC'
    )
    .all();
  const departments = db.prepare('SELECT * FROM departments ORDER BY id ASC').all();

  res.json({
    metrics: {
      totalStudents,
      totalFaculty,
      totalDepartments,
      openComplaints,
      resolvedComplaints,
      activeOrders,
      busApplications,
      scholarshipApps,
    },
    users,
    departments,
  });
});

app.post('/api/admin/users', requireRole('admin'), (req: Request, res: Response) => {
  const { full_name, email, password, role, department_code, roll_or_emp_id, semester } = req.body as Record<
    string,
    unknown
  >;
  const cleanRole = ['student', 'faculty', 'admin'].includes(String(role))
    ? (String(role) as 'student' | 'faculty' | 'admin')
    : 'faculty';
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const cleanPass = String(password ?? '');
  const cleanName = String(full_name ?? '').trim();
  const cleanId = String(roll_or_emp_id ?? '').trim().toUpperCase();

  if (!cleanName || !cleanEmail.includes('@') || cleanPass.length < 6 || !cleanId) {
    res.status(400).json({ error: 'Name, valid email, ID code, and password (min 6 chars) are required.' });
    return;
  }

  try {
    const info = db
      .prepare(`
        INSERT INTO users (email, password_hash, role, full_name, department_code, roll_or_emp_id, semester)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        cleanEmail,
        hashPassword(cleanPass),
        cleanRole,
        cleanName,
        String(department_code || 'CSE').trim().toUpperCase(),
        cleanId,
        Number(semester || 0)
      );
    if (cleanRole === 'student') {
      initializeStudentAcademicRecords(Number(info.lastInsertRowid), String(department_code || 'CSE'));
    }
    res.status(201).json({ id: info.lastInsertRowid });
  } catch {
    res.status(409).json({ error: 'Email or ID code already exists.' });
  }
});

app.post('/api/admin/departments', requireRole('admin'), (req: Request, res: Response) => {
  const { code, name, hod_name, building_location, intake } = req.body as Record<string, unknown>;
  if (!String(code ?? '').trim() || !String(name ?? '').trim()) {
    res.status(400).json({ error: 'Department code and name are required.' });
    return;
  }
  try {
    db.prepare('INSERT INTO departments (code, name, hod_name, building_location, intake) VALUES (?, ?, ?, ?, ?)').run(
      String(code).trim().toUpperCase(),
      String(name).trim(),
      String(hod_name || 'Department Head').trim(),
      String(building_location || 'Main Academic Block').trim(),
      Number(intake || 60)
    );
    res.status(201).json({ ok: true });
  } catch {
    res.status(409).json({ error: 'Department code already exists.' });
  }
});

// ==========================================
// 15. CAMPUS360 AI ROBOT CHATBOT ENDPOINT
// ==========================================
app.post('/api/ai/chat', optionalAuth, async (req: AuthedRequest, res: Response) => {
  const { message, history } = req.body as { message?: string; history?: ChatHistoryTurn[] };
  const cleanMsg = String(message ?? '').trim();
  if (!cleanMsg) {
    res.status(400).json({ error: 'Question cannot be empty.' });
    return;
  }
  const safeHistory = Array.isArray(history) ? history.slice(-8) : [];
  const result = await runCampusAIChat(cleanMsg, safeHistory, req.sessionUser);
  res.json(result);
});

// ==========================================
// 16. VITE DEV MIDDLEWARE / PRODUCTION DIST
// ==========================================
async function startServer(): Promise<void> {
  const PORT = 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CAMPUS360 Smart Campus Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
