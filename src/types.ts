export const COLLEGE_NAME = 'Suryodaya College of Engineering & Technology';
export const PLATFORM_NAME = 'Campus Connect';
export const PLATFORM_TAGLINE = 'One Campus. Every Solution. One Smart Platform.';
export const COLLEGE_LOGO_URL = '/assets/aistudio/logo_surya_e7e80bcf.png';
export const COLLEGE_BUILDING_URL = '/assets/aistudio/suryo_3f670f33.jpg';

export type UserRole = 'student' | 'faculty' | 'admin';

export interface CampusUser {
  id: number;
  email: string;
  role: UserRole;
  full_name: string;
  department_code: string;
  roll_or_emp_id: string;
  semester: number;
  phone: string;
}

export type ModuleId =
  | 'home'
  | 'auth'
  | 'dashboard'
  | 'campus3d'
  | 'notices'
  | 'events'
  | 'canteen'
  | 'scholarships'
  | 'cleanliness'
  | 'washroom'
  | 'water'
  | 'attendance'
  | 'assignments'
  | 'bus'
  | 'lostfound'
  | 'grievance'
  | 'library'
  | 'labs'
  | 'exams'
  | 'clubs'
  | 'emergency'
  | 'calendar'
  | 'documents'
  | 'feedback'
  | 'map'
  | 'community';

export interface CampusNotification {
  id: number;
  user_id: number | null;
  title: string;
  message: string;
  category: string;
  target_module: ModuleId;
  is_read: number;
  created_at: string;
}

export interface FacilityDescriptor {
  id: ModuleId;
  code: string;
  title: string;
  category: 'Academics' | 'Campus Life' | 'Hygiene & Safety' | 'Support & Records';
  summary: string;
}

export const ALL_FACILITIES: FacilityDescriptor[] = [
  { id: 'notices', code: 'A', title: 'Smart Notice Board', category: 'Academics', summary: 'Official circulars, department notices, exam deadlines, and downloadable attachments.' },
  { id: 'events', code: 'B', title: 'Events & Activities', category: 'Campus Life', summary: 'Hackathons, technical workshops, seminars, cultural fests, and instant seat confirmation.' },
  { id: 'canteen', code: 'C', title: 'Smart Canteen', category: 'Campus Life', summary: 'Live digital menu, pricing, break-time pre-ordering, and token status tracking.' },
  { id: 'scholarships', code: 'D', title: 'Scholarship Portal', category: 'Support & Records', summary: 'MahaDBT, AICTE Pragati/Saksham, eligibility checklists, and institute verification tracking.' },
  { id: 'cleanliness', code: 'E', title: 'Campus Cleanliness', category: 'Hygiene & Safety', summary: 'Report classroom or courtyard cleaning needs with location tags, photos, and ticket tracking.' },
  { id: 'washroom', code: 'F', title: 'Smart Washroom Management', category: 'Hygiene & Safety', summary: 'Building & floor sanitation reporting with optional anonymous submission and staff dispatch.' },
  { id: 'water', code: 'G', title: 'Water Hygiene Monitoring', category: 'Hygiene & Safety', summary: 'Verified physical RO water quality inspection logs and cooler maintenance requests.' },
  { id: 'attendance', code: 'H', title: 'Smart Attendance', category: 'Academics', summary: 'Subject-wise attendance percentages, faculty roll marking, and correction requests.' },
  { id: 'assignments', code: 'I', title: 'Assignment Management', category: 'Academics', summary: 'Course assignment briefs, deadline tracking, document submission, and faculty grading.' },
  { id: 'bus', code: 'J', title: 'Smart Bus Management', category: 'Campus Life', summary: 'Nagpur city route timings, seat availability, and digital bus pass applications.' },
  { id: 'lostfound', code: 'K', title: 'Lost & Found', category: 'Support & Records', summary: 'Report or claim lost campus belongings with image uploads and admin verification.' },
  { id: 'grievance', code: 'L', title: 'Student Grievance Portal', category: 'Support & Records', summary: 'Confidential academic, infrastructure, and student welfare grievance resolution.' },
  { id: 'library', code: 'M', title: 'Digital Library', category: 'Academics', summary: 'Search engineering titles, check live rack availability, issue books, and track due dates.' },
  { id: 'labs', code: 'N', title: 'Classroom & Lab Management', category: 'Academics', summary: 'Computer & hardware lab schedules, occupancy status, and equipment malfunction logs.' },
  { id: 'exams', code: 'O', title: 'Examination & Results', category: 'Academics', summary: 'End-semester timetables, hall allocations, sessional result notices, and guidelines.' },
  { id: 'clubs', code: 'P', title: 'Clubs & Placements', category: 'Campus Life', summary: 'Technical & cultural clubs, AICTE internships, training bootcamps, and T&P drives.' },
  { id: 'emergency', code: 'Q', title: 'Emergency Support', category: 'Hygiene & Safety', summary: '24x7 campus security, medical first-aid contacts, anti-ragging helpline, and alert dispatch.' },
  { id: 'calendar', code: 'R', title: 'Academic Calendar', category: 'Academics', summary: 'Unified semester schedule covering exams, holidays, assignment cutoffs, and events.' },
  { id: 'documents', code: 'S', title: 'Digital Student Documents', category: 'Support & Records', summary: 'Secure vault for bonafide certificates, fee clearances, and uploaded academic records.' },
  { id: 'feedback', code: 'T', title: 'Feedback & Suggestions', category: 'Support & Records', summary: 'Department-wise constructive feedback with anonymous option and administration replies.' },
  { id: 'map', code: 'U', title: 'Campus Map & Navigation', category: 'Campus Life', summary: 'Interactive 2D directory + 3D spatial navigation across every SCET building and wing.' },
];
