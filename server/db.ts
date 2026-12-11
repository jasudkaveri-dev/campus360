import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'campus360.sqlite');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      hod_name TEXT NOT NULL,
      building_location TEXT NOT NULL,
      intake INTEGER NOT NULL DEFAULT 120
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      role TEXT NOT NULL CHECK (role IN ('student', 'faculty', 'admin')),
      full_name TEXT NOT NULL,
      department_code TEXT NOT NULL,
      roll_or_emp_id TEXT UNIQUE NOT NULL,
      semester INTEGER DEFAULT 6,
      phone TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      department_code TEXT NOT NULL DEFAULT 'ALL',
      content TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'Standard',
      deadline_date TEXT,
      attachment_name TEXT,
      attachment_data TEXT,
      posted_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      event_date TEXT NOT NULL,
      event_time TEXT NOT NULL,
      venue TEXT NOT NULL,
      organizer TEXT NOT NULL,
      capacity INTEGER NOT NULL DEFAULT 150,
      status TEXT NOT NULL DEFAULT 'Upcoming'
    );

    CREATE TABLE IF NOT EXISTS event_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      team_or_note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Confirmed',
      registered_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(event_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS canteen_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      prep_mins INTEGER NOT NULL DEFAULT 10,
      available INTEGER NOT NULL DEFAULT 1,
      is_veg INTEGER NOT NULL DEFAULT 1,
      description TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS canteen_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_number TEXT NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      items_json TEXT NOT NULL,
      total_amount REAL NOT NULL,
      pickup_time TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Preparing',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS scholarships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      provider TEXT NOT NULL,
      benefit TEXT NOT NULL,
      eligibility TEXT NOT NULL,
      required_docs TEXT NOT NULL,
      deadline TEXT NOT NULL,
      official_url TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS scholarship_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scholarship_id INTEGER NOT NULL REFERENCES scholarships(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      annual_income TEXT NOT NULL,
      category TEXT NOT NULL,
      document_ref TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Under Verification',
      applied_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(scholarship_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_code TEXT UNIQUE NOT NULL,
      module_type TEXT NOT NULL CHECK (module_type IN ('cleanliness', 'washroom', 'water', 'grievance')),
      category TEXT NOT NULL,
      building TEXT NOT NULL,
      floor_or_area TEXT NOT NULL,
      description TEXT NOT NULL,
      image_data TEXT,
      is_anonymous INTEGER NOT NULL DEFAULT 0,
      is_confidential INTEGER NOT NULL DEFAULT 0,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      assigned_staff TEXT DEFAULT 'Campus Maintenance Desk',
      status TEXT NOT NULL DEFAULT 'Reported',
      resolution_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS water_inspections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      station_code TEXT UNIQUE NOT NULL,
      station_name TEXT NOT NULL,
      building TEXT NOT NULL,
      floor TEXT NOT NULL,
      last_inspected_at TEXT NOT NULL,
      inspector_name TEXT NOT NULL,
      tds_ppm INTEGER NOT NULL,
      filter_stage_status TEXT NOT NULL,
      verified_status TEXT NOT NULL,
      remarks TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      department_code TEXT NOT NULL,
      semester INTEGER NOT NULL,
      faculty_name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendance_summary (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      attended_classes INTEGER NOT NULL DEFAULT 0,
      total_classes INTEGER NOT NULL DEFAULT 0,
      last_updated TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, subject_id)
    );

    CREATE TABLE IF NOT EXISTS attendance_corrections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      date_of_class TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending Faculty Review',
      faculty_remark TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subject_code TEXT NOT NULL,
      department_code TEXT NOT NULL,
      semester INTEGER NOT NULL DEFAULT 6,
      description TEXT NOT NULL,
      due_date TEXT NOT NULL,
      max_marks INTEGER NOT NULL DEFAULT 20,
      attachment_name TEXT,
      attachment_data TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assignment_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      submission_note TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_data TEXT,
      status TEXT NOT NULL DEFAULT 'Submitted',
      marks_awarded INTEGER,
      faculty_feedback TEXT DEFAULT '',
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(assignment_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS bus_routes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bus_number TEXT UNIQUE NOT NULL,
      route_name TEXT NOT NULL,
      stops_schedule TEXT NOT NULL,
      morning_arrival TEXT NOT NULL,
      evening_departure TEXT NOT NULL,
      driver_name TEXT NOT NULL,
      driver_contact TEXT NOT NULL,
      total_seats INTEGER NOT NULL,
      occupied_seats INTEGER NOT NULL,
      gps_hardware_connected INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS bus_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      route_id INTEGER NOT NULL REFERENCES bus_routes(id) ON DELETE CASCADE,
      boarding_stop TEXT NOT NULL,
      pass_status TEXT NOT NULL DEFAULT 'Pending Admin Approval',
      academic_year TEXT NOT NULL DEFAULT '2026-2027',
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lost_found_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_type TEXT NOT NULL CHECK (item_type IN ('Lost', 'Found')),
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      location TEXT NOT NULL,
      incident_date TEXT NOT NULL,
      description TEXT NOT NULL,
      image_data TEXT,
      reported_by_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reported_by_name TEXT NOT NULL,
      claimant_name TEXT DEFAULT '',
      claim_contact TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Open',
      admin_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS library_books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      isbn TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      department_code TEXT NOT NULL,
      rack_location TEXT NOT NULL,
      total_copies INTEGER NOT NULL,
      available_copies INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS library_issues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL REFERENCES library_books(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      issue_date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      return_date TEXT,
      status TEXT NOT NULL DEFAULT 'Issued'
    );

    CREATE TABLE IF NOT EXISTS classrooms_labs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      room_type TEXT NOT NULL,
      building TEXT NOT NULL,
      floor TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      systems_count INTEGER NOT NULL DEFAULT 0,
      current_schedule TEXT NOT NULL,
      availability_status TEXT NOT NULL DEFAULT 'Available'
    );

    CREATE TABLE IF NOT EXISTS lab_equipment_issues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL REFERENCES classrooms_labs(id) ON DELETE CASCADE,
      equipment_tag TEXT NOT NULL,
      issue_description TEXT NOT NULL,
      reported_by TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Logged',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS examinations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      exam_type TEXT NOT NULL,
      department_code TEXT NOT NULL,
      semester INTEGER NOT NULL,
      subject_name TEXT NOT NULL,
      exam_date TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      hall_allocation TEXT NOT NULL,
      details TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clubs_placements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_type TEXT NOT NULL CHECK (entry_type IN ('Club', 'Internship', 'Placement', 'Training')),
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      organization_or_lead TEXT NOT NULL,
      eligibility TEXT NOT NULL,
      schedule_or_deadline TEXT NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS club_placement_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL REFERENCES clubs_placements(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      statement TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Registered',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(item_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS emergency_contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      service_name TEXT NOT NULL,
      category TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      location_on_campus TEXT NOT NULL,
      availability TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS emergency_incidents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      incident_type TEXT NOT NULL,
      location TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      description TEXT NOT NULL,
      reported_by TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Dispatched to Campus Control',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS academic_calendar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      event_type TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      department_code TEXT NOT NULL DEFAULT 'ALL',
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS student_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      doc_category TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_data TEXT,
      verification_status TEXT NOT NULL DEFAULT 'Verified',
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS feedback_suggestions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      department_code TEXT NOT NULL,
      category TEXT NOT NULL,
      message TEXT NOT NULL,
      is_anonymous INTEGER NOT NULL DEFAULT 0,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      admin_response TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Received',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS community_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      department_code TEXT NOT NULL,
      topic_tag TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      likes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      category TEXT NOT NULL,
      target_module TEXT NOT NULL DEFAULT 'notices',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialData();
}

export function initializeStudentAcademicRecords(userId: number, departmentCode = 'CSE'): void {
  const subjects = db
    .prepare('SELECT id FROM subjects WHERE department_code = ? OR department_code = ?')
    .all(departmentCode, 'CSE') as Array<{ id: number }>;

  const insertAtt = db.prepare(`
    INSERT OR IGNORE INTO attendance_summary (user_id, subject_id, attended_classes, total_classes)
    VALUES (?, ?, ?, ?)
  `);

  const defaults = [
    [34, 38],
    [29, 34],
    [31, 36],
    [18, 20],
    [26, 32],
  ];

  subjects.forEach((subj, idx) => {
    const [att, tot] = defaults[idx % defaults.length];
    insertAtt.run(userId, subj.id, att, tot);
  });

  const existingDocs = db
    .prepare('SELECT COUNT(*) as c FROM student_documents WHERE user_id = ?')
    .get(userId) as { c: number };

  if (existingDocs.c === 0) {
    const insertDoc = db.prepare(`
      INSERT INTO student_documents (user_id, title, doc_category, file_name, file_data, verification_status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const bonafideText = Buffer.from(
      `SURYODAYA COLLEGE OF ENGINEERING & TECHNOLOGY, NAGPUR\nOFFICIAL DIGITAL BONAFIDE RECORD\nStudent User ID: ${userId}\nDepartment: ${departmentCode}\nAcademic Session: 2026-2027\nStatus: Active Enrolled Student\nGenerated via CAMPUS360 Smart Document Center`,
      'utf8'
    ).toString('base64');

    insertDoc.run(
      userId,
      'Academic Session 2026-27 Bonafide Certificate',
      'Academic Record',
      'SCET_Bonafide_2026_27.txt',
      `data:text/plain;base64,${bonafideText}`,
      'Verified'
    );
    insertDoc.run(
      userId,
      'Semester Tuition & Library Clearance Receipt',
      'Fee Receipt',
      'SCET_Clearance_Receipt.txt',
      `data:text/plain;base64,${bonafideText}`,
      'Verified'
    );
  }
}

function seedInitialData(): void {
  const deptCount = (db.prepare('SELECT COUNT(*) as c FROM departments').get() as { c: number }).c;
  if (deptCount > 0) return;

  const insertDept = db.prepare(
    'INSERT INTO departments (code, name, hod_name, building_location, intake) VALUES (?, ?, ?, ?, ?)'
  );
  insertDept.run('CSE', 'Computer Science & Engineering', 'Dr. M. K. Deshpande', 'Main Academic Block · Wing A (2nd Floor)', 180);
  insertDept.run('AIDS', 'Artificial Intelligence & Data Science', 'Dr. P. R. Waghmare', 'Main Academic Block · Wing B (2nd Floor)', 120);
  insertDept.run('ETC', 'Electronics & Telecommunication Engineering', 'Dr. S. V. Joshi', 'Main Academic Block · Wing A (1st Floor)', 120);
  insertDept.run('ME', 'Mechanical Engineering', 'Dr. A. N. Bhoyar', 'Engineering Workshop & Labs Complex · Ground Floor', 120);
  insertDept.run('CE', 'Civil Engineering', 'Dr. R. T. Gadkari', 'Main Academic Block · Wing B (Ground Floor)', 60);
  insertDept.run('EE', 'Electrical Engineering', 'Dr. V. S. Thakare', 'Main Academic Block · Wing A (Ground Floor)', 60);

  // Unclaimed initial role profiles (password_hash is NULL until claimed on first sign-in or overridden via env)
  const insertUser = db.prepare(`
    INSERT INTO users (email, password_hash, role, full_name, department_code, roll_or_emp_id, semester, phone)
    VALUES (?, NULL, ?, ?, ?, ?, ?, ?)
  `);
  insertUser.run('admin@scetngp.edu.in', 'admin', 'Dr. Rajeshwari Patil', 'CSE', 'ADM-SCET-001', 0, '+91-712-2745001');
  insertUser.run('faculty@scetngp.edu.in', 'faculty', 'Prof. Snehal Kulkarni', 'CSE', 'FAC-CSE-104', 0, '+91-712-2745042');
  const studentInfo = insertUser.run('student@scetngp.edu.in', 'student', 'Aarav Deshmukh', 'CSE', 'EN24CS101', 6, '+91-9823011223');
  const sampleStudentId = Number(studentInfo.lastInsertRowid);

  const insertSubject = db.prepare(
    'INSERT INTO subjects (code, name, department_code, semester, faculty_name) VALUES (?, ?, ?, ?, ?)'
  );
  insertSubject.run('CS601', 'Distributed Systems & Cloud Infrastructure', 'CSE', 6, 'Prof. Snehal Kulkarni');
  insertSubject.run('CS602', 'Artificial Intelligence & Neural Networks', 'CSE', 6, 'Dr. P. R. Waghmare');
  insertSubject.run('CS603', 'Compiler Design & Language Processors', 'CSE', 6, 'Prof. R. S. Meshram');
  insertSubject.run('CS604L', 'Full-Stack & DevOps Engineering Lab', 'CSE', 6, 'Prof. Snehal Kulkarni');
  insertSubject.run('CS605', 'Cybersecurity & Cryptography', 'CSE', 6, 'Dr. M. K. Deshpande');

  initializeStudentAcademicRecords(sampleStudentId, 'CSE');

  // Notices
  const insertNotice = db.prepare(`
    INSERT INTO notices (title, category, department_code, content, priority, deadline_date, attachment_name, attachment_data, posted_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const circularBase64 = Buffer.from(
    'SURYODAYA COLLEGE OF ENGINEERING & TECHNOLOGY, NAGPUR\nOFFICIAL ACADEMIC CIRCULAR\nAll students are advised to complete examination form verification and review hall allocations via CAMPUS360.',
    'utf8'
  ).toString('base64');

  insertNotice.run(
    'End-Semester Examination Timetable & Hall Ticket Verification',
    'Examination',
    'ALL',
    'The Winter End-Semester Theory and Practical Examination schedule has been published. Students across all B.Tech semesters must verify subject codes and clear library dues before downloading hall tickets.',
    'Urgent',
    '2026-12-22',
    'SCET_Exam_Circular_Winter2026.txt',
    `data:text/plain;base64,${circularBase64}`,
    'Controller of Examinations'
  );
  insertNotice.run(
    'MahaDBT & AICTE Pragati/Saksham Scholarship Document Verification',
    'Scholarship',
    'ALL',
    'Students applying for MahaDBT Post-Matric and AICTE scholarships must submit verified income certificates, bonafide certificates, and previous semester mark sheets at the Administrative Scholarship Counter (Ground Floor) and log tracking IDs in CAMPUS360.',
    'Important',
    '2026-12-28',
    null,
    null,
    'Student Welfare & Scholarship Cell'
  );
  insertNotice.run(
    'SURYOTECH 2026 Smart Campus & AI Innovation Hackathon',
    'Department',
    'CSE',
    'Registrations are now open for the 24-hour inter-departmental hackathon hosted at the SCET Innovation & AI Lab Complex. Teams of 2–4 students can register directly under Events & Activities.',
    'Standard',
    '2026-12-18',
    null,
    null,
    'Department of CSE & AIDS'
  );
  insertNotice.run(
    'Campus Holiday Announcement – Winter Academic Break Day',
    'Holiday',
    'ALL',
    'Academic lectures and regular laboratory sessions will remain closed on 25 December 2026 on account of Christmas Public Holiday. Central Library reading hall will remain open from 10:00 AM to 4:00 PM.',
    'Standard',
    '2026-12-25',
    null,
    null,
    'Office of the Principal'
  );

  // Events
  const insertEvent = db.prepare(`
    INSERT INTO events (title, category, description, event_date, event_time, venue, organizer, capacity, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertEvent.run(
    'SURYOTECH 2026 – 24-Hour Smart India Campus Hackathon',
    'Hackathon',
    'Build deployable solutions in Smart Mobility, Clean Energy, EdTech, and Industrial IoT with mentorship from industry architects.',
    '2026-12-19',
    '09:00 AM',
    'Central Seminar Hall & AI Computing Lab C-201',
    'CSE & AI-DS Innovation Council',
    160,
    'Upcoming'
  );
  insertEvent.run(
    'Autonomous Robotics & Embedded Edge AI Workshop',
    'Workshop',
    'Hands-on hardware session covering ROS2 navigation, microcontroller sensor fusion, and PCB prototyping.',
    '2026-12-21',
    '10:30 AM',
    'Robotics & VLSI Studio E-205',
    'ETC & Mechanical Robotics Club',
    80,
    'Upcoming'
  );
  insertEvent.run(
    'SURYOTSAV Annual Cultural & Performing Arts Evening',
    'Cultural',
    'Inter-departmental music, theatre, classical dance, and fine arts showcase at the main college courtyard amphitheatre.',
    '2027-01-09',
    '04:30 PM',
    'SCET Main Courtyard Stage',
    'Suryodaya Cultural Council',
    400,
    'Upcoming'
  );
  insertEvent.run(
    'Enterprise Cloud Security & Site Reliability Seminar',
    'Seminar',
    'Guest lecture by senior cloud security engineers covering zero-trust microservices and Kubernetes production operations.',
    '2026-12-16',
    '02:00 PM',
    'Main Auditorium A-301',
    'Training & Placement Cell',
    200,
    'Upcoming'
  );
  insertEvent.run(
    'Inter-Branch Cricket & Athletics Championship',
    'Sports',
    'Annual departmental cricket, volleyball, and 100m track sprint tournament on the SCET sports ground.',
    '2027-01-04',
    '08:00 AM',
    'SCET Campus Sports Ground',
    'Department of Physical Education',
    250,
    'Upcoming'
  );

  // Canteen Items
  const insertCanteen = db.prepare(`
    INSERT INTO canteen_items (name, category, price, prep_mins, available, is_veg, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertCanteen.run('Nagpuri Tarri Poha & Masala Chai Combo', 'Breakfast', 35, 5, 1, 1, 'Fresh steamed poha topped with traditional spiced chickpea gravy, sev, and hot ginger tea.');
  insertCanteen.run('Crispy Masala Dosa with Sambhar & Chutney', 'South Indian', 55, 8, 1, 1, 'Golden roasted rice crepe stuffed with spiced potato mash and coconut chutney.');
  insertCanteen.run('SCET Special Veg Thali', 'Full Meals', 85, 10, 1, 1, '2 chapatis, paneer gravy, seasonal vegetable, dal tadka, jeera rice, salad, and curd.');
  insertCanteen.run('Grilled Paneer Tikka Roll', 'Quick Bites', 65, 7, 1, 1, 'Whole-wheat wrap filled with Tandoori paneer cubes, mint chutney, and crunchy onions.');
  insertCanteen.run('Hot Samosa Plate (2 Pcs)', 'Quick Bites', 25, 4, 1, 1, 'Freshly fried crispy potato-pea samosas served with tamarind and green chutney.');
  insertCanteen.run('Chilled Cold Coffee', 'Beverages', 45, 5, 1, 1, 'Creamy blended espresso cold coffee served chilled.');
  insertCanteen.run('Fresh Seasonal Fruit & Sprout Bowl', 'Healthy Choice', 50, 5, 1, 1, 'Hygienically cut seasonal fruits with steamed protein sprouts and lemon dressing.');

  // Scholarships
  const insertSch = db.prepare(`
    INSERT INTO scholarships (title, provider, benefit, eligibility, required_docs, deadline, official_url)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertSch.run(
    'MahaDBT Post-Matric Tuition & Exam Fee Scholarship',
    'Government of Maharashtra',
    'Up to 100% Tuition & Exam Fee Reimbursement as per category norms',
    'Maharashtra domicile B.Tech students admitted through CAP round meeting annual family income criteria.',
    'CAP Allotment Letter, Income Certificate, Domicile Certificate, Caste/EWS Validity (if applicable), Aadhaar-seeded Bank Account',
    '2026-12-31',
    'https://mahadbt.maharashtra.gov.in'
  );
  insertSch.run(
    'AICTE Pragati Scholarship Scheme for Girl Students',
    'All India Council for Technical Education (AICTE)',
    '₹50,000 per annum for academic expenses, books, and laptop',
    'Girl students admitted to First Year or Direct Second Year of AICTE-approved B.Tech degree with family income below ₹8 Lakh/annum.',
    '10th & 12th/Diploma Marksheets, Income Certificate, SCET Admission Bonafide, Tuition Fee Receipt',
    '2026-12-28',
    'https://scholarships.gov.in'
  );
  insertSch.run(
    'AICTE Saksham Scholarship for Specially-Abled Students',
    'All India Council for Technical Education (AICTE)',
    '₹50,000 per annum lump sum academic grant',
    'Specially-abled students (>= 40% disability) admitted to AICTE technical degree program with family income below ₹8 Lakh/annum.',
    'Disability Certificate, Income Certificate, CAP Admission Letter, Bonafide Certificate',
    '2026-12-28',
    'https://scholarships.gov.in'
  );
  insertSch.run(
    'Suryodaya Academic Excellence Merit Grant',
    'Suryodaya College Trust, Nagpur',
    '₹25,000 Merit Recognition Grant + Research Lab Sponsorship',
    'Top 3 CGPA rank holders (>= 9.0 CGPA) across each engineering department with >= 85% attendance and zero backlogs.',
    'University Semester Grade Cards, HOD Recommendation Form, Student ID Card',
    '2027-01-15',
    'https://scetngp.com'
  );

  // Verified Water Hygiene Inspection Logs (only verified physical inspection data, no fake live IoT readings)
  const insertWater = db.prepare(`
    INSERT INTO water_inspections (station_code, station_name, building, floor, last_inspected_at, inspector_name, tds_ppm, filter_stage_status, verified_status, remarks)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertWater.run(
    'WTR-BLK-A0',
    'RO Drinking Water Cooler #1',
    'Main Academic Block',
    'Ground Floor Lobby',
    '2026-12-09 09:30',
    'R. K. Bawankule (Estate Hygiene Officer)',
    92,
    'UV + 5-Stage RO Membrane Active',
    'Verified Safe',
    'Manual laboratory meter check passed. Stainless tank sanitized on 08 Dec.'
  );
  insertWater.run(
    'WTR-BLK-A2',
    'RO Drinking Water Cooler #3',
    'Main Academic Block',
    '2nd Floor CSE Corridor',
    '2026-12-09 10:15',
    'R. K. Bawankule (Estate Hygiene Officer)',
    98,
    'UV + Carbon Cartridge Replaced',
    'Verified Safe',
    'Cooling compressor and dispenser taps tested normal.'
  );
  insertWater.run(
    'WTR-CAN-01',
    'Central Canteen Hydration Bay',
    'Smart Canteen Plaza',
    'Ground Floor',
    '2026-12-08 16:00',
    'S. P. Meshram (Maintenance Supervisor)',
    105,
    'RO Pre-Filter Scheduled for Routine Wash',
    'Scheduled Maintenance',
    'Safe for consumption; secondary tap valve pressure adjustment scheduled.'
  );
  insertWater.run(
    'WTR-LIB-01',
    'Digital Library Reading Wing Cooler',
    'Library & Auditorium Wing',
    '1st Floor',
    '2026-12-10 08:45',
    'R. K. Bawankule (Estate Hygiene Officer)',
    88,
    'UV + RO Active',
    'Verified Safe',
    'Morning water clarity and TDS log verified prior to library opening.'
  );

  // Sample Tracked Complaints across cleanliness, washroom, water, grievance
  const insertComplaint = db.prepare(`
    INSERT INTO complaints (ticket_code, module_type, category, building, floor_or_area, description, is_anonymous, is_confidential, user_id, assigned_staff, status, resolution_note)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertComplaint.run(
    'CLN-2026-101',
    'cleanliness',
    'Overflowing Dustbins',
    'Smart Canteen Plaza',
    'Outdoor Seating North Side',
    'Recycling and wet-waste bins near outer seating tables filled up after lunch break.',
    0,
    0,
    sampleStudentId,
    'Housekeeping Team B (Supervisor M. Gedam)',
    'Resolved',
    'Bins cleared and additional 60L segregated bin placed at 2:15 PM.'
  );
  insertComplaint.run(
    'WSH-2026-102',
    'washroom',
    'Water Tap / Sensor Maintenance',
    'Main Academic Block',
    '1st Floor West Washroom',
    'Sink tap #2 has low water flow and liquid soap dispenser needs refilling.',
    1,
    0,
    null,
    'Plumbing & Sanitation Unit',
    'In Progress',
    'Soap dispenser refilled; plumber replacing aerator valve today.'
  );

  // Assignments
  const insertAssignment = db.prepare(`
    INSERT INTO assignments (title, subject_code, department_code, semester, description, due_date, max_marks, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertAssignment.run(
    'Raft Consensus & Fault-Tolerant Log Replication Simulation',
    'CS601',
    'CSE',
    6,
    'Implement leader election and log replication message trace for a 5-node cluster and upload your architecture report & test logs.',
    '2026-12-18',
    20,
    'Prof. Snehal Kulkarni'
  );
  insertAssignment.run(
    'Transformer Attention Weights & Tokenization Notebook',
    'CS602',
    'CSE',
    6,
    'Analyze multi-head self-attention visualizations on bilingual English-Hindi campus queries and document evaluation metrics.',
    '2026-12-21',
    20,
    'Dr. P. R. Waghmare'
  );
  insertAssignment.run(
    'OWASP API Security & Parameterized Query Audit Report',
    'CS605',
    'CSE',
    6,
    'Perform threat modeling and RBAC verification on a multi-role campus web application.',
    '2026-12-24',
    25,
    'Dr. M. K. Deshpande'
  );

  // Bus Routes (Nagpur -> SCET Campus Vihirgaon/Umred Road corridor)
  const insertBus = db.prepare(`
    INSERT INTO bus_routes (bus_number, route_name, stops_schedule, morning_arrival, evening_departure, driver_name, driver_contact, total_seats, occupied_seats, gps_hardware_connected)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertBus.run(
    'MH-31-CB-4101',
    'Route 01 · Sitabuldi – Ajni – Manewada – SCET Campus',
    'Sitabuldi (07:35 AM) → Rahate Colony (07:45 AM) → Ajni Sq (07:52 AM) → Tukdoji Putla (08:02 AM) → Manewada Sq (08:12 AM) → Dighori (08:22 AM) → SCET Campus (08:40 AM)',
    '08:40 AM',
    '04:45 PM',
    'Shri Suresh Chaudhary',
    '+91-9422104101',
    52,
    46,
    0
  );
  insertBus.run(
    'MH-31-CB-4102',
    'Route 02 · Sadar – Mankapur – Medical Sq – SCET Campus',
    'Mankapur Sq (07:25 AM) → Sadar Mount Rd (07:35 AM) → LIC Sq (07:45 AM) → Cotton Market (07:55 AM) → Medical Sq (08:08 AM) → Sakkardara (08:18 AM) → SCET Campus (08:42 AM)',
    '08:42 AM',
    '04:45 PM',
    'Shri Prakash Raut',
    '+91-9422104102',
    52,
    41,
    0
  );
  insertBus.run(
    'MH-31-CB-4103',
    'Route 03 · Dharampeth – Trimurti Nagar – Narendra Nagar – SCET',
    'Law College Sq (07:30 AM) → Shankar Nagar (07:38 AM) → Trimurti Nagar (07:50 AM) → Narendra Nagar (08:04 AM) → Besa Sq (08:15 AM) → Hudkeshwar (08:26 AM) → SCET Campus (08:45 AM)',
    '08:45 AM',
    '04:45 PM',
    'Shri Ganesh Titarmare',
    '+91-9422104103',
    52,
    49,
    0
  );
  insertBus.run(
    'MH-31-CB-4104',
    'Route 04 · Wardhaman Nagar – Telephone Exchange – Kharbi – SCET',
    'CA Road Agrasen Sq (07:40 AM) → Telephone Exchange (07:50 AM) → Wardhaman Nagar (08:00 AM) → Nandanvan (08:12 AM) → Kharbi Sq (08:22 AM) → SCET Campus (08:40 AM)',
    '08:40 AM',
    '04:45 PM',
    'Shri Vinod Ninave',
    '+91-9422104104',
    45,
    36,
    0
  );

  // Lost & Found
  const insertLF = db.prepare(`
    INSERT INTO lost_found_items (item_type, title, category, location, incident_date, description, reported_by_id, reported_by_name, status, admin_verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertLF.run(
    'Found',
    'Casio FX-991CW Scientific Calculator',
    'Electronics & Study Gear',
    'Central Digital Library · Table 4',
    '2026-12-09',
    'Black Casio ClassWiz calculator with grey slide cover left on reading table after 3 PM session. Deposited at Library Issue Counter.',
    null,
    'Library Circulation Desk',
    'Open',
    1
  );
  insertLF.run(
    'Lost',
    '65W USB-C Laptop Power Adapter',
    'Electronics & Study Gear',
    'AI & Computing Lab C-201',
    '2026-12-10',
    'Black Dell 65W Type-C charger with blue cable tie near workstation row 3.',
    sampleStudentId,
    'Aarav Deshmukh',
    'Open',
    1
  );

  // Library Books
  const insertBook = db.prepare(`
    INSERT INTO library_books (isbn, title, author, department_code, rack_location, total_copies, available_copies)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertBook.run('978-1449373320', 'Designing Data-Intensive Applications', 'Martin Kleppmann', 'CSE', 'Rack CS-A12', 10, 7);
  insertBook.run('978-0134610993', 'Artificial Intelligence: A Modern Approach (4th Ed.)', 'Stuart Russell & Peter Norvig', 'AIDS', 'Rack AI-B04', 12, 9);
  insertBook.run('978-0321486813', 'Compilers: Principles, Techniques, and Tools', 'Aho, Lam, Sethi, Ullman', 'CSE', 'Rack CS-C02', 8, 5);
  insertBook.run('978-0133591620', 'Modern Operating Systems', 'Andrew S. Tanenbaum', 'CSE', 'Rack CS-A05', 14, 11);
  insertBook.run('978-0070634216', 'Power System Analysis and Design', 'J. Duncan Glover', 'EE', 'Rack EE-D01', 9, 9);
  insertBook.run('978-8126551446', 'Shigley’s Mechanical Engineering Design', 'Richard G. Budynas', 'ME', 'Rack ME-E08', 11, 8);

  // Classrooms & Labs
  const insertRoom = db.prepare(`
    INSERT INTO classrooms_labs (room_code, name, room_type, building, floor, capacity, systems_count, current_schedule, availability_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertRoom.run('C-201', 'AI, Deep Learning & GPU Computing Lab', 'Computer Lab', 'Main Academic Block · Wing B', '2nd Floor', 64, 64, '10:30 AM – 12:30 PM: B.Tech Sem VI AI Lab · Free 01:30 PM – 04:30 PM', 'Available for Open Practice (Afternoon)');
  insertRoom.run('C-104', 'Full-Stack & Cloud Systems Lab', 'Computer Lab', 'Main Academic Block · Wing A', '1st Floor', 66, 66, '01:30 PM – 03:30 PM: CS604L DevOps Practical', 'In Scheduled Session');
  insertRoom.run('E-205', 'VLSI, Embedded IoT & Robotics Studio', 'Hardware Lab', 'Main Academic Block · Wing A', '2nd Floor', 40, 32, 'Open Project Hours: 11:00 AM – 04:30 PM', 'Available');
  insertRoom.run('M-102', 'CAD/CAM & Finite Element Simulation Lab', 'Simulation Lab', 'Workshop & Labs Complex', '1st Floor', 45, 45, '09:30 AM – 11:30 AM: Mechanical Design Batch B', 'Available');
  insertRoom.run('A-301', 'Suryodaya Smart Auditorium & Seminar Hall', 'Smart Classroom', 'Main Academic Block · Central', '3rd Floor', 240, 2, 'Reserved 02:00 PM for Cloud Security Seminar', 'Reserved');

  // Examinations
  const insertExam = db.prepare(`
    INSERT INTO examinations (title, exam_type, department_code, semester, subject_name, exam_date, time_slot, hall_allocation, details)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertExam.run('Winter End-Semester Theory Exam', 'Timetable', 'CSE', 6, 'CS601 · Distributed Systems & Cloud Infrastructure', '2026-12-29', '10:00 AM – 01:00 PM', 'Exam Hall A-202 & A-203', 'Carry official SCET photo ID card and verified Winter 2026 Hall Ticket.');
  insertExam.run('Winter End-Semester Theory Exam', 'Timetable', 'CSE', 6, 'CS602 · Artificial Intelligence & Neural Networks', '2026-12-31', '10:00 AM – 01:00 PM', 'Exam Hall A-202 & A-203', 'Non-programmable scientific calculators permitted.');
  insertExam.run('Winter End-Semester Practical Viva', 'HallTicket', 'CSE', 6, 'CS604L · Full-Stack & DevOps Engineering Lab', '2026-12-23', '09:30 AM – 12:30 PM', 'Lab C-104', 'Hall ticket clearance active for students with library & attendance verification.');
  insertExam.run('Internal Sessional Assessment – I Result Notice', 'ResultNotice', 'ALL', 6, 'Consolidated Department Sessional Evaluation', '2026-12-08', 'Published', 'Department Notice & Faculty Portal', 'Subject-wise sessional marks sheet available with course coordinators for review.');

  // Clubs & Placements
  const insertCP = db.prepare(`
    INSERT INTO clubs_placements (entry_type, title, category, organization_or_lead, eligibility, schedule_or_deadline, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertCP.run('Club', 'SCET Developer & AI Open-Source Society', 'Technical Club', 'Faculty Mentor: Prof. Snehal Kulkarni', 'Open to all B.Tech branches (Sem I–VIII)', 'Weekly Saturdays · 02:00 PM at Lab C-201', 'Peer coding sprints, competitive programming, GenAI product engineering, and national hackathon teams.');
  insertCP.run('Club', 'Suryodaya Robotics & Autonomous Systems Club', 'Technical Club', 'Faculty Mentor: Dr. S. V. Joshi', 'Open to ETC, ME, EE, CSE & AIDS students', 'Wednesdays & Fridays · 03:45 PM at E-205', 'Builds line-followers, autonomous rovers, and IoT smart campus prototypes.');
  insertCP.run('Placement', 'Campus Recruitment Drive – Software Engineer (2027 Batch)', 'Placement', 'Persistent Systems · T&P Cell SCET', 'B.Tech CSE / AIDS / ETC · CGPA >= 7.0, No active backlogs', 'Apply by 2026-12-20', 'Full-time Software Engineer role (CTC ₹6.5 – ₹9.0 LPA). Pre-placement talk followed by online coding assessment.');
  insertCP.run('Internship', 'AICTE – EduSkills Cloud & Cybersecurity Virtual Internship', 'Internship', 'Training & Placement Cell', 'B.Tech Sem IV & Sem VI across all engineering streams', 'Batch Starts 2027-01-05', '8-week guided industry cloud architecture & security certification cohort with project capstone.');
  insertCP.run('Training', 'Aptitude, System Design & Mock Interview Bootcamp', 'Training', 'SCET Training & Placement Office', 'Pre-final & Final Year Students', 'Every Tuesday & Thursday · 03:30 PM', 'Structured placement readiness sessions covering DSA, SQL, and HR/technical interviews.');

  // Emergency Contacts
  const insertEm = db.prepare(`
    INSERT INTO emergency_contacts (service_name, category, contact_number, location_on_campus, availability)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertEm.run('SCET Main Gate Security Control Room', 'Campus Security', '+91-712-2745100', 'Main Entrance Security Plaza', '24x7 Active');
  insertEm.run('Campus Medical & First-Aid Health Center', 'Medical Assistance', '+91-712-2745108', 'Main Academic Block · Ground Floor East', '08:30 AM – 05:30 PM (On-call Tie-up 24x7)');
  insertEm.run('Anti-Ragging & Student Welfare Helpline', 'Student Safety', '1800-180-5522', 'Principal & Dean Student Welfare Office', '24x7 Confidential');
  insertEm.run('Emergency Ambulance & Fire Response (Nagpur)', 'Public Emergency', '112 / 108 / 101', 'Direct Municipal Dispatch', '24x7 Toll-Free');

  // Academic Calendar
  const insertCal = db.prepare(`
    INSERT INTO academic_calendar (title, event_type, start_date, end_date, department_code, description)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertCal.run('SURYOTECH 2026 Smart Campus Hackathon', 'Event', '2026-12-19', '2026-12-20', 'ALL', '24-hour flagship technical innovation marathon.');
  insertCal.run('CS601 Distributed Systems Assignment Submission', 'Assignment', '2026-12-18', '2026-12-18', 'CSE', 'Final upload cutoff at 11:59 PM on CAMPUS360.');
  insertCal.run('End-Semester Practical & Viva Examinations', 'Examination', '2026-12-22', '2026-12-26', 'ALL', 'Department laboratory practical assessments.');
  insertCal.run('Christmas Public Holiday', 'Holiday', '2026-12-25', '2026-12-25', 'ALL', 'Institute academic holiday.');
  insertCal.run('Winter End-Semester Theory Examinations', 'Examination', '2026-12-29', '2027-01-12', 'ALL', 'University & Autonomous winter semester written exams.');

  // Community Posts
  const insertComm = db.prepare(`
    INSERT INTO community_posts (author_name, author_role, department_code, topic_tag, title, body, likes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertComm.run(
    'Aarav Deshmukh',
    'Student · CSE Sem VI',
    'CSE',
    'Hackathon Team-Up',
    'Looking for 1 Embedded/IoT Teammate for SURYOTECH 2026 Smart Energy Track',
    'We have 2 full-stack developers and 1 ML engineer building a campus solar + classroom occupancy optimizer. Anyone from ETC or EE comfortable with ESP32 sensor telemetry interested in joining?',
    14
  );
  insertComm.run(
    'Prof. Snehal Kulkarni',
    'Faculty · CSE',
    'CSE',
    'Academic Resource',
    'Distributed Systems Consensus Study Notes & Practice Paper Uploaded',
    'Check the Smart Notice Board and Assignment portal for reference diagrams on Raft log replication ahead of next week’s practical evaluation.',
    27
  );

  // Initial Notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, title, message, category, target_module)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertNotif.run(null, 'End-Semester Exam Schedule Published', 'Winter 2026 theory and practical dates are now live in Examination & Results.', 'Examination', 'exams');
  insertNotif.run(null, 'SURYOTECH 2026 Registrations Open', 'Reserve your team slot for the 24-hour Smart Campus Hackathon.', 'Event', 'events');
  insertNotif.run(null, 'MahaDBT Scholarship Verification Reminder', 'Submit verified documents before 28 December 2026.', 'Scholarship', 'scholarships');
}
