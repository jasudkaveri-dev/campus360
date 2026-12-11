import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch, readFileAsDataUrl } from '../../api';
import type { CampusUser, ModuleId } from '../../types';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  Monitor,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';

interface ModuleProps {
  user: CampusUser | null;
  onRequireAuth: () => void;
  onNavigate?: (m: ModuleId) => void;
}

// ==========================================
// A. SMART NOTICE BOARD
// ==========================================
export const SmartNoticeBoardModule: React.FC<ModuleProps> = ({ user }) => {
  const [notices, setNotices] = useState<
    Array<{
      id: number;
      title: string;
      category: string;
      department_code: string;
      content: string;
      priority: string;
      deadline_date: string | null;
      attachment_name: string | null;
      attachment_data: string | null;
      posted_by: string;
      created_at: string;
    }>
  >([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Announcement');
  const [dept, setDept] = useState('ALL');
  const [priority, setPriority] = useState('Standard');
  const [deadline, setDeadline] = useState('');
  const [content, setContent] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileData, setFileData] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<{ notices: typeof notices }>('/api/notices')
      .then((d) => setNotices(d.notices || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const canManage = user?.role === 'faculty' || user?.role === 'admin';

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/notices', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category,
          department_code: dept,
          priority,
          deadline_date: deadline || undefined,
          content,
          attachment_name: fileName || undefined,
          attachment_data: fileData || undefined,
        }),
      });
      setTitle('');
      setContent('');
      setDeadline('');
      setFileName('');
      setFileData('');
      setMsg('Notice published to Smart Notice Board.');
      load();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Failed to publish notice.');
    }
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/api/notices/${id}`, { method: 'DELETE' });
    load();
  };

  const filtered = notices.filter((n) => {
    const matchCat = catFilter === 'All' || n.category.toLowerCase() === catFilter.toLowerCase();
    const matchQ =
      !search.trim() ||
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.content.toLowerCase().includes(search.toLowerCase()) ||
      n.department_code.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchQ;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module A · Official Circulars</div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
            Smart Notice Board
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            Department notices, examination alerts, holiday circulars, deadlines, and downloadable attachments.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search circulars..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
          />
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-300/60 dark:border-slate-800 w-fit">
        {['All', 'Announcement', 'Examination', 'Department', 'Scholarship', 'Holiday', 'Assignment'].map((cat) => (
          <button
            key={cat}
            onClick={() => setCatFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              catFilter === cat
                ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-blue-50 dark:bg-cyan-950/40 border border-blue-200 dark:border-cyan-800 text-xs text-blue-900 dark:text-cyan-200">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={canManage ? 'lg:col-span-8 space-y-4' : 'lg:col-span-12 space-y-4'}>
          {filtered.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
              No notices match your current filter.
            </div>
          ) : (
            filtered.map((n) => (
              <div
                key={n.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-blue-600 dark:text-cyan-400">{n.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>Dept: {n.department_code}</span>
                    <span aria-hidden="true">·</span>
                    <span>Priority: {n.priority}</span>
                    {n.deadline_date && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-amber-600 dark:text-amber-400">Deadline {n.deadline_date}</span>
                      </>
                    )}
                  </div>
                  {canManage && (
                    <button
                      onClick={() => handleDelete(n.id)}
                      className="text-red-500 hover:text-red-600 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>

                <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">{n.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {n.content}
                </p>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>
                    Published by {n.posted_by} · <span className="font-mono">{n.created_at.slice(0, 10)}</span>
                  </span>
                  {n.attachment_data && (
                    <a
                      href={n.attachment_data}
                      download={n.attachment_name || 'SCET_Notice.txt'}
                      className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download {n.attachment_name || 'Circular'}</span>
                    </a>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {canManage && (
          <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 h-fit">
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white mb-3">
              Publish Official Notice
            </h2>
            <form onSubmit={handlePublish} className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Notice Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
                >
                  <option value="Announcement">Announcement</option>
                  <option value="Examination">Examination</option>
                  <option value="Department">Department</option>
                  <option value="Holiday">Holiday</option>
                  <option value="Scholarship">Scholarship</option>
                  <option value="Assignment">Assignment</option>
                </select>
                <select
                  value={dept}
                  onChange={(e) => setDept(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
                >
                  <option value="ALL">All Departments</option>
                  <option value="CSE">CSE</option>
                  <option value="AIDS">AIDS</option>
                  <option value="ETC">ETC</option>
                  <option value="ME">ME</option>
                  <option value="CE">CE</option>
                  <option value="EE">EE</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
                >
                  <option value="Standard">Standard</option>
                  <option value="Important">Important</option>
                  <option value="Urgent">Urgent</option>
                </select>
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
                />
              </div>
              <textarea
                rows={4}
                required
                placeholder="Notice body..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              />
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Optional PDF / Text Attachment</label>
                <input
                  type="file"
                  accept=".pdf,.txt,.png,.jpg,.jpeg"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const d = await readFileAsDataUrl(f);
                      setFileName(f.name);
                      setFileData(d);
                    } catch (err: unknown) {
                      setMsg(err instanceof Error ? err.message : 'Invalid file');
                    }
                  }}
                  className="w-full text-[11px]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
              >
                Publish Notice
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

// ==========================================
// H. SMART ATTENDANCE
// ==========================================
export const SmartAttendanceModule: React.FC<ModuleProps> = ({ user, onRequireAuth }) => {
  const [subjects, setSubjects] = useState<Array<{ id: number; code: string; name: string }>>([]);
  const [records, setRecords] = useState<
    Array<{
      id: number;
      code: string;
      name: string;
      faculty_name?: string;
      full_name?: string;
      roll_or_emp_id?: string;
      attended_classes: number;
      total_classes: number;
    }>
  >([]);
  const [corrections, setCorrections] = useState<
    Array<{
      id: number;
      full_name?: string;
      subject_code: string;
      date_of_class: string;
      reason: string;
      status: string;
      faculty_remark: string;
    }>
  >([]);

  const [subjectId, setSubjectId] = useState<number>(1);
  const [classDate, setClassDate] = useState('');
  const [reason, setReason] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!user) return;
    apiFetch<{ subjects: typeof subjects; records: typeof records; corrections: typeof corrections }>('/api/attendance')
      .then((d) => {
        setSubjects(d.subjects || []);
        setRecords(d.records || []);
        setCorrections(d.corrections || []);
        if (d.subjects?.[0]) setSubjectId(d.subjects[0].id);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
            Smart Attendance Portal
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Student attendance records are protected by role-based access control. Sign in as a Student, Faculty member, or Administrator to access attendance ledgers.
          </p>
          <button
            onClick={onRequireAuth}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
          >
            Sign In to View Attendance
          </button>
        </div>
      </div>
    );
  }

  const submitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/attendance/corrections', {
        method: 'POST',
        body: JSON.stringify({ subject_id: subjectId, date_of_class: classDate, reason }),
      });
      setClassDate('');
      setReason('');
      setStatusMsg('Attendance correction request submitted to faculty.');
      load();
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : 'Request failed.');
    }
  };

  const markClass = async (recordId: number, present: boolean) => {
    await apiFetch('/api/attendance/mark', {
      method: 'POST',
      body: JSON.stringify({ record_id: recordId, present }),
    });
    load();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module H · Academic Tracking</div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
          Smart Attendance Management
        </h1>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-white mb-4">
            {user.role === 'student' ? 'My Subject-Wise Attendance' : 'Department Attendance Roster'}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  {user.role !== 'student' && <th className="py-2 pr-3">Student</th>}
                  <th className="py-2 pr-3">Course</th>
                  <th className="py-2 pr-3 text-right">Attended</th>
                  <th className="py-2 pr-3 text-right">Percentage</th>
                  {user.role !== 'student' && <th className="py-2 text-right">Mark</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {records.map((r) => {
                  const pct = r.total_classes > 0 ? Math.round((r.attended_classes / r.total_classes) * 100) : 0;
                  return (
                    <tr key={r.id}>
                      {user.role !== 'student' && (
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-slate-900 dark:text-white">{r.full_name}</div>
                          <div className="font-mono text-[11px] text-slate-500">{r.roll_or_emp_id}</div>
                        </td>
                      )}
                      <td className="py-3 pr-3">
                        <span className="font-mono font-semibold text-blue-600 dark:text-cyan-400">{r.code}</span> ·{' '}
                        <span className="text-slate-900 dark:text-white font-medium">{r.name}</span>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono tabular-nums">
                        {r.attended_classes}/{r.total_classes}
                      </td>
                      <td
                        className={`py-3 pr-3 text-right font-mono font-semibold tabular-nums ${
                          pct >= 75 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {pct}%
                      </td>
                      {user.role !== 'student' && (
                        <td className="py-3 text-right space-x-1 whitespace-nowrap">
                          <button
                            onClick={() => markClass(r.id, true)}
                            className="px-2 py-1 rounded bg-emerald-600 text-white"
                          >
                            +P
                          </button>
                          <button
                            onClick={() => markClass(r.id, false)}
                            className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-800"
                          >
                            +A
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          {user.role === 'student' && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
              <h3 className="text-base font-display font-bold text-slate-900 dark:text-white mb-3">
                Request Attendance Correction
              </h3>
              <form onSubmit={submitCorrection} className="space-y-3 text-xs">
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.name}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={classDate}
                  onChange={(e) => setClassDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Reason (e.g. Represented college in hackathon / lab attendance sheet)"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                >
                  Submit Correction Request
                </button>
              </form>
            </div>
          )}

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white mb-2">
              Correction Requests Log
            </h3>
            {corrections.length === 0 ? (
              <p className="text-xs text-slate-500">No attendance correction requests logged.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {corrections.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {c.subject_code} · {c.date_of_class}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 mt-0.5">{c.reason}</div>
                    <div className="text-blue-600 dark:text-cyan-400 font-medium mt-1">{c.status}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// I. ASSIGNMENT MANAGEMENT
// ==========================================
export const AssignmentManagementModule: React.FC<ModuleProps> = ({ user, onRequireAuth }) => {
  const [assignments, setAssignments] = useState<
    Array<{
      id: number;
      title: string;
      subject_code: string;
      department_code: string;
      description: string;
      due_date: string;
      max_marks: number;
      created_by: string;
    }>
  >([]);
  const [submissions, setSubmissions] = useState<
    Array<{
      id: number;
      assignment_id: number;
      full_name?: string;
      submission_note: string;
      file_name: string;
      status: string;
      marks_awarded: number | null;
      faculty_feedback: string;
    }>
  >([]);

  const [activeUploadId, setActiveUploadId] = useState<number | null>(null);
  const [subNote, setSubNote] = useState('');
  const [subFileName, setSubFileName] = useState('');
  const [subFileData, setSubFileData] = useState('');

  // Faculty new assignment state
  const [newTitle, setNewTitle] = useState('');
  const [newSubj, setNewSubj] = useState('CS601');
  const [newDue, setNewDue] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<{ assignments: typeof assignments; submissions: typeof submissions }>('/api/assignments')
      .then((d) => {
        setAssignments(d.assignments || []);
        setSubmissions(d.submissions || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleStudentSubmit = async (e: React.FormEvent, assignmentId: number) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      await apiFetch(`/api/assignments/${assignmentId}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          submission_note: subNote,
          file_name: subFileName || 'Assignment_Solution.txt',
          file_data: subFileData || undefined,
        }),
      });
      setActiveUploadId(null);
      setSubNote('');
      setSubFileName('');
      setSubFileData('');
      setMsg('Assignment uploaded and recorded.');
      load();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleFacultyCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/assignments', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle,
          subject_code: newSubj,
          department_code: user?.department_code || 'CSE',
          due_date: newDue,
          description: newDesc,
          max_marks: 20,
        }),
      });
      setNewTitle('');
      setNewDue('');
      setNewDesc('');
      setMsg('New course assignment published.');
      load();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Failed to create assignment.');
    }
  };

  const isFacultyOrAdmin = user?.role === 'faculty' || user?.role === 'admin';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module I · Coursework &amp; Evaluation</div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
          Assignment Management
        </h1>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-blue-50 dark:bg-cyan-950/40 border border-blue-200 dark:border-cyan-800 text-xs text-blue-900 dark:text-cyan-200">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={isFacultyOrAdmin ? 'lg:col-span-8 space-y-4' : 'lg:col-span-12 space-y-4'}>
          {assignments.map((a) => {
            const mySub = user?.role === 'student' ? submissions.find((s) => s.assignment_id === a.id) : null;
            return (
              <div
                key={a.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div>
                    <span className="font-mono font-semibold text-blue-600 dark:text-cyan-400">{a.subject_code}</span> ·{' '}
                    <span>Max Marks: {a.max_marks}</span> · <span>By {a.created_by}</span>
                  </div>
                  <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">Due {a.due_date}</span>
                </div>

                <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">{a.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{a.description}</p>

                {mySub && (
                  <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-xs">
                    <div className="font-semibold text-emerald-800 dark:text-emerald-300">
                      {mySub.status} · File: {mySub.file_name}
                    </div>
                    {mySub.marks_awarded != null && (
                      <div className="mt-1 text-slate-700 dark:text-slate-200">
                        Marks Awarded: <strong>{mySub.marks_awarded}/{a.max_marks}</strong> · Feedback: {mySub.faculty_feedback}
                      </div>
                    )}
                  </div>
                )}

                {(!user || user.role === 'student') && (
                  <div>
                    {activeUploadId === a.id ? (
                      <form onSubmit={(e) => handleStudentSubmit(e, a.id)} className="mt-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                        <textarea
                          rows={2}
                          required
                          placeholder="Summary of your solution / repository link / notes..."
                          value={subNote}
                          onChange={(e) => setSubNote(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                        />
                        <input
                          type="file"
                          accept=".pdf,.txt,.png,.jpg,.jpeg"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              const d = await readFileAsDataUrl(f);
                              setSubFileName(f.name);
                              setSubFileData(d);
                            } catch (err: unknown) {
                              setMsg(err instanceof Error ? err.message : 'Invalid file');
                            }
                          }}
                          className="w-full text-[11px]"
                        />
                        <div className="flex gap-2">
                          <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">
                            Confirm Upload
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveUploadId(null)}
                            className="px-3 py-2 rounded-lg bg-slate-200 dark:bg-slate-800"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        onClick={() => (user ? setActiveUploadId(a.id) : onRequireAuth())}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{mySub ? 'Resubmit Solution' : 'Submit Assignment'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {isFacultyOrAdmin && (
          <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 h-fit">
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white mb-3">
              Upload New Assignment
            </h2>
            <form onSubmit={handleFacultyCreate} className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Assignment Title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Subject Code (CS601)"
                  value={newSubj}
                  onChange={(e) => setNewSubj(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 font-mono"
                />
                <input
                  type="date"
                  required
                  value={newDue}
                  onChange={(e) => setNewDue(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
                />
              </div>
              <textarea
                rows={4}
                required
                placeholder="Problem statement & deliverables..."
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
              >
                Publish Assignment
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

// ==========================================
// M. DIGITAL LIBRARY
// ==========================================
export const DigitalLibraryModule: React.FC<ModuleProps> = ({ user, onRequireAuth }) => {
  const [books, setBooks] = useState<
    Array<{
      id: number;
      isbn: string;
      title: string;
      author: string;
      department_code: string;
      rack_location: string;
      total_copies: number;
      available_copies: number;
    }>
  >([]);
  const [issues, setIssues] = useState<
    Array<{ id: number; title: string; isbn: string; issue_date: string; due_date: string; status: string; full_name?: string }>
  >([]);
  const [query, setQuery] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  // Admin add book
  const [isbn, setIsbn] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [rack, setRack] = useState('Rack CS-A15');

  const load = useCallback(() => {
    apiFetch<{ books: typeof books; issues: typeof issues }>('/api/library/books')
      .then((d) => {
        setBooks(d.books || []);
        setIssues(d.issues || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const issueBook = async (bookId: number) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await apiFetch<{ due_date: string }>(`/api/library/books/${bookId}/issue`, { method: 'POST' });
      setMsg(`Book issued! Return due date: ${res.due_date}`);
      load();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Could not issue book.');
    }
  };

  const returnBook = async (issueId: number) => {
    await apiFetch(`/api/library/issues/${issueId}/return`, { method: 'POST' });
    setMsg('Book returned to Central Library inventory.');
    load();
  };

  const addBook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/library/books', {
        method: 'POST',
        body: JSON.stringify({ isbn, title, author, department_code: 'CSE', rack_location: rack, total_copies: 6 }),
      });
      setIsbn('');
      setTitle('');
      setAuthor('');
      setMsg('New engineering volume added to Digital Library.');
      load();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Error adding book.');
    }
  };

  const filtered = books.filter(
    (b) =>
      !query.trim() ||
      b.title.toLowerCase().includes(query.toLowerCase()) ||
      b.author.toLowerCase().includes(query.toLowerCase()) ||
      b.isbn.includes(query)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module M · Knowledge Repository</div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
            SCET Central Digital Library
          </h1>
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, author, ISBN..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
          />
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((b) => (
          <div
            key={b.id}
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4"
          >
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-mono text-blue-600 dark:text-cyan-400">{b.department_code}</span>
                <span>{b.rack_location}</span>
              </div>
              <h3 className="text-base font-display font-bold text-slate-900 dark:text-white mt-1">{b.title}</h3>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{b.author}</div>
              <div className="text-[11px] font-mono text-slate-400 mt-1">ISBN: {b.isbn}</div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                Available: <strong>{b.available_copies}</strong>/{b.total_copies}
              </span>
              <button
                onClick={() => issueBook(b.id)}
                disabled={b.available_copies <= 0}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold"
              >
                {b.available_copies > 0 ? 'Issue Book (14 Days)' : 'Out of Stock'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Active Book Issues & Due Dates */}
      {user && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">
              Issued Books &amp; Due Date Ledger
            </h2>
            <BookOpen className="w-4 h-4 text-cyan-500" />
          </div>
          {issues.length === 0 ? (
            <p className="text-xs text-slate-500">No books currently issued on your card.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {issues.map((iss) => (
                <div
                  key={iss.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-white">{iss.title}</span>{' '}
                    {iss.full_name && <span>({iss.full_name})</span>} · Issued: {iss.issue_date} · Due:{' '}
                    <span className="font-mono text-amber-600 dark:text-amber-400">{iss.due_date}</span> · Status:{' '}
                    <strong>{iss.status}</strong>
                  </div>
                  {iss.status === 'Issued' && (
                    <button
                      onClick={() => returnBook(iss.id)}
                      className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                    >
                      Mark Returned
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {user?.role === 'admin' && (
        <form
          onSubmit={addBook}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs"
        >
          <input
            type="text"
            required
            placeholder="ISBN"
            value={isbn}
            onChange={(e) => setIsbn(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 font-mono"
          />
          <input
            type="text"
            required
            placeholder="Book Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          />
          <input
            type="text"
            required
            placeholder="Author"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          />
          <input
            type="text"
            required
            placeholder="Rack Location"
            value={rack}
            onChange={(e) => setRack(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          />
          <button type="submit" className="py-2 px-4 rounded-xl bg-blue-600 text-white font-semibold">
            + Add Volume
          </button>
        </form>
      )}
    </div>
  );
};

// ==========================================
// N. CLASSROOM & LAB MANAGEMENT
// ==========================================
export const ClassroomLabModule: React.FC<ModuleProps> = ({ user, onRequireAuth }) => {
  const [rooms, setRooms] = useState<
    Array<{
      id: number;
      room_code: string;
      name: string;
      room_type: string;
      building: string;
      floor: string;
      capacity: number;
      systems_count: number;
      current_schedule: string;
      availability_status: string;
    }>
  >([]);
  const [issues, setIssues] = useState<
    Array<{ id: number; room_code: string; equipment_tag: string; issue_description: string; reported_by: string; status: string }>
  >([]);

  const [roomId, setRoomId] = useState<number>(1);
  const [equipTag, setEquipTag] = useState('');
  const [issueDesc, setIssueDesc] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<{ rooms: typeof rooms; issues: typeof issues }>('/api/labs')
      .then((d) => {
        setRooms(d.rooms || []);
        setIssues(d.issues || []);
        if (d.rooms?.[0]) setRoomId(d.rooms[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const reportIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    await apiFetch('/api/labs/issues', {
      method: 'POST',
      body: JSON.stringify({ room_id: roomId, equipment_tag: equipTag, issue_description: issueDesc }),
    });
    setEquipTag('');
    setIssueDesc('');
    setMsg('Lab equipment maintenance ticket logged.');
    load();
  };

  const resolveIssue = async (id: number) => {
    await apiFetch(`/api/labs/issues/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Resolved' }),
    });
    load();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module N · Infrastructure &amp; Labs</div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
          Classroom &amp; Lab Management
        </h1>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          {rooms.map((r) => (
            <div
              key={r.id}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-slate-500">
                  <span className="font-mono font-bold text-blue-600 dark:text-cyan-400">{r.room_code}</span> ·{' '}
                  <span>{r.room_type}</span> · <span>{r.building} ({r.floor})</span>
                </div>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{r.availability_status}</span>
              </div>
              <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">{r.name}</h3>
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Capacity: <span className="tabular-nums font-semibold">{r.capacity} seats</span> · Workstations:{' '}
                <span className="tabular-nums font-semibold">{r.systems_count}</span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 pt-1">Schedule: {r.current_schedule}</div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">
                Report Equipment Issue
              </h2>
              <Monitor className="w-4 h-4 text-cyan-500" />
            </div>
            <form onSubmit={reportIssue} className="space-y-3 text-xs">
              <select
                value={roomId}
                onChange={(e) => setRoomId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.room_code} · {r.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Workstation / Projector Tag (e.g. PC-14)"
                value={equipTag}
                onChange={(e) => setEquipTag(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              />
              <textarea
                rows={3}
                required
                placeholder="Describe hardware or software issue..."
                value={issueDesc}
                onChange={(e) => setIssueDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
              >
                Log Lab Maintenance Request
              </button>
            </form>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white mb-2">
              Equipment Maintenance Tickets
            </h3>
            {issues.length === 0 ? (
              <p className="text-xs text-slate-500">All laboratory workstations operating normally.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {issues.map((i) => (
                  <div key={i.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {i.room_code} · {i.equipment_tag}
                      </div>
                      <div className="text-slate-500">{i.issue_description} ({i.status})</div>
                    </div>
                    {(user?.role === 'admin' || user?.role === 'faculty') && i.status !== 'Resolved' && (
                      <button
                        onClick={() => resolveIssue(i.id)}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold shrink-0"
                      >
                        Resolve
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// O. EXAMINATION & RESULTS + R. ACADEMIC CALENDAR
// ==========================================
export const ExaminationResultsModule: React.FC<ModuleProps> = ({ user }) => {
  const [exams, setExams] = useState<
    Array<{
      id: number;
      title: string;
      exam_type: string;
      department_code: string;
      semester: number;
      subject_name: string;
      exam_date: string;
      time_slot: string;
      hall_allocation: string;
      details: string;
    }>
  >([]);
  const [title, setTitle] = useState('');
  const [examType, setExamType] = useState('Timetable');
  const [subject, setSubject] = useState('');
  const [examDate, setExamDate] = useState('');
  const [hall, setHall] = useState('Exam Hall A-202');
  const [details, setDetails] = useState('');

  const load = useCallback(() => {
    apiFetch<{ exams: typeof exams }>('/api/exams')
      .then((d) => setExams(d.exams || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const canPublish = user?.role === 'faculty' || user?.role === 'admin';

  const publishExam = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/exams', {
      method: 'POST',
      body: JSON.stringify({
        title,
        exam_type: examType,
        department_code: user?.department_code || 'CSE',
        semester: 6,
        subject_name: subject,
        exam_date: examDate,
        hall_allocation: hall,
        details,
      }),
    });
    setTitle('');
    setSubject('');
    setDetails('');
    load();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module O · Controller of Examinations</div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
          Examinations, Hall Tickets &amp; Result Notices
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={canPublish ? 'lg:col-span-8 space-y-4' : 'lg:col-span-12 space-y-4'}>
          {exams.map((ex) => (
            <div
              key={ex.id}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div>
                  <span className="font-semibold text-blue-600 dark:text-cyan-400">{ex.exam_type}</span> · Dept:{' '}
                  {ex.department_code} · Sem {ex.semester}
                </div>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {ex.exam_date} · {ex.time_slot}
                </span>
              </div>
              <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">{ex.subject_name}</h3>
              <div className="text-xs text-slate-600 dark:text-slate-300">
                {ex.title} · Venue: <strong>{ex.hall_allocation}</strong>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{ex.details}</p>
            </div>
          ))}
        </div>

        {canPublish && (
          <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 h-fit">
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white mb-3">
              Publish Exam / Result Update
            </h2>
            <form onSubmit={publishExam} className="space-y-3 text-xs">
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              >
                <option value="Timetable">Exam Timetable</option>
                <option value="HallTicket">Hall Ticket Notice</option>
                <option value="ResultNotice">Result Announcement</option>
              </select>
              <input
                type="text"
                required
                placeholder="Exam Heading"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              />
              <input
                type="text"
                required
                placeholder="Subject Code & Name"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  required
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
                />
                <input
                  type="text"
                  required
                  placeholder="Hall Allocation"
                  value={hall}
                  onChange={(e) => setHall(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
                />
              </div>
              <textarea
                rows={3}
                placeholder="Instructions or result summary..."
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">
                Publish Examination Update
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

export const AcademicCalendarModule: React.FC<ModuleProps> = ({ user }) => {
  const [entries, setEntries] = useState<
    Array<{
      id: number;
      title: string;
      event_type: string;
      start_date: string;
      end_date: string;
      department_code: string;
      description: string;
    }>
  >([]);
  const [filter, setFilter] = useState('All');
  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState('Academic');
  const [startDate, setStartDate] = useState('');
  const [desc, setDesc] = useState('');

  const load = useCallback(() => {
    apiFetch<{ entries: typeof entries }>('/api/calendar')
      .then((d) => setEntries(d.entries || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/calendar', {
      method: 'POST',
      body: JSON.stringify({ title, event_type: eventType, start_date: startDate, end_date: startDate, description: desc }),
    });
    setTitle('');
    setStartDate('');
    setDesc('');
    load();
  };

  const canEdit = user?.role === 'faculty' || user?.role === 'admin';
  const filtered = entries.filter((e) => filter === 'All' || e.event_type === filter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module R · Semester Schedule</div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
            Academic Calendar 2026–2027
          </h1>
        </div>

        <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-300/60 dark:border-slate-800">
          {['All', 'Academic', 'Examination', 'Assignment', 'Event', 'Holiday'].map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                filter === t ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={canEdit ? 'lg:col-span-8 space-y-3' : 'lg:col-span-12 space-y-3'}>
          {filtered.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Calendar className="w-3.5 h-3.5 text-cyan-500" />
                  <span className="font-semibold text-blue-600 dark:text-cyan-400">{item.event_type}</span>
                  <span aria-hidden="true">·</span>
                  <span>Dept: {item.department_code}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">{item.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{item.description}</p>
              </div>
              <div className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                {item.start_date}
                {item.end_date !== item.start_date ? ` → ${item.end_date}` : ''}
              </div>
            </div>
          ))}
        </div>

        {canEdit && (
          <form
            onSubmit={addEntry}
            className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 h-fit text-xs"
          >
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">Add Calendar Milestone</h2>
            <input
              type="text"
              required
              placeholder="Milestone Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              >
                <option value="Academic">Academic</option>
                <option value="Examination">Examination</option>
                <option value="Holiday">Holiday</option>
                <option value="Event">Event</option>
                <option value="Assignment">Assignment</option>
              </select>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              />
            </div>
            <textarea
              rows={3}
              placeholder="Description..."
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Save Calendar Date</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
