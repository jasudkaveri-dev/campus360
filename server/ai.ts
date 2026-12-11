import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { db } from './db.ts';
import type { SessionPayload } from './security.ts';

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AIChatResult {
  reply: string;
  suggestedModule: string | null;
  suggestedLabel: string | null;
  expression: 'happy' | 'thinking' | 'speaking' | 'helpful';
  aiSource: 'gemini' | 'database_fallback';
  aiWarning?: string;
}

function buildVerifiedCampusContext(session?: SessionPayload): string {
  const notices = db
    .prepare('SELECT title, category, department_code, deadline_date, content FROM notices ORDER BY id DESC LIMIT 6')
    .all() as Array<Record<string, unknown>>;

  const events = db
    .prepare('SELECT title, category, event_date, event_time, venue FROM events ORDER BY event_date ASC LIMIT 6')
    .all() as Array<Record<string, unknown>>;

  const buses = db
    .prepare('SELECT bus_number, route_name, stops_schedule, morning_arrival, evening_departure, (total_seats - occupied_seats) AS free_seats FROM bus_routes')
    .all() as Array<Record<string, unknown>>;

  const canteen = db
    .prepare('SELECT name, category, price, prep_mins, available FROM canteen_items WHERE available = 1')
    .all() as Array<Record<string, unknown>>;

  const scholarships = db
    .prepare('SELECT title, provider, benefit, deadline, official_url FROM scholarships')
    .all() as Array<Record<string, unknown>>;

  const labs = db
    .prepare('SELECT room_code, name, building, floor, availability_status, current_schedule FROM classrooms_labs')
    .all() as Array<Record<string, unknown>>;

  const exams = db
    .prepare('SELECT title, exam_type, subject_name, exam_date, time_slot, hall_allocation FROM examinations')
    .all() as Array<Record<string, unknown>>;

  const water = db
    .prepare('SELECT station_name, building, floor, verified_status, tds_ppm, last_inspected_at FROM water_inspections')
    .all() as Array<Record<string, unknown>>;

  const emergency = db
    .prepare('SELECT service_name, contact_number, location_on_campus, availability FROM emergency_contacts')
    .all() as Array<Record<string, unknown>>;

  let privateUserSection = 'USER SESSION: Guest / Not signed in (Private attendance, personal orders, and personal complaints require signing in to Student/Faculty/Admin portal).';

  if (session) {
    if (session.role === 'student') {
      const attendance = db
        .prepare(`
          SELECT s.code, s.name, a.attended_classes, a.total_classes
          FROM attendance_summary a
          JOIN subjects s ON s.id = a.subject_id
          WHERE a.user_id = ?
        `)
        .all(session.userId) as Array<{ code: string; name: string; attended_classes: number; total_classes: number }>;

      const pendingAssignments = db
        .prepare(`
          SELECT a.title, a.subject_code, a.due_date,
                 CASE WHEN sub.id IS NOT NULL THEN sub.status ELSE 'Pending Submission' END AS my_status
          FROM assignments a
          LEFT JOIN assignment_submissions sub ON sub.assignment_id = a.id AND sub.user_id = ?
          ORDER BY a.due_date ASC
        `)
        .all(session.userId);

      const myBus = db
        .prepare(`
          SELECT b.bus_number, b.route_name, r.boarding_stop, r.pass_status
          FROM bus_registrations r
          JOIN bus_routes b ON b.id = r.route_id
          WHERE r.user_id = ?
        `)
        .get(session.userId);

      const myComplaints = db
        .prepare('SELECT ticket_code, module_type, category, status, resolution_note FROM complaints WHERE user_id = ? ORDER BY id DESC LIMIT 5')
        .all(session.userId);

      privateUserSection = JSON.stringify({
        signedInStudent: session.fullName,
        role: session.role,
        myAttendance: attendance,
        myAssignments: pendingAssignments,
        myBusPass: myBus || 'Not registered for campus bus yet',
        myRecentComplaints: myComplaints,
      });
    } else {
      privateUserSection = `Signed in as ${session.fullName} (Role: ${session.role.toUpperCase()}). Full access to ${session.role} portal workflows.`;
    }
  }

  return JSON.stringify({
    institution: 'Suryodaya College of Engineering & Technology (SCET), Nagpur',
    platform: 'CAMPUS360 – One Campus. Every Solution. One Smart Platform.',
    availableModules: [
      'dashboard', 'campus3d', 'notices', 'events', 'canteen', 'scholarships',
      'cleanliness', 'washroom', 'water', 'attendance', 'assignments', 'bus',
      'lostfound', 'grievance', 'library', 'labs', 'exams', 'clubs',
      'emergency', 'calendar', 'documents', 'feedback', 'map', 'community'
    ],
    latestNotices: notices,
    upcomingEvents: events,
    busRoutesAndTimings: buses,
    todayCanteenMenu: canteen,
    scholarships,
    labsAndClassrooms: labs,
    examinations: exams,
    verifiedWaterStations: water,
    emergencyContacts: emergency,
    authenticatedUserContext: privateUserSection,
  });
}

function buildDatabaseFallbackReply(query: string, session?: SessionPayload): {
  reply: string;
  suggestedModule: string | null;
  suggestedLabel: string | null;
} {
  const q = query.toLowerCase();

  if (q.includes('notice') || q.includes('सूचना') || q.includes('announcement')) {
    const rows = db.prepare('SELECT title, category, deadline_date FROM notices ORDER BY id DESC LIMIT 3').all() as Array<{
      title: string;
      category: string;
      deadline_date: string | null;
    }>;
    const summary = rows.map((r, i) => `${i + 1}. [${r.category}] ${r.title}${r.deadline_date ? ` (Deadline: ${r.deadline_date})` : ''}`).join('\n');
    return {
      reply: `Verified CAMPUS360 Notices:\n${summary}`,
      suggestedModule: 'notices',
      suggestedLabel: 'Open Smart Notice Board',
    };
  }

  if (q.includes('canteen') || q.includes('food') || q.includes('menu') || q.includes('कैंटीन') || q.includes('खाना')) {
    const rows = db.prepare('SELECT name, price, prep_mins FROM canteen_items WHERE available = 1 LIMIT 5').all() as Array<{
      name: string;
      price: number;
      prep_mins: number;
    }>;
    return {
      reply: `Today's Verified Smart Canteen Menu:\n${rows.map((r) => `• ${r.name} — ₹${r.price} (${r.prep_mins} mins)`).join('\n')}`,
      suggestedModule: 'canteen',
      suggestedLabel: 'Order from Smart Canteen',
    };
  }

  if (q.includes('bus') || q.includes('transport') || q.includes('timing') || q.includes('बस')) {
    const rows = db.prepare('SELECT bus_number, route_name, morning_arrival, evening_departure FROM bus_routes').all() as Array<{
      bus_number: string;
      route_name: string;
      morning_arrival: string;
      evening_departure: string;
    }>;
    return {
      reply: `SCET Verified Bus Schedules:\n${rows.map((r) => `• ${r.bus_number} (${r.route_name}) — Arrives ${r.morning_arrival}, Departs ${r.evening_departure}`).join('\n')}\nTo apply for a bus pass, open Smart Bus Management.`,
      suggestedModule: 'bus',
      suggestedLabel: 'Open Smart Bus Management',
    };
  }

  if (q.includes('attendance') || q.includes('उपस्थिति') || q.includes('हाजिरी')) {
    if (!session || session.role !== 'student') {
      return {
        reply: 'Attendance records are protected by role-based access control. Please sign in with your Student account to inspect your personal subject-wise attendance.',
        suggestedModule: 'attendance',
        suggestedLabel: 'Open Smart Attendance',
      };
    }
    const rows = db.prepare(`
      SELECT s.code, s.name, a.attended_classes, a.total_classes
      FROM attendance_summary a
      JOIN subjects s ON s.id = a.subject_id
      WHERE a.user_id = ?
    `).all(session.userId) as Array<{ code: string; name: string; attended_classes: number; total_classes: number }>;
    const summary = rows
      .map((r) => `• ${r.code} ${r.name}: ${r.attended_classes}/${r.total_classes} (${r.total_classes ? Math.round((r.attended_classes / r.total_classes) * 100) : 0}%)`)
      .join('\n');
    return {
      reply: `Attendance Ledger for ${session.fullName}:\n${summary}`,
      suggestedModule: 'attendance',
      suggestedLabel: 'View Attendance Portal',
    };
  }

  if (q.includes('washroom') || q.includes('clean') || q.includes('garbage') || q.includes('water') || q.includes('complaint') || q.includes('शिकायत')) {
    return {
      reply: 'To report a washroom, cleanliness, water cooler, or campus grievance issue:\n1. Open the respective Hygiene or Grievance module.\n2. Select Building & Floor, describe the issue, and optionally attach a photo or report anonymously.\n3. Receive an instant tracking ID for staff resolution updates.',
      suggestedModule: q.includes('washroom') ? 'washroom' : q.includes('water') ? 'water' : q.includes('clean') ? 'cleanliness' : 'grievance',
      suggestedLabel: 'Open Issue Reporting Module',
    };
  }

  if (q.includes('event') || q.includes('hackathon') || q.includes('workshop') || q.includes('कार्यक्रम')) {
    const rows = db.prepare('SELECT title, event_date, venue FROM events ORDER BY event_date ASC LIMIT 4').all() as Array<{
      title: string;
      event_date: string;
      venue: string;
    }>;
    return {
      reply: `Upcoming SCET Events:\n${rows.map((r) => `• ${r.title} on ${r.event_date} at ${r.venue}`).join('\n')}`,
      suggestedModule: 'events',
      suggestedLabel: 'Browse & Register for Events',
    };
  }

  if (q.includes('scholarship') || q.includes('छात्रवृत्ति')) {
    const rows = db.prepare('SELECT title, deadline, benefit FROM scholarships').all() as Array<{
      title: string;
      deadline: string;
      benefit: string;
    }>;
    return {
      reply: `Available Scholarships:\n${rows.map((r) => `• ${r.title} — ${r.benefit} (Deadline: ${r.deadline})`).join('\n')}`,
      suggestedModule: 'scholarships',
      suggestedLabel: 'Open Scholarship Portal',
    };
  }

  if (q.includes('lab') || q.includes('computer') || q.includes('library') || q.includes('where')) {
    const rows = db.prepare('SELECT room_code, name, building, floor, availability_status FROM classrooms_labs').all() as Array<{
      room_code: string;
      name: string;
      building: string;
      floor: string;
      availability_status: string;
    }>;
    return {
      reply: `Campus Labs & Facilities Directory:\n${rows.map((r) => `• ${r.room_code} ${r.name}: ${r.building} (${r.floor}) — ${r.availability_status}`).join('\n')}`,
      suggestedModule: 'labs',
      suggestedLabel: 'Open Labs & Campus Map',
    };
  }

  if (q.includes('exam') || q.includes('result') || q.includes('परीक्षा')) {
    const rows = db.prepare('SELECT title, subject_name, exam_date, time_slot FROM examinations LIMIT 4').all() as Array<{
      title: string;
      subject_name: string;
      exam_date: string;
      time_slot: string;
    }>;
    return {
      reply: `Verified Examination Schedule:\n${rows.map((r) => `• ${r.subject_name} — ${r.exam_date} (${r.time_slot})`).join('\n')}`,
      suggestedModule: 'exams',
      suggestedLabel: 'Open Examination & Results',
    };
  }

  return {
    reply: 'I can look up verified Suryodaya College notices, events, bus routes, canteen menu, scholarships, attendance (when signed in), assignments, exams, labs, water inspections, and complaint workflows. Pick a topic or open any module below.',
    suggestedModule: 'notices',
    suggestedLabel: 'Explore Smart Notice Board',
  };
}

export async function runCampusAIChat(
  message: string,
  history: ChatHistoryTurn[],
  session?: SessionPayload
): Promise<AIChatResult> {
  const contextJson = buildVerifiedCampusContext(session);
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const fallback = buildDatabaseFallbackReply(message, session);
    return {
      ...fallback,
      expression: 'helpful',
      aiSource: 'database_fallback',
      aiWarning: 'GEMINI_API_KEY is not configured in Settings > Secrets. Answering from verified CAMPUS360 database records.',
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const recentHistory = history
      .slice(-6)
      .map((turn) => `${turn.role === 'user' ? 'Student/User' : 'CAMPUS360 AI'}: ${turn.text}`)
      .join('\n');

    const systemInstruction = `You are CAMPUS360 AI – the official Smart Campus Companion for Suryodaya College of Engineering & Technology (SCET), Nagpur.
RULES:
1. Answer naturally and helpfully in the SAME language the user writes in (English or Hindi / Hinglish).
2. Rely strictly on the VERIFIED CAMPUS360 DATABASE JSON provided below. NEVER invent or fabricate college timings, fees, grades, sensor numbers, or official policies not present in the database context.
3. If specific information is not present in the database context, clearly state that it is not currently published in CAMPUS360 and guide the user to contact the SCET Administration Office or relevant module.
4. Enforce privacy: only report personal attendance, personal assignments, or personal complaints if present in authenticatedUserContext. If the user is a Guest asking for personal records, politely instruct them to sign in to the Student Portal first.
5. Provide concise, clear step-by-step guidance (under 140 words) and set suggestedModule to the single most relevant module key from availableModules (or "" if none).

VERIFIED CAMPUS360 DATABASE JSON:
${contextJson}`;

    const promptText = recentHistory
      ? `Conversation so far:\n${recentHistory}\n\nCurrent User Question: ${message}`
      : `Current User Question: ${message}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: promptText,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: {
              type: Type.STRING,
              description: 'Clear, verified answer in English or Hindi matching the user query.',
            },
            suggestedModule: {
              type: Type.STRING,
              description: 'Module ID to navigate to (e.g. notices, events, canteen, bus, attendance, assignments, washroom, cleanliness, water, scholarships, library, labs, exams, clubs, grievance, lostfound, emergency, calendar, documents, feedback, map, campus3d, dashboard) or empty string.',
            },
            suggestedLabel: {
              type: Type.STRING,
              description: 'Short button label like "Open Smart Bus Portal" or empty string.',
            },
            expression: {
              type: Type.STRING,
              description: 'One of: happy, helpful, speaking, thinking',
            },
          },
          required: ['reply', 'suggestedModule', 'suggestedLabel', 'expression'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      reply?: string;
      suggestedModule?: string;
      suggestedLabel?: string;
      expression?: string;
    };

    const validExpr = (['happy', 'thinking', 'speaking', 'helpful'] as const).includes(
      parsed.expression as 'happy'
    )
      ? (parsed.expression as 'happy' | 'thinking' | 'speaking' | 'helpful')
      : 'helpful';

    return {
      reply: parsed.reply || 'How can I assist you with CAMPUS360 today?',
      suggestedModule: parsed.suggestedModule ? parsed.suggestedModule : null,
      suggestedLabel: parsed.suggestedLabel ? parsed.suggestedLabel : null,
      expression: validExpr,
      aiSource: 'gemini',
    };
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Upstream AI service error';
    const fallback = buildDatabaseFallbackReply(message, session);
    return {
      ...fallback,
      expression: 'helpful',
      aiSource: 'database_fallback',
      aiWarning: `Gemini API notice (${errMsg.slice(0, 120)}). Showing verified CAMPUS360 database records; check Settings > Secrets if API key needs updating.`,
    };
  }
}
