import React, { useEffect, useState } from 'react';
import { GraduationCap, KeyRound, ShieldCheck, UserCheck, UserPlus, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  COLLEGE_LOGO_URL,
  COLLEGE_NAME,
  PLATFORM_NAME,
  type CampusUser,
  type UserRole,
} from '../types';
import { apiFetch, setAuthToken } from '../api';

interface BootstrapStatus {
  envAdminConfigured: boolean;
  adminClaimed: boolean;
  adminEmail: string;
  facultyClaimed: boolean;
  facultyEmail: string;
  sampleStudentClaimed: boolean;
  sampleStudentEmail: string;
}

interface AuthPortalProps {
  initialRole?: UserRole;
  initialRegister?: boolean;
  onSuccess: (user: CampusUser) => void;
  onCancel: () => void;
}

export const AuthPortal: React.FC<AuthPortalProps> = ({
  initialRole = 'student',
  initialRegister = false,
  onSuccess,
  onCancel,
}) => {
  const [roleTab, setRoleTab] = useState<UserRole>(initialRole);
  const [isRegister, setIsRegister] = useState<boolean>(initialRegister && initialRole === 'student');
  const [bootstrap, setBootstrap] = useState<BootstrapStatus | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [claimPassword, setClaimPassword] = useState('');

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [deptCode, setDeptCode] = useState('CSE');
  const [semester, setSemester] = useState(6);
  const [phone, setPhone] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const loadBootstrap = () => {
    apiFetch<BootstrapStatus>('/api/auth/bootstrap-status')
      .then((st) => {
        setBootstrap(st);
        if (!isRegister) {
          if (roleTab === 'admin') setEmail(st.adminEmail);
          else if (roleTab === 'faculty') setEmail(st.facultyEmail);
          else if (roleTab === 'student' && !email) setEmail(st.sampleStudentEmail);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadBootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleTab]);

  const handleRoleSwitch = (nextRole: UserRole) => {
    setRoleTab(nextRole);
    setError(null);
    setInfoMsg(null);
    if (nextRole !== 'student') {
      setIsRegister(false);
    }
    if (bootstrap) {
      if (nextRole === 'admin') setEmail(bootstrap.adminEmail);
      else if (nextRole === 'faculty') setEmail(bootstrap.facultyEmail);
      else setEmail(bootstrap.sampleStudentEmail);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: CampusUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, expectedRole: roleTab }),
      });
      setAuthToken(data.token);
      onSuccess(data.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleStudentRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: CampusUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName,
          email,
          password,
          department_code: deptCode,
          roll_or_emp_id: rollNo,
          semester,
          phone,
        }),
      });
      setAuthToken(data.token);
      onSuccess(data.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: CampusUser }>('/api/auth/claim-role', {
        method: 'POST',
        body: JSON.stringify({ role: roleTab, password: claimPassword }),
      });
      setAuthToken(data.token);
      setInfoMsg('Password hashed & account claimed.');
      onSuccess(data.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Claim failed.');
      loadBootstrap();
    } finally {
      setLoading(false);
    }
  };

  const needsFirstRunClaim =
    bootstrap &&
    !isRegister &&
    ((roleTab === 'admin' && !bootstrap.adminClaimed) ||
      (roleTab === 'faculty' && !bootstrap.facultyClaimed) ||
      (roleTab === 'student' && !bootstrap.sampleStudentClaimed && email.trim().toLowerCase() === bootstrap.sampleStudentEmail));

  return (
    <div className="max-w-lg mx-auto my-10 px-4">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-6 sm:p-8">
        {/* Official College Logo & Title */}
        <div className="flex items-center gap-3.5 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div className="w-14 h-14 rounded-xl bg-white p-1.5 border border-slate-200 dark:border-slate-700 shrink-0 flex items-center justify-center">
            <img
              src={COLLEGE_LOGO_URL}
              alt="Official Suryodaya College Logo"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">{PLATFORM_NAME} Secure Access</div>
            <h1 className="text-lg font-display font-bold text-slate-900 dark:text-white leading-snug">
              {COLLEGE_NAME}
            </h1>
          </div>
        </div>

        {/* Role Selector Tabs */}
        <div className="mt-5 grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleRoleSwitch('student')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              roleTab === 'student'
                ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Student</span>
          </button>

          <button
            type="button"
            onClick={() => handleRoleSwitch('faculty')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              roleTab === 'faculty'
                ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Faculty</span>
          </button>

          <button
            type="button"
            onClick={() => handleRoleSwitch('admin')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              roleTab === 'admin'
                ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin</span>
          </button>
        </div>

        {/* Student Sign-In vs New Registration Toggle */}
        {roleTab === 'student' && (
          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              {isRegister ? 'New B.Tech Student Enrollment' : 'Existing or Sample Student Portal'}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsRegister((r) => !r);
                setError(null);
                if (!isRegister) {
                  setEmail('');
                  setPassword('');
                } else if (bootstrap) {
                  setEmail(bootstrap.sampleStudentEmail);
                }
              }}
              className="font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
            >
              {isRegister ? 'Have an account? Sign In' : 'New Student? Register Account'}
            </button>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {infoMsg && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {/* Inline First-Run Role Setup / Claim Form (Zero hardcoded secrets, scrypt hashed on server) */}
        {needsFirstRunClaim && (
          <form
            onSubmit={handleClaimRole}
            className="mt-5 p-4 rounded-xl bg-blue-50/80 dark:bg-slate-950 border border-blue-200 dark:border-cyan-900/60 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-800 dark:text-cyan-300">
              <KeyRound className="w-4 h-4" />
              <span>First-Run {roleTab.toUpperCase()} Account Setup</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Initialize the institutional <strong>{roleTab}</strong> profile (
              <span className="font-mono">{email}</span>) by setting your secure password below. It will be hashed with server-side <code>scrypt</code> and locked to your password.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Choose {roleTab.charAt(0).toUpperCase() + roleTab.slice(1)} Password (min 6 characters)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={claimPassword}
                onChange={(e) => setClaimPassword(e.target.value)}
                placeholder="Create a secure password..."
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
            >
              {loading ? 'Securing Account...' : `Claim & Enter ${roleTab.toUpperCase()} Dashboard`}
            </button>
          </form>
        )}

        {/* Student Registration Form */}
        {isRegister && roleTab === 'student' ? (
          <form onSubmit={handleStudentRegister} className="mt-5 space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Priya Deshmukh"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Enrollment / Roll ID
                </label>
                <input
                  type="text"
                  required
                  value={rollNo}
                  onChange={(e) => setRollNo(e.target.value)}
                  placeholder="e.g. EN24CS142"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-sm font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Department</label>
                <select
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                >
                  <option value="CSE">CSE · Computer Science</option>
                  <option value="AIDS">AIDS · AI &amp; Data Science</option>
                  <option value="ETC">ETC · Electronics &amp; Telecomm</option>
                  <option value="ME">ME · Mechanical Engg</option>
                  <option value="CE">CE · Civil Engg</option>
                  <option value="EE">EE · Electrical Engg</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Semester</label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91-98XXXXXXXX"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">College Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="priya@scetngp.edu.in"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Password (min 6 characters)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create password..."
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              <span>{loading ? 'Creating Student Profile...' : 'Complete Student Registration'}</span>
            </button>
          </form>
        ) : (
          /* Standard Role Sign-In Form */
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {roleTab.charAt(0).toUpperCase() + roleTab.slice(1)} Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={`${roleTab}@scetngp.edu.in`}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              {loading
                ? 'Verifying Credentials...'
                : `Sign In to ${roleTab.charAt(0).toUpperCase() + roleTab.slice(1)} Portal`}
            </button>
          </form>
        )}

        <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Protected by scrypt hashing &amp; RBAC</span>
          <button
            type="button"
            onClick={onCancel}
            className="font-medium text-slate-700 dark:text-slate-300 hover:underline"
          >
            Back to Homepage
          </button>
        </div>
      </div>
    </div>
  );
};
