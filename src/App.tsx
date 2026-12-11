import React, { useCallback, useEffect, useState } from 'react';
import {
  ALL_FACILITIES,
  COLLEGE_LOGO_URL,
  COLLEGE_NAME,
  PLATFORM_NAME,
  PLATFORM_TAGLINE,
  type CampusNotification,
  type CampusUser,
  type ModuleId,
  type UserRole,
} from './types';
import { apiFetch, getAuthToken, setAuthToken } from './api';
import { HomePage } from './components/HomePage';
import { AuthPortal } from './components/AuthPortal';
import { RoleDashboard } from './components/Dashboards';
import { Campus3DExplorer } from './components/three/Campus3DExplorer';
import { CampusAIChatbot } from './components/CampusAIChatbot';
import {
  AcademicCalendarModule,
  AssignmentManagementModule,
  ClassroomLabModule,
  DigitalLibraryModule,
  ExaminationResultsModule,
  SmartAttendanceModule,
  SmartNoticeBoardModule,
} from './components/modules/AcademicModules';
import {
  CampusMapDirectoryModule,
  ClubsPlacementsModule,
  EventsActivitiesModule,
  ScholarshipPortalModule,
  SmartBusModule,
  SmartCanteenModule,
  StudentCommunityModule,
} from './components/modules/CampusLifeModules';
import {
  DigitalDocumentsModule,
  EmergencySupportModule,
  FeedbackSuggestionsModule,
  LostAndFoundModule,
  TrackedComplaintModule,
  WaterHygieneModule,
} from './components/modules/HygieneSupportModules';
import {
  Bell,
  Grid,
  Home,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  User,
  X,
} from 'lucide-react';

export function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('home');
  const [user, setUser] = useState<CampusUser | null>(null);
  const [authRolePref, setAuthRolePref] = useState<UserRole>('student');
  const [authRegisterPref, setAuthRegisterPref] = useState<boolean>(false);

  const [darkMode, setDarkMode] = useState<boolean>(true);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [facilitiesDrawerOpen, setFacilitiesDrawerOpen] = useState<boolean>(false);

  // Global Search Modal
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<
    Array<{ id: number; title: string; subtitle: string; module: ModuleId; type: string }>
  >([]);

  // Live Real-time Notifications
  const [notifOpen, setNotifOpen] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<CampusNotification[]>([]);
  const [liveToast, setLiveToast] = useState<CampusNotification | null>(null);

  // Sync Dark / Light Theme on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  // Keyboard shortcut Ctrl/Cmd + K for Smart Global Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setFacilitiesDrawerOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Load Initial Notifications + Subscribe to Server-Sent Events Stream
  const loadNotifications = useCallback(() => {
    apiFetch<{ notifications: CampusNotification[] }>('/api/notifications')
      .then((d) => setNotifications(d.notifications || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadNotifications();
    const token = getAuthToken();
    const streamUrl = token
      ? `/api/notifications/stream?token=${encodeURIComponent(token)}`
      : '/api/notifications/stream';
    const es = new EventSource(streamUrl);

    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as CampusNotification & { type?: string };
        if (data.type === 'connected') return;
        if (data.id && data.title) {
          setNotifications((prev) => [data, ...prev.filter((n) => n.id !== data.id)]);
          setLiveToast(data);
          window.setTimeout(() => {
            setLiveToast((cur) => (cur?.id === data.id ? null : cur));
          }, 5000);
        }
      } catch {
        // ignore parse errors
      }
    };

    return () => {
      es.close();
    };
  }, [user, loadNotifications]);

  // Live Global Search Query
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const timer = window.setTimeout(() => {
      apiFetch<{ results: typeof searchResults }>(`/api/search?q=${encodeURIComponent(q)}`)
        .then((d) => setSearchResults(d.results || []))
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const navigateTo = (mod: ModuleId) => {
    setActiveModule(mod);
    setMobileNavOpen(false);
    setFacilitiesDrawerOpen(false);
    setNotifOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAuthForRole = (role: UserRole = 'student', registerMode = false) => {
    setAuthRolePref(role);
    setAuthRegisterPref(registerMode);
    setActiveModule('auth');
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    setActiveModule('home');
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markNotifRead = async (n: CampusNotification) => {
    if (!n.is_read) {
      apiFetch(`/api/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});
      setNotifications((prev) => prev.map((item) => (item.id === n.id ? { ...item, is_read: 1 } : item)));
    }
    navigateTo(n.target_module || 'notices');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#060B19] dark:text-slate-100 transition-colors">
      {/* STRICT 3-ZONE TOP NAVIGATION BAR CONTRACT */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#070E1F]/95 border-b border-slate-200 dark:border-slate-800/90 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark with Official Suryodaya Logo */}
        <button
          onClick={() => navigateTo('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
        >
          <img
            src={COLLEGE_LOGO_URL}
            alt="Suryodaya College Logo"
            referrerPolicy="no-referrer"
            className="w-8 h-8 object-contain rounded bg-white p-0.5"
          />
          <span className="font-display font-bold text-lg tracking-tight text-slate-950 dark:text-white">
            {PLATFORM_NAME}
          </span>
        </button>

        {/* Zone 2: 5 Concise Single-Line Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          <button
            onClick={() => navigateTo('home')}
            className={`hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
              activeModule === 'home' ? 'text-blue-600 dark:text-cyan-400 underline underline-offset-8' : ''
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => navigateTo('campus3d')}
            className={`hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
              activeModule === 'campus3d' ? 'text-blue-600 dark:text-cyan-400 underline underline-offset-8' : ''
            }`}
          >
            3D Campus
          </button>
          <button
            onClick={() => navigateTo('notices')}
            className={`hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
              activeModule === 'notices' ? 'text-blue-600 dark:text-cyan-400 underline underline-offset-8' : ''
            }`}
          >
            Notices
          </button>
          <button
            onClick={() => navigateTo('events')}
            className={`hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
              activeModule === 'events' ? 'text-blue-600 dark:text-cyan-400 underline underline-offset-8' : ''
            }`}
          >
            Events
          </button>
          <button
            onClick={() => navigateTo('community')}
            className={`hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
              activeModule === 'community' ? 'text-blue-600 dark:text-cyan-400 underline underline-offset-8' : ''
            }`}
          >
            Community
          </button>
        </nav>

        {/* Zone 3: Primary Action (with mobile drawer trigger on small screens) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => (user ? navigateTo('dashboard') : openAuthForRole('student'))}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            {user ? `${user.role.charAt(0).toUpperCase() + user.role.slice(1)} Dashboard` : 'Portal Sign In'}
          </button>

          <button
            onClick={() => setMobileNavOpen((o) => !o)}
            aria-label="Toggle Menu"
            className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* WORKSPACE UTILITY BAR (Below Header — Houses All 21 Modules Drawer, Search, Notifications, Theme Switch, Account) */}
      <div className="bg-slate-100/90 dark:bg-[#091328] border-b border-slate-200 dark:border-slate-800/80 px-4 sm:px-6 lg:px-8 py-2">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            {activeModule !== 'home' && (
              <button
                onClick={() => navigateTo('home')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-medium hover:border-blue-500 whitespace-nowrap"
              >
                <Home className="w-3.5 h-3.5 text-cyan-500" />
                <span>Home</span>
              </button>
            )}

            <button
              onClick={() => setFacilitiesDrawerOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 whitespace-nowrap"
            >
              <Grid className="w-3.5 h-3.5 text-cyan-500" />
              <span>All 21 Campus Facilities</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-500 whitespace-nowrap"
              title="Global Campus Search"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
            </button>

            <button
              onClick={() => setNotifOpen((v) => !v)}
              className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500 whitespace-nowrap"
              title="Live Campus Notifications"
            >
              <Bell className="w-3.5 h-3.5 text-cyan-500" />
              <span className="tabular-nums font-semibold">{unreadCount}</span>
            </button>

            <button
              onClick={() => setDarkMode((d) => !d)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500 whitespace-nowrap"
              title="Toggle Dark / Light Theme"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-700" />}
              <span className="hidden sm:inline">{darkMode ? 'Light' : 'Dark'}</span>
            </button>

            {user && (
              <div className="flex items-center gap-1.5 pl-1">
                <button
                  onClick={() => navigateTo('dashboard')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600/10 text-blue-700 dark:text-cyan-300 font-semibold whitespace-nowrap"
                >
                  <User className="w-3.5 h-3.5" />
                  <span className="max-w-[110px] truncate">{user.full_name.split(' ')[0]}</span>
                </button>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MOBILE NAVIGATION DRAWER */}
      {mobileNavOpen && (
        <div className="md:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-3 space-y-2 text-sm">
          {(
            [
              ['home', 'Overview'],
              ['campus3d', 'Interactive 3D Campus'],
              ['notices', 'Smart Notice Board'],
              ['events', 'Events & Activities'],
              ['canteen', 'Smart Canteen'],
              ['bus', 'Smart Bus Management'],
              ['community', 'Student Community'],
            ] as Array<[ModuleId, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => navigateTo(id)}
              className="block w-full text-left py-2 px-3 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* ALL 21 FACILITIES QUICK JUMP DRAWER */}
      {facilitiesDrawerOpen && (
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-xl">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">
                Direct Module Launcher · All 21 Smart Campus Facilities
              </div>
              <button
                onClick={() => setFacilitiesDrawerOpen(false)}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                Close ✕
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2">
              {ALL_FACILITIES.map((fac) => (
                <button
                  key={fac.id}
                  onClick={() => navigateTo(fac.id)}
                  className={`p-2.5 rounded-xl border text-left text-xs transition-colors ${
                    activeModule === fac.id
                      ? 'bg-blue-600 text-white border-blue-500 font-semibold'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-blue-500'
                  }`}
                >
                  <div className="font-mono text-[10px] opacity-75">Module {fac.code}</div>
                  <div className="truncate font-medium mt-0.5">{fac.title}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* LIVE NOTIFICATIONS DROPDOWN */}
      {notifOpen && (
        <div className="fixed top-28 right-4 z-40 w-[92vw] max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-white">Live Campus Notifications</span>
            <button onClick={() => setNotifOpen(false)} className="text-xs text-slate-500">
              Close
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {notifications.length === 0 ? (
              <div className="p-5 text-center text-xs text-slate-500">No notifications yet.</div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  onClick={() => markNotifRead(n)}
                  className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors ${
                    !n.is_read ? 'bg-blue-50/50 dark:bg-cyan-950/20' : ''
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-semibold text-blue-600 dark:text-cyan-400">{n.category}</span>
                    <span>{n.is_read ? 'Read' : 'New'}</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">{n.title}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</div>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* LIVE REAL-TIME SSE TOAST */}
      {liveToast && (
        <div className="fixed top-20 right-4 z-50 max-w-sm rounded-xl bg-slate-900 text-white border border-cyan-500/50 shadow-2xl px-4 py-3 text-xs flex items-start justify-between gap-3">
          <div
            onClick={() => {
              navigateTo(liveToast.target_module || 'notices');
              setLiveToast(null);
            }}
            className="cursor-pointer"
          >
            <div className="font-semibold text-cyan-400">{liveToast.title}</div>
            <div className="text-slate-200 mt-0.5">{liveToast.message}</div>
          </div>
          <button onClick={() => setLiveToast(null)} className="text-slate-400 hover:text-white">
            ✕
          </button>
        </div>
      )}

      {/* SMART GLOBAL SEARCH MODAL */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-start justify-center pt-20 px-4">
          <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
              <Search className="w-4 h-4 text-cyan-500 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search SCET notices, events, library books, canteen dishes, labs, bus stops..."
                className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none"
              />
              <button
                onClick={() => setSearchOpen(false)}
                className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs"
              >
                Esc
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {!searchQuery.trim() ? (
                <div className="p-4 text-xs text-slate-500">
                  Try searching: <strong>Hackathon</strong>, <strong>Kleppmann</strong>, <strong>Poha</strong>,{' '}
                  <strong>Sitabuldi</strong>, or <strong>C-201</strong>.
                </div>
              ) : searchResults.length === 0 ? (
                <div className="p-5 text-center text-xs text-slate-500">No campus records found for "{searchQuery}".</div>
              ) : (
                searchResults.map((res, idx) => (
                  <button
                    key={`${res.module}-${res.id}-${idx}`}
                    onClick={() => {
                      setSearchOpen(false);
                      navigateTo(res.module);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{res.title}</div>
                      <div className="text-slate-500">{res.subtitle}</div>
                    </div>
                    <span className="font-mono text-[11px] text-blue-600 dark:text-cyan-400 shrink-0">{res.type} →</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MAIN VIEWPORT CONTENT */}
      <main className="flex-1">
        {activeModule === 'home' && (
          <HomePage
            user={user}
            onNavigate={navigateTo}
            onOpenAuth={openAuthForRole}
            onOpenSearch={() => setSearchOpen(true)}
          />
        )}

        {activeModule === 'auth' && (
          <AuthPortal
            initialRole={authRolePref}
            initialRegister={authRegisterPref}
            onSuccess={(loggedInUser) => {
              setUser(loggedInUser);
              setActiveModule('dashboard');
            }}
            onCancel={() => navigateTo('home')}
          />
        )}

        {activeModule === 'dashboard' &&
          (user ? (
            <RoleDashboard user={user} onNavigate={navigateTo} />
          ) : (
            <AuthPortal
              initialRole="student"
              onSuccess={(loggedInUser) => {
                setUser(loggedInUser);
                setActiveModule('dashboard');
              }}
              onCancel={() => navigateTo('home')}
            />
          ))}

        {activeModule === 'campus3d' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-4">
            <div>
              <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">
                Interactive 3D Spatial Campus Explorer
              </div>
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
                {COLLEGE_NAME} · 3D Digital Campus
              </h1>
            </div>
            <Campus3DExplorer onNavigate={navigateTo} />
          </div>
        )}

        {activeModule === 'notices' && (
          <SmartNoticeBoardModule user={user} onRequireAuth={() => openAuthForRole('student')} />
        )}
        {activeModule === 'events' && (
          <EventsActivitiesModule
            user={user}
            onRequireAuth={() => openAuthForRole('student')}
            onNavigate={navigateTo}
          />
        )}
        {activeModule === 'canteen' && (
          <SmartCanteenModule user={user} onRequireAuth={() => openAuthForRole('student')} onNavigate={navigateTo} />
        )}
        {activeModule === 'scholarships' && (
          <ScholarshipPortalModule
            user={user}
            onRequireAuth={() => openAuthForRole('student')}
            onNavigate={navigateTo}
          />
        )}
        {activeModule === 'cleanliness' && (
          <TrackedComplaintModule
            mode="cleanliness"
            user={user}
            onRequireAuth={() => openAuthForRole('student')}
          />
        )}
        {activeModule === 'washroom' && (
          <TrackedComplaintModule
            mode="washroom"
            user={user}
            onRequireAuth={() => openAuthForRole('student')}
          />
        )}
        {activeModule === 'water' && (
          <WaterHygieneModule user={user} onRequireAuth={() => openAuthForRole('student')} />
        )}
        {activeModule === 'attendance' && (
          <SmartAttendanceModule user={user} onRequireAuth={() => openAuthForRole('student')} />
        )}
        {activeModule === 'assignments' && (
          <AssignmentManagementModule user={user} onRequireAuth={() => openAuthForRole('student')} />
        )}
        {activeModule === 'bus' && (
          <SmartBusModule user={user} onRequireAuth={() => openAuthForRole('student')} onNavigate={navigateTo} />
        )}
        {activeModule === 'lostfound' && (
          <LostAndFoundModule user={user} onRequireAuth={() => openAuthForRole('student')} />
        )}
        {activeModule === 'grievance' && (
          <TrackedComplaintModule
            mode="grievance"
            user={user}
            onRequireAuth={() => openAuthForRole('student')}
          />
        )}
        {activeModule === 'library' && (
          <DigitalLibraryModule user={user} onRequireAuth={() => openAuthForRole('student')} />
        )}
        {activeModule === 'labs' && (
          <ClassroomLabModule user={user} onRequireAuth={() => openAuthForRole('student')} />
        )}
        {activeModule === 'exams' && (
          <ExaminationResultsModule user={user} onRequireAuth={() => openAuthForRole('student')} />
        )}
        {activeModule === 'clubs' && (
          <ClubsPlacementsModule
            user={user}
            onRequireAuth={() => openAuthForRole('student')}
            onNavigate={navigateTo}
          />
        )}
        {activeModule === 'emergency' && (
          <EmergencySupportModule user={user} onRequireAuth={() => openAuthForRole('student')} />
        )}
        {activeModule === 'calendar' && (
          <AcademicCalendarModule user={user} onRequireAuth={() => openAuthForRole('student')} />
        )}
        {activeModule === 'documents' && (
          <DigitalDocumentsModule user={user} onRequireAuth={() => openAuthForRole('student')} />
        )}
        {activeModule === 'feedback' && (
          <FeedbackSuggestionsModule user={user} onRequireAuth={() => openAuthForRole('student')} />
        )}
        {activeModule === 'map' && (
          <CampusMapDirectoryModule
            user={user}
            onRequireAuth={() => openAuthForRole('student')}
            onNavigate={navigateTo}
          />
        )}
        {activeModule === 'community' && (
          <StudentCommunityModule
            user={user}
            onRequireAuth={() => openAuthForRole('student')}
            onNavigate={navigateTo}
          />
        )}
      </main>

      {/* OFFICIAL COLLEGE FOOTER (Clean institutional links & Suryodaya College identity, zero fake telemetry) */}
      <footer className="bg-white dark:bg-[#050A17] border-t border-slate-200 dark:border-slate-800/90 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-12 gap-8 text-xs">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white p-1 border border-slate-200 dark:border-slate-700 shrink-0 flex items-center justify-center">
                <img
                  src={COLLEGE_LOGO_URL}
                  alt="Official Suryodaya College Logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <div className="text-sm font-display font-bold text-slate-900 dark:text-white">{PLATFORM_NAME}</div>
                <div className="text-slate-500 dark:text-slate-400">{COLLEGE_NAME}</div>
              </div>
            </div>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed max-w-sm">
              {PLATFORM_TAGLINE} Connecting B.Tech students, faculty, and campus administration in Nagpur through one unified digital platform.
            </p>
          </div>

          <div className="md:col-span-3 space-y-2">
            <div className="font-semibold text-slate-900 dark:text-white">Academic Modules</div>
            <div className="flex flex-col items-start gap-1.5 text-slate-600 dark:text-slate-400">
              <button onClick={() => navigateTo('notices')} className="hover:underline">
                Smart Notice Board
              </button>
              <button onClick={() => navigateTo('attendance')} className="hover:underline">
                Smart Attendance
              </button>
              <button onClick={() => navigateTo('assignments')} className="hover:underline">
                Assignment Management
              </button>
              <button onClick={() => navigateTo('library')} className="hover:underline">
                Central Digital Library
              </button>
              <button onClick={() => navigateTo('exams')} className="hover:underline">
                Examination &amp; Results
              </button>
            </div>
          </div>

          <div className="md:col-span-4 space-y-2">
            <div className="font-semibold text-slate-900 dark:text-white">Campus Services &amp; Portals</div>
            <div className="grid grid-cols-2 gap-1.5 text-slate-600 dark:text-slate-400">
              <button onClick={() => navigateTo('campus3d')} className="text-left hover:underline">
                3D Campus Explorer
              </button>
              <button onClick={() => navigateTo('canteen')} className="text-left hover:underline">
                Smart Canteen
              </button>
              <button onClick={() => navigateTo('bus')} className="text-left hover:underline">
                Smart Bus Fleet
              </button>
              <button onClick={() => navigateTo('scholarships')} className="text-left hover:underline">
                Scholarships
              </button>
              <button onClick={() => navigateTo('water')} className="text-left hover:underline">
                Water Hygiene Logs
              </button>
              <button onClick={() => navigateTo('emergency')} className="text-left hover:underline">
                24x7 Emergency Support
              </button>
              <button onClick={() => openAuthForRole('faculty')} className="text-left hover:underline">
                Faculty Portal
              </button>
              <button onClick={() => openAuthForRole('admin')} className="text-left hover:underline">
                Admin Portal
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 dark:border-slate-800/80 px-4 sm:px-6 lg:px-8 py-4 text-center text-[11px] text-slate-500 dark:text-slate-400">
          © {new Date().getFullYear()} {COLLEGE_NAME}, Nagpur · {PLATFORM_NAME} Smart Campus Ecosystem.
        </div>
      </footer>

      {/* GLOBAL CAMPUS360 AI 3D ROBOT ASSISTANT */}
      <CampusAIChatbot user={user} onNavigate={navigateTo} />
    </div>
  );
}

export default App;
