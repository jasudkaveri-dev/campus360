import React, { useCallback, useEffect, useState } from 'react';
import {
  ALL_FACILITIES,
  COLLEGE_LOGO_URL,
  COLLEGE_NAME,
  PLATFORM_NAME,
  type CampusUser,
  type ModuleId,
} from '../types';
import { apiFetch } from '../api';
import {
  ArrowRight,
  BookOpen,
  Bus,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  IdCard,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
  Utensils,
} from 'lucide-react';

interface DashboardProps {
  user: CampusUser;
  onNavigate: (module: ModuleId) => void;
}

export const RoleDashboard: React.FC<DashboardProps> = ({ user, onNavigate }) => {
  if (user.role === 'admin') {
    return <AdminDashboard user={user} onNavigate={onNavigate} />;
  }
  if (user.role === 'faculty') {
    return <FacultyDashboard user={user} onNavigate={onNavigate} />;
  }
  return <StudentDashboard user={user} onNavigate={onNavigate} />;
};

// ==========================================
// 1. PERSONALIZED STUDENT DASHBOARD
// ==========================================
const StudentDashboard: React.FC<DashboardProps> = ({ user, onNavigate }) => {
  const [attendance, setAttendance] = useState<
    Array<{ id: number; code: string; name: string; faculty_name: string; attended_classes: number; total_classes: number }>
  >([]);
  const [assignments, setAssignments] = useState<Array<{ id: number; title: string; subject_code: string; due_date: string }>>([]);
  const [submissions, setSubmissions] = useState<Array<{ assignment_id: number; status: string; marks_awarded: number | null }>>([]);
  const [busPasses, setBusPasses] = useState<Array<{ bus_number: string; route_name: string; boarding_stop: string; pass_status: string }>>([]);
  const [scholarships, setScholarships] = useState<Array<{ scholarship_title: string; status: string }>>([]);
  const [orders, setOrders] = useState<Array<{ token_number: string; total_amount: number; status: string; pickup_time: string }>>([]);
  const [complaints, setComplaints] = useState<Array<{ ticket_code: string; module_type: string; category: string; status: string }>>([]);
  const [documents, setDocuments] = useState<Array<{ id: number; title: string; verification_status: string }>>([]);
  const [notices, setNotices] = useState<Array<{ id: number; title: string; category: string; deadline_date: string | null }>>([]);
  const [events, setEvents] = useState<Array<{ id: number; title: string; event_date: string; venue: string }>>([]);

  const loadData = useCallback(async () => {
    try {
      const [attRes, asgRes, busRes, schRes, ordRes, cmpRes, docRes, ovRes] = await Promise.all([
        apiFetch<{ records: typeof attendance }>('/api/attendance'),
        apiFetch<{ assignments: typeof assignments; submissions: typeof submissions }>('/api/assignments'),
        apiFetch<{ registrations: typeof busPasses }>('/api/buses'),
        apiFetch<{ applications: typeof scholarships }>('/api/scholarships'),
        apiFetch<{ orders: typeof orders }>('/api/canteen/orders'),
        apiFetch<{ complaints: Array<{ ticket_code: string; module_type: string; category: string; status: string; user_id: number | null }> }>('/api/complaints'),
        apiFetch<{ documents: typeof documents }>('/api/documents'),
        apiFetch<{ notices: typeof notices; events: typeof events }>('/api/overview'),
      ]);
      setAttendance(attRes.records || []);
      setAssignments(asgRes.assignments || []);
      setSubmissions(asgRes.submissions || []);
      setBusPasses(busRes.registrations || []);
      setScholarships(schRes.applications || []);
      setOrders(ordRes.orders || []);
      setComplaints((cmpRes.complaints || []).filter((c) => c.user_id === user.id));
      setDocuments(docRes.documents || []);
      setNotices(ovRes.notices || []);
      setEvents(ovRes.events || []);
    } catch {
      // ignore partial failure
    }
  }, [user.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalAttended = attendance.reduce((acc, r) => acc + r.attended_classes, 0);
  const totalClasses = attendance.reduce((acc, r) => acc + r.total_classes, 0);
  const overallPct = totalClasses > 0 ? Math.round((totalAttended / totalClasses) * 100) : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header & Digital Student ID Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">
              Student Academic &amp; Campus Workspace
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-1">
              Welcome, {user.full_name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Enrollment: {user.roll_or_emp_id}</span>
              <span aria-hidden="true">·</span>
              <span>Department: {user.department_code}</span>
              <span aria-hidden="true">·</span>
              <span>B.Tech Semester {user.semester}</span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 border-t border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Overall Attendance</div>
              <div
                className={`text-xl font-display font-bold tabular-nums mt-0.5 ${
                  overallPct >= 75 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {overallPct}%
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Assignments</div>
              <div className="text-xl font-display font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                {submissions.length}/{assignments.length} Done
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Digital Vault Docs</div>
              <div className="text-xl font-display font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                {documents.length} Verified
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Tracked Tickets</div>
              <div className="text-xl font-display font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                {complaints.length} Logged
              </div>
            </div>
          </div>
        </div>

        {/* Digital Student ID Card with Official Suryodaya Logo */}
        <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#0B1936] via-[#0F244A] to-[#081226] text-white border border-cyan-500/30 p-6 flex flex-col justify-between shadow-lg">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-lg bg-white p-1 shrink-0 flex items-center justify-center">
                <img
                  src={COLLEGE_LOGO_URL}
                  alt="SCET Logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <div className="text-[11px] text-cyan-300 font-semibold">DIGITAL STUDENT IDENTITY</div>
                <div className="text-xs font-semibold text-white leading-snug">{COLLEGE_NAME}</div>
              </div>
            </div>
            <IdCard className="w-5 h-5 text-cyan-400 shrink-0" />
          </div>

          <div className="my-4 grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-slate-400">Student Name</div>
              <div className="font-semibold text-white mt-0.5">{user.full_name}</div>
            </div>
            <div>
              <div className="text-slate-400">Enrollment ID</div>
              <div className="font-mono font-semibold text-cyan-300 mt-0.5">{user.roll_or_emp_id}</div>
            </div>
            <div>
              <div className="text-slate-400">Branch &amp; Sem</div>
              <div className="font-semibold text-white mt-0.5">
                B.Tech {user.department_code} · Sem {user.semester}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Campus Pass</div>
              <div className="font-semibold text-emerald-300 mt-0.5">Active 2026–2027</div>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300">
            <span className="font-mono">{user.email}</span>
            <button
              onClick={() => onNavigate('documents')}
              className="text-cyan-300 hover:underline font-medium"
            >
              Document Vault →
            </button>
          </div>
        </div>
      </div>

      {/* Subject-Wise Attendance + Assignments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white">
              Subject-Wise Attendance Ledger
            </h2>
            <button
              onClick={() => onNavigate('attendance')}
              className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
            >
              Correction Request →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3">Code</th>
                  <th className="py-2.5 pr-3">Course Title</th>
                  <th className="py-2.5 pr-3 text-right">Classes</th>
                  <th className="py-2.5 text-right">Percentage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {attendance.map((r) => {
                  const pct = r.total_classes > 0 ? Math.round((r.attended_classes / r.total_classes) * 100) : 0;
                  return (
                    <tr key={r.id}>
                      <td className="py-3 pr-3 font-mono font-semibold text-blue-600 dark:text-cyan-400">{r.code}</td>
                      <td className="py-3 pr-3 font-medium text-slate-900 dark:text-slate-100">{r.name}</td>
                      <td className="py-3 pr-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {r.attended_classes}/{r.total_classes}
                      </td>
                      <td
                        className={`py-3 text-right font-mono font-semibold tabular-nums ${
                          pct >= 75 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {pct}% ({pct >= 75 ? 'Eligible' : 'Low'})
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Assignment Deadlines */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white">
                Assignment Deadlines
              </h2>
              <button
                onClick={() => onNavigate('assignments')}
                className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
              >
                Upload Work →
              </button>
            </div>
            <div className="space-y-3">
              {assignments.slice(0, 4).map((asg) => {
                const sub = submissions.find((s) => s.assignment_id === asg.id);
                return (
                  <div
                    key={asg.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-semibold text-blue-600 dark:text-cyan-400">{asg.subject_code}</span>
                      <span className="font-mono tabular-nums">Due {asg.due_date}</span>
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1">{asg.title}</div>
                    <div className="text-[11px] mt-1 text-slate-600 dark:text-slate-300">
                      Status:{' '}
                      <strong className={sub ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                        {sub ? `${sub.status}${sub.marks_awarded != null ? ` (${sub.marks_awarded} marks)` : ''}` : 'Pending Upload'}
                      </strong>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bus Details, Canteen Orders, Scholarship Status & Latest Notices */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white">Smart Bus Pass</h3>
              <Bus className="w-4 h-4 text-cyan-500" />
            </div>
            {busPasses.length > 0 ? (
              <div className="mt-3 text-xs space-y-1 text-slate-600 dark:text-slate-300">
                <div className="font-semibold text-slate-900 dark:text-white">{busPasses[0].bus_number}</div>
                <div>{busPasses[0].route_name}</div>
                <div>Stop: {busPasses[0].boarding_stop}</div>
                <div className="font-semibold text-blue-600 dark:text-cyan-400">{busPasses[0].pass_status}</div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                No active bus pass linked yet. Browse 4 Nagpur city routes and reserve a seat.
              </p>
            )}
          </div>
          <button
            onClick={() => onNavigate('bus')}
            className="mt-4 text-left text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
          >
            Open Bus Management →
          </button>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white">Smart Canteen Orders</h3>
              <Utensils className="w-4 h-4 text-cyan-500" />
            </div>
            {orders.length > 0 ? (
              <div className="mt-3 space-y-2">
                {orders.slice(0, 2).map((o) => (
                  <div key={o.token_number} className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">{o.token_number}</span> · ₹
                    {o.total_amount} · <span className="text-emerald-600 dark:text-emerald-400">{o.status}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Pre-order snacks or meals before lecture break to skip queues.
              </p>
            )}
          </div>
          <button
            onClick={() => onNavigate('canteen')}
            className="mt-4 text-left text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
          >
            Order from Smart Canteen →
          </button>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white">
                Scholarships &amp; Calendar
              </h3>
              <BookOpen className="w-4 h-4 text-cyan-500" />
            </div>
            {scholarships.length > 0 ? (
              <div className="mt-3 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <div className="font-semibold text-slate-900 dark:text-white">{scholarships[0].scholarship_title}</div>
                <div className="text-emerald-600 dark:text-emerald-400">{scholarships[0].status}</div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                {notices.length} active notices &amp; {events.length} upcoming campus events available this week.
              </p>
            )}
          </div>
          <div className="mt-4 flex items-center gap-3 text-xs font-semibold text-blue-600 dark:text-cyan-400">
            <button onClick={() => onNavigate('scholarships')} className="hover:underline">
              Scholarships →
            </button>
            <button onClick={() => onNavigate('calendar')} className="hover:underline">
              Calendar →
            </button>
          </div>
        </div>
      </div>

      {/* Quick Access to All 21 Campus Facilities */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white mb-4">
          All Campus Facility Modules
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {ALL_FACILITIES.map((f) => (
            <button
              key={f.id}
              onClick={() => onNavigate(f.id)}
              className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-cyan-500 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors text-left"
            >
              <span className="truncate">{f.title}</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 2. DEDICATED FACULTY DASHBOARD
// ==========================================
const FacultyDashboard: React.FC<DashboardProps> = ({ user, onNavigate }) => {
  const [roster, setRoster] = useState<
    Array<{
      id: number;
      full_name: string;
      roll_or_emp_id: string;
      code: string;
      name: string;
      attended_classes: number;
      total_classes: number;
    }>
  >([]);
  const [corrections, setCorrections] = useState<
    Array<{
      id: number;
      full_name: string;
      roll_or_emp_id: string;
      subject_code: string;
      date_of_class: string;
      reason: string;
      status: string;
    }>
  >([]);
  const [submissions, setSubmissions] = useState<
    Array<{
      id: number;
      full_name: string;
      roll_or_emp_id: string;
      assignment_title: string;
      max_marks: number;
      submission_note: string;
      file_name: string;
      status: string;
      marks_awarded: number | null;
      faculty_feedback: string;
    }>
  >([]);

  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeCategory, setNoticeCategory] = useState('Department');
  const [noticeContent, setNoticeContent] = useState('');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const [gradeInputs, setGradeInputs] = useState<Record<number, { marks: string; feedback: string }>>({});

  const loadFacultyData = useCallback(async () => {
    try {
      const [attRes, asgRes] = await Promise.all([
        apiFetch<{ records: typeof roster; corrections: typeof corrections }>('/api/attendance'),
        apiFetch<{ submissions: typeof submissions }>('/api/assignments'),
      ]);
      setRoster(attRes.records || []);
      setCorrections(attRes.corrections || []);
      setSubmissions(asgRes.submissions || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadFacultyData();
  }, [loadFacultyData]);

  const markAttendance = async (recordId: number, present: boolean) => {
    await apiFetch('/api/attendance/mark', {
      method: 'POST',
      body: JSON.stringify({ record_id: recordId, present }),
    });
    setStatusBanner(`Attendance recorded (${present ? 'Present' : 'Absent'}).`);
    loadFacultyData();
  };

  const handleCorrection = async (corrId: number, approve: boolean) => {
    await apiFetch(`/api/attendance/corrections/${corrId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        approve,
        faculty_remark: approve ? 'Verified by course faculty' : 'Attendance sheet mismatch',
      }),
    });
    setStatusBanner(`Attendance correction ${approve ? 'approved' : 'declined'}.`);
    loadFacultyData();
  };

  const publishQuickNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeContent.trim()) return;
    await apiFetch('/api/notices', {
      method: 'POST',
      body: JSON.stringify({
        title: noticeTitle,
        category: noticeCategory,
        department_code: user.department_code,
        content: noticeContent,
        priority: 'Important',
      }),
    });
    setNoticeTitle('');
    setNoticeContent('');
    setStatusBanner('Official notice published and broadcasted to live campus notifications.');
  };

  const evaluateSubmission = async (subId: number) => {
    const entry = gradeInputs[subId] || { marks: '18', feedback: 'Well structured implementation.' };
    await apiFetch(`/api/assignments/submissions/${subId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        marks_awarded: Number(entry.marks || 18),
        faculty_feedback: entry.feedback || 'Evaluated by faculty.',
      }),
    });
    setStatusBanner('Assignment marks & feedback saved.');
    loadFacultyData();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Faculty Header */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-white p-1 border border-slate-200 dark:border-slate-700 shrink-0 flex items-center justify-center">
            <img src={COLLEGE_LOGO_URL} alt="SCET Logo" referrerPolicy="no-referrer" className="w-full h-full object-contain" />
          </div>
          <div>
            <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">
              {PLATFORM_NAME} Faculty Academic Console
            </div>
            <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white">{user.full_name}</h1>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Employee ID: {user.roll_or_emp_id} · Department of {user.department_code}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onNavigate('assignments')}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
          >
            Upload Assignment
          </button>
          <button
            onClick={() => onNavigate('exams')}
            className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold transition-colors"
          >
            Manage Exams
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
          <span>{statusBanner}</span>
          <button onClick={() => setStatusBanner(null)} className="font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Attendance Marking + Quick Notice Publisher */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white">
              Student Attendance Roster
            </h2>
            <ClipboardCheck className="w-4 h-4 text-cyan-500" />
          </div>

          <div className="overflow-x-auto max-h-[340px]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-2">Student</th>
                  <th className="py-2 pr-2">Subject</th>
                  <th className="py-2 pr-2 text-right">Count</th>
                  <th className="py-2 text-right">Mark Lecture</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {roster.slice(0, 12).map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-2">
                      <div className="font-semibold text-slate-900 dark:text-white">{row.full_name}</div>
                      <div className="font-mono text-[11px] text-slate-500">{row.roll_or_emp_id}</div>
                    </td>
                    <td className="py-2.5 pr-2 font-mono text-blue-600 dark:text-cyan-400">{row.code}</td>
                    <td className="py-2.5 pr-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {row.attended_classes}/{row.total_classes}
                    </td>
                    <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        onClick={() => markAttendance(row.id, true)}
                        className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
                      >
                        + Present
                      </button>
                      <button
                        onClick={() => markAttendance(row.id, false)}
                        className="px-2.5 py-1 rounded-md bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-medium"
                      >
                        Absent
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {corrections.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white mb-2">
                Student Attendance Correction Requests
              </h3>
              <div className="space-y-2">
                {corrections.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-white">{c.full_name}</span> ({c.subject_code} ·{' '}
                      {c.date_of_class}) — {c.reason} · <span className="text-blue-600 dark:text-cyan-400">{c.status}</span>
                    </div>
                    {c.status === 'Pending Faculty Review' && (
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => handleCorrection(c.id, true)}
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white font-medium"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleCorrection(c.id, false)}
                          className="px-2.5 py-1 rounded bg-red-600 text-white font-medium"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Publish Department / Academic Notice */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white mb-4">
            Publish Academic / Department Notice
          </h2>
          <form onSubmit={publishQuickNotice} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Notice Title</label>
              <input
                type="text"
                required
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                placeholder="e.g. CS604L Practical Batch Schedule"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Category</label>
              <select
                value={noticeCategory}
                onChange={(e) => setNoticeCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-white"
              >
                <option value="Department">Department Notice</option>
                <option value="Examination">Examination Update</option>
                <option value="Assignment">Assignment Announcement</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Circular Details</label>
              <textarea
                rows={4}
                required
                value={noticeContent}
                onChange={(e) => setNoticeContent(e.target.value)}
                placeholder="Write instructions for students..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
            >
              Publish Notice &amp; Notify Students
            </button>
          </form>
        </div>
      </div>

      {/* Student Assignment Submissions Review */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white">
            Student Assignment Submissions ({submissions.length})
          </h2>
          <FileText className="w-4 h-4 text-cyan-500" />
        </div>

        {submissions.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No student submissions uploaded yet. Students can upload solutions from the Assignment Management module.
          </p>
        ) : (
          <div className="space-y-3">
            {submissions.map((sub) => (
              <div
                key={sub.id}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="text-xs space-y-1">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {sub.full_name} ({sub.roll_or_emp_id}) — {sub.assignment_title}
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    File: <span className="font-mono">{sub.file_name}</span> · Note: {sub.submission_note}
                  </div>
                  <div className="text-blue-600 dark:text-cyan-400">
                    Status: {sub.status}{' '}
                    {sub.marks_awarded != null && `· Marks: ${sub.marks_awarded}/${sub.max_marks} · ${sub.faculty_feedback}`}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={sub.max_marks}
                    placeholder={`Marks /${sub.max_marks}`}
                    value={gradeInputs[sub.id]?.marks ?? ''}
                    onChange={(e) =>
                      setGradeInputs((prev) => ({
                        ...prev,
                        [sub.id]: { marks: e.target.value, feedback: prev[sub.id]?.feedback ?? '' },
                      }))
                    }
                    className="w-24 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Feedback..."
                    value={gradeInputs[sub.id]?.feedback ?? ''}
                    onChange={(e) =>
                      setGradeInputs((prev) => ({
                        ...prev,
                        [sub.id]: { marks: prev[sub.id]?.marks ?? '18', feedback: e.target.value },
                      }))
                    }
                    className="w-44 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
                  />
                  <button
                    onClick={() => evaluateSubmission(sub.id)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                  >
                    Save Grade
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ==========================================
// 3. CENTRAL ADMIN DASHBOARD
// ==========================================
const AdminDashboard: React.FC<DashboardProps> = ({ user, onNavigate }) => {
  const [adminTab, setAdminTab] = useState<'complaints' | 'users' | 'operations'>('complaints');
  const [summary, setSummary] = useState<{
    metrics: {
      totalStudents: number;
      totalFaculty: number;
      totalDepartments: number;
      openComplaints: number;
      resolvedComplaints: number;
      activeOrders: number;
      busApplications: number;
      scholarshipApps: number;
    };
    users: Array<{
      id: number;
      email: string;
      role: string;
      full_name: string;
      department_code: string;
      roll_or_emp_id: string;
    }>;
    departments: Array<{ id: number; code: string; name: string; hod_name: string; intake: number }>;
  } | null>(null);

  const [complaints, setComplaints] = useState<
    Array<{
      id: number;
      ticket_code: string;
      module_type: string;
      category: string;
      building: string;
      floor_or_area: string;
      description: string;
      reporter_name: string;
      assigned_staff: string;
      status: string;
      resolution_note: string;
    }>
  >([]);

  const [busRegs, setBusRegs] = useState<
    Array<{ id: number; full_name: string; roll_or_emp_id: string; bus_number: string; boarding_stop: string; pass_status: string }>
  >([]);
  const [orders, setOrders] = useState<
    Array<{ id: number; token_number: string; full_name: string; total_amount: number; status: string }>
  >([]);

  const [ticketEdits, setTicketEdits] = useState<Record<number, { staff: string; status: string; note: string }>>({});

  // New user form
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPass, setNewUserPass] = useState('');
  const [newUserRole, setNewUserRole] = useState<'faculty' | 'student' | 'admin'>('faculty');
  const [newUserDept, setNewUserDept] = useState('CSE');
  const [newUserIdCode, setNewUserIdCode] = useState('');

  const [toast, setToast] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [sumRes, cmpRes, busRes, ordRes] = await Promise.all([
        apiFetch<NonNullable<typeof summary>>('/api/admin/summary'),
        apiFetch<{ complaints: typeof complaints }>('/api/complaints'),
        apiFetch<{ registrations: typeof busRegs }>('/api/buses'),
        apiFetch<{ orders: typeof orders }>('/api/canteen/orders'),
      ]);
      setSummary(sumRes);
      setComplaints(cmpRes.complaints || []);
      setBusRegs(busRes.registrations || []);
      setOrders(ordRes.orders || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const updateComplaint = async (c: (typeof complaints)[number]) => {
    const edit = ticketEdits[c.id] || {
      staff: c.assigned_staff,
      status: 'Resolved',
      note: 'Inspected and resolved by campus maintenance team.',
    };
    await apiFetch(`/api/complaints/${c.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        assigned_staff: edit.staff,
        status: edit.status,
        resolution_note: edit.note,
      }),
    });
    setToast(`Ticket ${c.ticket_code} updated to ${edit.status}.`);
    loadAll();
  };

  const createNewUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          full_name: newUserName,
          email: newUserEmail,
          password: newUserPass,
          role: newUserRole,
          department_code: newUserDept,
          roll_or_emp_id: newUserIdCode,
        }),
      });
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPass('');
      setNewUserIdCode('');
      setToast('New campus user provisioned.');
      loadAll();
    } catch (err: unknown) {
      setToast(err instanceof Error ? err.message : 'Failed to create user.');
    }
  };

  const approveBusPass = async (regId: number) => {
    await apiFetch(`/api/buses/registrations/${regId}`, {
      method: 'PATCH',
      body: JSON.stringify({ pass_status: 'Active Bus Pass' }),
    });
    setToast('Student Bus Pass approved.');
    loadAll();
  };

  const updateOrderState = async (ordId: number, status: string) => {
    await apiFetch(`/api/canteen/orders/${ordId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setToast(`Canteen order marked ${status}.`);
    loadAll();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Central Admin Banner */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-white p-1 border border-slate-200 dark:border-slate-700 shrink-0 flex items-center justify-center">
            <img src={COLLEGE_LOGO_URL} alt="SCET Logo" referrerPolicy="no-referrer" className="w-full h-full object-contain" />
          </div>
          <div>
            <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">
              Central Campus Administration · {COLLEGE_NAME}
            </div>
            <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
              {user.full_name} ({user.roll_or_emp_id})
            </h1>
          </div>
        </div>

        <button
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Live Telemetry</span>
        </button>
      </div>

      {toast && (
        <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-cyan-950/40 border border-blue-200 dark:border-cyan-800 text-xs text-blue-900 dark:text-cyan-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
          <button onClick={() => setToast(null)} className="font-semibold underline">
            Close
          </button>
        </div>
      )}

      {/* 4-Column Analytics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Students &amp; Faculty</div>
          <div className="text-2xl font-display font-bold text-slate-900 dark:text-white tabular-nums mt-1">
            {summary?.metrics.totalStudents ?? 1} Students · {summary?.metrics.totalFaculty ?? 1} Faculty
          </div>
          <div className="text-xs text-slate-500 mt-1">{summary?.metrics.totalDepartments ?? 6} Academic Departments</div>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Complaints &amp; Hygiene</div>
          <div className="text-2xl font-display font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-1">
            {summary?.metrics.openComplaints ?? 0} Open
          </div>
          <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {summary?.metrics.resolvedComplaints ?? 0} Resolved
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Smart Canteen Queue</div>
          <div className="text-2xl font-display font-bold text-slate-900 dark:text-white tabular-nums mt-1">
            {summary?.metrics.activeOrders ?? 0} Active Tokens
          </div>
          <div className="text-xs text-slate-500 mt-1">Digital pre-order fulfillment</div>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Bus &amp; Scholarships</div>
          <div className="text-2xl font-display font-bold text-slate-900 dark:text-white tabular-nums mt-1">
            {summary?.metrics.busApplications ?? 0} Bus · {summary?.metrics.scholarshipApps ?? 0} Grants
          </div>
          <div className="text-xs text-slate-500 mt-1">Institute verification queue</div>
        </div>
      </div>

      {/* Admin Control Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-300/60 dark:border-slate-800 w-fit">
        <button
          onClick={() => setAdminTab('complaints')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            adminTab === 'complaints'
              ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Complaint Assignment &amp; Resolution ({complaints.length})
        </button>
        <button
          onClick={() => setAdminTab('users')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            adminTab === 'users'
              ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Users &amp; Departments ({summary?.users.length ?? 0})
        </button>
        <button
          onClick={() => setAdminTab('operations')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            adminTab === 'operations'
              ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Bus Passes &amp; Canteen Orders
        </button>
      </div>

      {/* TAB 1: COMPLAINT ASSIGNMENT & RESOLUTION */}
      {adminTab === 'complaints' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white">
              Campus Hygiene, Washroom, Water &amp; Confidential Grievance Queue
            </h2>
            <ShieldCheck className="w-5 h-5 text-cyan-500" />
          </div>

          <div className="space-y-3">
            {complaints.map((c) => {
              const edit = ticketEdits[c.id] ?? {
                staff: c.assigned_staff || 'Estate Maintenance Unit',
                status: c.status,
                note: c.resolution_note || '',
              };
              return (
                <div
                  key={c.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2 text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-bold text-blue-600 dark:text-cyan-400">{c.ticket_code}</span>
                      <span aria-hidden="true">·</span>
                      <span className="uppercase font-semibold">{c.module_type}</span>
                      <span aria-hidden="true">·</span>
                      <span>{c.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {c.building} ({c.floor_or_area})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>By: {c.reporter_name}</span>
                    </div>
                    <span className="font-semibold text-slate-900 dark:text-white">Status: {c.status}</span>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-300">{c.description}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2">
                    <input
                      type="text"
                      value={edit.staff}
                      onChange={(e) =>
                        setTicketEdits((prev) => ({ ...prev, [c.id]: { ...edit, staff: e.target.value } }))
                      }
                      placeholder="Assign Staff / Team..."
                      className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
                    />
                    <select
                      value={edit.status}
                      onChange={(e) =>
                        setTicketEdits((prev) => ({ ...prev, [c.id]: { ...edit, status: e.target.value } }))
                      }
                      className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
                    >
                      <option value="Reported">Reported</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                    <input
                      type="text"
                      value={edit.note}
                      onChange={(e) =>
                        setTicketEdits((prev) => ({ ...prev, [c.id]: { ...edit, note: e.target.value } }))
                      }
                      placeholder="Resolution remarks..."
                      className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
                    />
                    <button
                      onClick={() => updateComplaint(c)}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
                    >
                      Save &amp; Notify
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: USERS & DEPARTMENTS */}
      {adminTab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white">
                Registered Campus Accounts
              </h2>
              <Users className="w-4 h-4 text-cyan-500" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 pr-2">Name</th>
                    <th className="py-2 pr-2">Role</th>
                    <th className="py-2 pr-2">ID</th>
                    <th className="py-2">Email</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(summary?.users ?? []).map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-2 font-semibold text-slate-900 dark:text-white">{u.full_name}</td>
                      <td className="py-2.5 pr-2 uppercase text-blue-600 dark:text-cyan-400 font-semibold">{u.role}</td>
                      <td className="py-2.5 pr-2 font-mono">{u.roll_or_emp_id}</td>
                      <td className="py-2.5 font-mono text-slate-500">{u.email}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white mb-4">
              Provision Faculty / Student Account
            </h2>
            <form onSubmit={createNewUser} className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Full Name"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as 'faculty' | 'student' | 'admin')}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
                >
                  <option value="faculty">Faculty</option>
                  <option value="student">Student</option>
                  <option value="admin">Admin</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Emp / Roll ID"
                  value={newUserIdCode}
                  onChange={(e) => setNewUserIdCode(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newUserDept}
                  onChange={(e) => setNewUserDept(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
                >
                  <option value="CSE">CSE</option>
                  <option value="AIDS">AIDS</option>
                  <option value="ETC">ETC</option>
                  <option value="ME">ME</option>
                  <option value="CE">CE</option>
                  <option value="EE">EE</option>
                </select>
                <input
                  type="email"
                  required
                  placeholder="Email address"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
                />
              </div>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Initial password (min 6 chars)"
                value={newUserPass}
                onChange={(e) => setNewUserPass(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              />
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>Create Account</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: BUS PASS & CANTEEN OPERATIONS */}
      {adminTab === 'operations' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white mb-4">
              Bus Pass Applications ({busRegs.length})
            </h2>
            {busRegs.length === 0 ? (
              <p className="text-xs text-slate-500">No bus pass requests pending.</p>
            ) : (
              <div className="space-y-3">
                {busRegs.map((r) => (
                  <div
                    key={r.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {r.full_name} ({r.roll_or_emp_id})
                      </div>
                      <div className="text-slate-500">
                        {r.bus_number} · Stop: {r.boarding_stop} · {r.pass_status}
                      </div>
                    </div>
                    {r.pass_status !== 'Active Bus Pass' && (
                      <button
                        onClick={() => approveBusPass(r.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold shrink-0"
                      >
                        Approve Pass
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white mb-4">
              Canteen Order Queue ({orders.length})
            </h2>
            {orders.length === 0 ? (
              <p className="text-xs text-slate-500">No canteen orders placed yet.</p>
            ) : (
              <div className="space-y-3">
                {orders.map((o) => (
                  <div
                    key={o.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-white">
                        {o.token_number} · ₹{o.total_amount}
                      </div>
                      <div className="text-slate-500">
                        {o.full_name} · Status: {o.status}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => updateOrderState(o.id, 'Ready for Pickup')}
                        className="px-2.5 py-1 rounded bg-blue-600 text-white font-medium"
                      >
                        Ready
                      </button>
                      <button
                        onClick={() => updateOrderState(o.id, 'Completed')}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white font-medium"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Direct Admin Jump Grid to Every Campus Module */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <h2 className="text-base font-display font-bold text-slate-900 dark:text-white mb-3">
          Central Module Management Shortcuts
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {ALL_FACILITIES.map((f) => (
            <button
              key={f.id}
              onClick={() => onNavigate(f.id)}
              className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-xs font-medium text-slate-800 dark:text-slate-200 truncate text-left"
            >
              {f.code}. {f.title}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
