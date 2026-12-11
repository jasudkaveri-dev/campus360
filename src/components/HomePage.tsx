import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Building2,
  Calendar,
  ChevronDown,
  Compass,
  GraduationCap,
  PhoneCall,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  ALL_FACILITIES,
  COLLEGE_BUILDING_URL,
  COLLEGE_LOGO_URL,
  COLLEGE_NAME,
  PLATFORM_NAME,
  PLATFORM_TAGLINE,
  type CampusUser,
  type FacilityDescriptor,
  type ModuleId,
  type UserRole,
} from '../types';
import { apiFetch } from '../api';
import { Campus3DExplorer } from './three/Campus3DExplorer';

interface OverviewResponse {
  departments: Array<{
    id: number;
    code: string;
    name: string;
    hod_name: string;
    building_location: string;
    intake: number;
  }>;
  notices: Array<{
    id: number;
    title: string;
    category: string;
    department_code: string;
    content: string;
    priority: string;
    deadline_date: string | null;
    posted_by: string;
    created_at: string;
  }>;
  events: Array<{
    id: number;
    title: string;
    category: string;
    description: string;
    event_date: string;
    event_time: string;
    venue: string;
    capacity: number;
    registered_count: number;
  }>;
  calendar: Array<{
    id: number;
    title: string;
    event_type: string;
    start_date: string;
    description: string;
  }>;
  stats: {
    departments: number;
    activeNotices: number;
    upcomingEvents: number;
    libraryTitles: number;
    busRoutes: number;
    smartLabs: number;
  };
}

interface HomePageProps {
  user: CampusUser | null;
  onNavigate: (module: ModuleId) => void;
  onOpenAuth: (role: UserRole, registerMode?: boolean) => void;
  onOpenSearch: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'How do students check subject-wise attendance and request a correction?',
    a: 'Sign in to the Student Portal (or create a student account), open Smart Attendance to inspect each course percentage, and submit a dated correction request directly to your course faculty.',
  },
  {
    q: 'Can campus washroom or cleanliness issues be reported anonymously?',
    a: 'Yes. Both Smart Washroom Management and Feedback modules provide an Anonymous Reporting toggle while still issuing a live tracking code so you can monitor staff resolution.',
  },
  {
    q: 'How does CAMPUS360 AI answer questions in English and Hindi?',
    a: 'CAMPUS360 AI connects through secure backend endpoints to live campus notices, canteen items, bus routes, scholarships, labs, and—when signed in—your personal academic records, answering naturally in English or Hindi.',
  },
  {
    q: 'Are water quality logs and bus schedules verified?',
    a: 'Water Hygiene Monitoring displays only verified physical inspection entries logged by campus estate officers (never simulated IoT telemetry), and Smart Bus Management lists verified Nagpur city route schedules and pass seats.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({ user, onNavigate, onOpenAuth, onOpenSearch }) => {
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [facilityFilter, setFacilityFilter] = useState<'All' | FacilityDescriptor['category']>('All');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    apiFetch<OverviewResponse>('/api/overview')
      .then(setOverview)
      .catch(() => {});
  }, []);

  const filteredFacilities =
    facilityFilter === 'All'
      ? ALL_FACILITIES
      : ALL_FACILITIES.filter((item) => item.category === facilityFilter);

  return (
    <div className="w-full">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800/80 bg-gradient-to-b from-slate-100 via-white to-slate-50 dark:from-[#071024] dark:via-[#060B19] dark:to-[#091226]">
        {/* Subtle Ambient Radial Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-36 left-1/3 w-[620px] h-[420px] rounded-full bg-cyan-500/10 blur-3xl"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:pt-12 lg:pb-16">
          {/* Quick Utility Toolbar below Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-6 mb-6 border-b border-slate-200/80 dark:border-slate-800/80">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-white p-1 border border-slate-200 dark:border-slate-700 shrink-0 flex items-center justify-center">
                <img
                  src={COLLEGE_LOGO_URL}
                  alt="Official Suryodaya College of Engineering & Technology Logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {COLLEGE_NAME}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Nagpur · Smart Digital Campus Ecosystem · {PLATFORM_NAME}
                </div>
              </div>
            </div>

            <button
              onClick={onOpenSearch}
              className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 hover:border-cyan-500 transition-colors"
            >
              <Search className="w-3.5 h-3.5 text-cyan-500" />
              <span>Search notices, books, bus routes, labs...</span>
              <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-slate-100 dark:bg-slate-800 rounded">
                Ctrl K
              </kbd>
            </button>
          </div>

          {/* 2-Column Hero Split (items-stretch for balanced height) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left Column: Headline, Tagline, Primary CTA & Role Portals */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="lg:col-span-6 flex flex-col justify-between"
            >
              <div>
                <div className="text-xs font-medium text-blue-600 dark:text-cyan-400 mb-3">
                  {COLLEGE_NAME} · Official Smart Platform
                </div>
                <h1
                  className="font-display font-bold tracking-tight text-slate-950 dark:text-white"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', lineHeight: 1.1, textWrap: 'balance' }}
                >
                  {PLATFORM_NAME}: {PLATFORM_TAGLINE}
                </h1>
                <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  Experience Suryodaya College of Engineering &amp; Technology through a unified 3D digital campus connecting academics, attendance, assignments, smart canteen, transport, scholarships, verified hygiene monitoring, and bilingual AI assistance.
                </p>

                {/* Primary Actions */}
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => onNavigate('campus3d')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shadow-sm transition-colors whitespace-nowrap"
                  >
                    <Compass className="w-4 h-4" />
                    <span>Explore 3D Campus</span>
                  </button>

                  {user ? (
                    <button
                      onClick={() => onNavigate('dashboard')}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      <span>Open {user.role.charAt(0).toUpperCase() + user.role.slice(1)} Dashboard</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      onClick={() => onOpenAuth('student', true)}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-cyan-500 text-slate-900 dark:text-slate-100 text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      <span>Student Registration</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Dedicated Role Access Strip (Student Login, Faculty Login, Admin Login) */}
              <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
                  Role-Based Campus Portals
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    onClick={() => (user?.role === 'student' ? onNavigate('dashboard') : onOpenAuth('student'))}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-cyan-500 text-left transition-colors"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">Student Login</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Attendance &amp; ID</div>
                    </div>
                    <GraduationCap className="w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0" />
                  </button>

                  <button
                    onClick={() => (user?.role === 'faculty' ? onNavigate('dashboard') : onOpenAuth('faculty'))}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-cyan-500 text-left transition-colors"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">Faculty Login</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Courses &amp; Grading</div>
                    </div>
                    <UserCheck className="w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0" />
                  </button>

                  <button
                    onClick={() => (user?.role === 'admin' ? onNavigate('dashboard') : onOpenAuth('admin'))}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-cyan-500 text-left transition-colors"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">Admin Login</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Central Control</div>
                    </div>
                    <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0" />
                  </button>
                </div>
              </div>
            </motion.div>

            {/* Right Column: Actual Uploaded Suryodaya College Building Photograph */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4 }}
              className="lg:col-span-6 flex"
            >
              <div className="relative w-full min-h-[340px] lg:h-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl group bg-slate-900">
                {!heroImgFailed ? (
                  <img
                    src={COLLEGE_BUILDING_URL}
                    alt="Suryodaya College of Engineering & Technology Main Campus Building"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-slate-200">
                    <Building2 className="w-12 h-12 text-cyan-400 mb-2" />
                    <span className="font-semibold">{COLLEGE_NAME}</span>
                  </div>
                )}

                {/* Measured Contrast Scrim for Text Legibility */}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />

                <div className="absolute bottom-0 inset-x-0 p-6 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <div className="text-xs text-cyan-300 font-medium">
                      Official Campus · Nagpur, Maharashtra
                    </div>
                    <h2 className="text-lg sm:text-xl font-display font-semibold mt-0.5">
                      {COLLEGE_NAME}
                    </h2>
                    <p className="text-xs text-slate-200 mt-1 max-w-md">
                      Integrated engineering departments, modern computing labs, digital library, and smart student services in one connected platform.
                    </p>
                  </div>
                  <button
                    onClick={() => onNavigate('map')}
                    className="px-3.5 py-2 rounded-lg bg-white/95 hover:bg-white text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    Campus Directory
                  </button>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Full-Width 4-Column Verified Campus Metrics Strip (tabular-nums) */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Engineering Departments</div>
              <div className="text-2xl font-display font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {overview?.stats.departments ?? 6}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">CSE · AI-DS · ETC · ME · CE · EE</div>
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Connected Smart Modules</div>
              <div className="text-2xl font-display font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                21
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Live SQLite + RBAC Workflows</div>
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Library &amp; Lab Infrastructure</div>
              <div className="text-2xl font-display font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {overview?.stats.libraryTitles ?? 64} Copies · {overview?.stats.smartLabs ?? 5} Labs
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Real-time issue &amp; schedule status</div>
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">City Shuttle Corridors</div>
              <div className="text-2xl font-display font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {overview?.stats.busRoutes ?? 4} Active Routes
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Nagpur city stops to SCET gate</div>
            </div>
          </div>
        </div>
      </section>

      {/* INTERACTIVE 3D SMART CAMPUS EXPLORER SECTION */}
      <section id="campus-3d-section" className="py-14 bg-white dark:bg-[#060B19] border-b border-slate-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <div className="text-xs font-medium text-blue-600 dark:text-cyan-400">
                3D Spatial Campus Architecture
              </div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-1">
                Interactive 3D Suryodaya Campus Environment
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
                Orbit across the SCET Academic Block, AI &amp; Computing Wing, Digital Library Rotunda, Smart Canteen Plaza, and Bus Terminal. Click any building or bottom dock preset to open its live module.
              </p>
            </div>
            <button
              onClick={() => onNavigate('campus3d')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors whitespace-nowrap self-start md:self-auto"
            >
              <span>Full-Screen 3D Explorer</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <Campus3DExplorer onNavigate={onNavigate} compactHero />
        </div>
      </section>

      {/* COMPLETE 21 SMART CAMPUS FACILITIES DIRECTORY */}
      <section id="facilities-section" className="py-14 bg-slate-50 dark:bg-[#081022] border-b border-slate-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
            <div>
              <div className="text-xs font-medium text-blue-600 dark:text-cyan-400">
                Unified Campus Operations
              </div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-1">
                21 Connected Smart Campus Facilities
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
                Every module below is wired to live database operations, role-based permissions, and instant status updates.
              </p>
            </div>

            {/* Interactive Filter Tabs (Functional Segmented Control) */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-300/60 dark:border-slate-800">
              {(['All', 'Academics', 'Campus Life', 'Hygiene & Safety', 'Support & Records'] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFacilityFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    facilityFilter === cat
                      ? 'bg-white dark:bg-blue-600 text-slate-950 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {cat === 'All' ? 'All Facilities (21)' : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredFacilities.map((fac) => (
              <button
                key={fac.id}
                onClick={() => onNavigate(fac.id)}
                className="group text-left rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-cyan-500 p-5 transition-all hover:-translate-y-0.5 flex flex-col justify-between"
              >
                <div>
                  {/* Clean Unboxed Metadata with Typographic Separators (Zero-Pill Rule) */}
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-blue-600 dark:text-cyan-400">Module {fac.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>{fac.category}</span>
                  </div>
                  <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white mt-1.5 group-hover:text-blue-600 dark:group-hover:text-cyan-400 transition-colors">
                    {fac.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                    {fac.summary}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs font-medium text-blue-600 dark:text-cyan-400">
                  <span>Open Facility Module</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* DIGITAL NOTICE WALL, UPCOMING EVENTS & ACADEMIC UPDATES */}
      <section id="notices-events-section" className="py-14 bg-white dark:bg-[#060B19] border-b border-slate-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Latest Notices */}
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between mb-5">
              <div>
                <div className="text-xs font-medium text-blue-600 dark:text-cyan-400">Official Circulars</div>
                <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
                  Latest Campus Notices
                </h2>
              </div>
              <button
                onClick={() => onNavigate('notices')}
                className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline whitespace-nowrap"
              >
                View All Notices →
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60">
              {(overview?.notices ?? []).slice(0, 4).map((n) => (
                <div key={n.id} className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{n.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>Dept: {n.department_code}</span>
                    <span aria-hidden="true">·</span>
                    <span>Priority: {n.priority}</span>
                    {n.deadline_date && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400">
                          Deadline {n.deadline_date}
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-1">
                    {n.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2 leading-relaxed">
                    {n.content}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Upcoming Events & Academic Calendar Highlights */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center justify-between mb-5">
                <div>
                  <div className="text-xs font-medium text-blue-600 dark:text-cyan-400">Campus Happenings</div>
                  <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
                    Upcoming Events
                  </h2>
                </div>
                <button
                  onClick={() => onNavigate('events')}
                  className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline whitespace-nowrap"
                >
                  Register →
                </button>
              </div>

              <div className="space-y-3">
                {(overview?.events ?? []).slice(0, 3).map((ev) => (
                  <div
                    key={ev.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80"
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <Calendar className="w-3.5 h-3.5 text-cyan-500" />
                      <span className="font-mono tabular-nums">{ev.event_date}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ev.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {ev.registered_count}/{ev.capacity} seats
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                      {ev.title}
                    </h3>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{ev.venue}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Emergency & Student Support Direct Card */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0D172E]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">
                    24x7 Student Support &amp; Safety
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                    Campus Security, Medical Room &amp; Grievance Helpdesk
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    Immediate emergency directory, confidential student welfare cell, and hygiene response team.
                  </p>
                </div>
                <PhoneCall className="w-5 h-5 text-cyan-500 shrink-0" />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  onClick={() => onNavigate('emergency')}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 text-xs font-semibold transition-colors"
                >
                  Emergency Contacts
                </button>
                <button
                  onClick={() => onNavigate('grievance')}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-medium transition-colors"
                >
                  Grievance Portal
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ABOUT SURYODAYA COLLEGE & DEPARTMENTS + SMART FAQ */}
      <section className="py-14 bg-slate-50 dark:bg-[#081022]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          {/* About College with Authentic Building Photograph */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 aspect-[4/3]">
                <img
                  src={COLLEGE_BUILDING_URL}
                  alt="Suryodaya College of Engineering & Technology Campus Architecture"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-7">
              <div className="text-xs font-medium text-blue-600 dark:text-cyan-400">
                About the Institution
              </div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-1">
                {COLLEGE_NAME}, Nagpur
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
                Suryodaya College of Engineering &amp; Technology (SCET), Nagpur is dedicated to industry-aligned technical education, applied engineering research, and holistic student development. Through <strong>{PLATFORM_NAME}</strong>, students, faculty members, and campus administrators collaborate across a transparent, paperless smart ecosystem.
              </p>

              {/* Academic Departments Grid */}
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(overview?.departments ?? []).map((dept) => (
                  <div
                    key={dept.id}
                    className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-blue-600 dark:text-cyan-400">{dept.code}</span>
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">Intake: {dept.intake}</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{dept.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {dept.hod_name} · {dept.building_location}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Smart FAQ */}
          <div className="max-w-3xl mx-auto">
            <div className="text-center mb-6">
              <div className="text-xs font-medium text-blue-600 dark:text-cyan-400">Platform Guide</div>
              <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-white mt-1">
                Frequently Asked Questions
              </h2>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              {FAQ_ITEMS.map((item, idx) => {
                const expanded = openFaq === idx;
                return (
                  <div key={item.q} className="p-4">
                    <button
                      onClick={() => setOpenFaq(expanded ? null : idx)}
                      className="w-full flex items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900 dark:text-white"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          expanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {expanded && (
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
