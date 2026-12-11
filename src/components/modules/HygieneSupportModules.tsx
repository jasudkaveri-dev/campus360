import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch, readFileAsDataUrl } from '../../api';
import type { CampusUser } from '../../types';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Droplets,
  FileCheck,
  Lock,
  MessageSquare,
  PhoneCall,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';

interface HygieneProps {
  user: CampusUser | null;
  onRequireAuth: () => void;
}

// Shared Ticket List + Reporting UI for E. Cleanliness, F. Washroom, L. Grievance
export const TrackedComplaintModule: React.FC<
  HygieneProps & {
    mode: 'cleanliness' | 'washroom' | 'grievance';
  }
> = ({ user, onRequireAuth, mode }) => {
  const META = {
    cleanliness: {
      code: 'Module E · Estate Housekeeping',
      title: 'Campus Cleanliness & Sanitation',
      subtitle: 'Report garbage accumulation, dirty classrooms, overflowing dustbins, or courtyard cleaning needs.',
      categories: ['Dirty Classroom', 'Overflowing Dustbins', 'Garbage Accumulation', 'Corridor / Courtyard Cleaning'],
    },
    washroom: {
      code: 'Module F · Washroom Hygiene',
      title: 'Smart Washroom Management',
      subtitle: 'Report bad odor, water shortage, broken fixtures, or soap/sanitation restocking with optional anonymity.',
      categories: ['Unclean Washroom', 'Bad Odor / Ventilation', 'Water Tap / Shortage', 'Broken Fixture / Door'],
    },
    grievance: {
      code: 'Module L · Confidential Redressal',
      title: 'Student Grievance Portal',
      subtitle: 'Confidentially submit academic, infrastructure, or student welfare grievances directly to Central Administration.',
      categories: ['Academic Grievance', 'Infrastructure Issue', 'Student Support Request', 'General Welfare Grievance'],
    },
  }[mode];

  const [tickets, setTickets] = useState<
    Array<{
      id: number;
      ticket_code: string;
      category: string;
      building: string;
      floor_or_area: string;
      description: string;
      image_data: string | null;
      reporter_name: string;
      assigned_staff: string;
      status: string;
      resolution_note: string;
      created_at: string;
    }>
  >([]);

  const [category, setCategory] = useState(META.categories[0]);
  const [building, setBuilding] = useState('Main Academic Block · Wing A');
  const [floor, setFloor] = useState('1st Floor');
  const [description, setDescription] = useState('');
  const [anonymous, setAnonymous] = useState(mode === 'washroom');
  const [imgData, setImgData] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<{ complaints: typeof tickets }>(`/api/complaints?module_type=${mode}`)
      .then((d) => setTickets(d.complaints || []))
      .catch(() => {});
  }, [mode]);

  useEffect(() => {
    setCategory(META.categories[0]);
    setAnonymous(mode === 'washroom');
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, load]);

  if (mode === 'grievance' && !user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <Lock className="w-8 h-8 text-cyan-500 mx-auto" />
          <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
            Confidential Student Grievance Portal
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Grievances are private between you and SCET Administration. Please sign in to submit or track your confidential grievance tickets.
          </p>
          <button
            onClick={onRequireAuth}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
          >
            Sign In to Grievance Portal
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ ticket_code: string }>('/api/complaints', {
        method: 'POST',
        body: JSON.stringify({
          module_type: mode,
          category,
          building,
          floor_or_area: floor,
          description,
          image_data: imgData || undefined,
          is_anonymous: anonymous,
          is_confidential: mode === 'grievance',
        }),
      });
      setDescription('');
      setImgData('');
      setFeedback(`Report logged! Tracking ID: ${res.ticket_code}`);
      load();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Submission failed.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">{META.code}</div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
          {META.title}
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{META.subtitle}</p>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3.5 h-fit text-xs"
        >
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">Submit New Report</h2>

          <div>
            <label className="block text-slate-600 dark:text-slate-300 mb-1">Issue Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
            >
              {META.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-slate-600 dark:text-slate-300 mb-1">Building</label>
              <select
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              >
                <option value="Main Academic Block · Wing A">Main Block · Wing A</option>
                <option value="Main Academic Block · Wing B">Main Block · Wing B</option>
                <option value="Library & Auditorium Wing">Library &amp; Auditorium</option>
                <option value="Smart Canteen Plaza">Smart Canteen Plaza</option>
                <option value="Workshop & Labs Complex">Workshop Complex</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-300 mb-1">Floor / Area</label>
              <select
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              >
                <option value="Ground Floor">Ground Floor</option>
                <option value="1st Floor">1st Floor</option>
                <option value="2nd Floor">2nd Floor</option>
                <option value="3rd Floor">3rd Floor</option>
                <option value="Outdoor Courtyard">Outdoor Courtyard</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-slate-600 dark:text-slate-300 mb-1">Exact Details</label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the exact room/bay and issue..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Optional Photo Evidence (PNG/JPG)</label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  setImgData(await readFileAsDataUrl(f));
                } catch (err: unknown) {
                  setFeedback(err instanceof Error ? err.message : 'Invalid photo');
                }
              }}
              className="w-full text-[11px]"
            />
          </div>

          {mode !== 'grievance' && (
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={anonymous}
                onChange={(e) => setAnonymous(e.target.checked)}
                className="rounded"
              />
              <span>Submit anonymously (hide my name from public tracker)</span>
            </label>
          )}

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
          >
            Generate Tracking Ticket
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3.5">
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">
            {mode === 'grievance' ? 'My Confidential Grievance Tickets' : 'Live Resolution Tracker'}
          </h2>
          {tickets.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
              No tickets currently logged in this queue.
            </div>
          ) : (
            tickets.map((t) => (
              <div
                key={t.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-slate-500">
                    <span className="font-mono font-bold text-blue-600 dark:text-cyan-400">{t.ticket_code}</span> ·{' '}
                    <span>{t.category}</span> · <span>{t.building} ({t.floor_or_area})</span>
                  </div>
                  <span
                    className={`font-semibold ${
                      t.status === 'Resolved'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-200">{t.description}</p>
                {t.image_data && (
                  <img
                    src={t.image_data}
                    alt="Uploaded evidence"
                    className="h-28 rounded-lg object-cover border border-slate-200 dark:border-slate-800"
                  />
                )}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 flex flex-wrap justify-between gap-2">
                  <span>Assigned: {t.assigned_staff}</span>
                  <span>{t.resolution_note ? `Update: ${t.resolution_note}` : `Reported by ${t.reporter_name}`}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// G. WATER HYGIENE MONITORING
// ==========================================
export const WaterHygieneModule: React.FC<HygieneProps> = () => {
  const [inspections, setInspections] = useState<
    Array<{
      id: number;
      station_code: string;
      station_name: string;
      building: string;
      floor: string;
      last_inspected_at: string;
      inspector_name: string;
      tds_ppm: number;
      filter_stage_status: string;
      verified_status: string;
      remarks: string;
    }>
  >([]);
  const [waterReports, setWaterReports] = useState<
    Array<{ id: number; ticket_code: string; category: string; building: string; description: string; status: string }>
  >([]);

  const [category, setCategory] = useState('Non-Working Water Cooler');
  const [building, setBuilding] = useState('Main Academic Block');
  const [desc, setDesc] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<{ inspections: typeof inspections }>('/api/water-inspections')
      .then((d) => setInspections(d.inspections || []))
      .catch(() => {});
    apiFetch<{ complaints: typeof waterReports }>('/api/complaints?module_type=water')
      .then((d) => setWaterReports(d.complaints || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submitWaterReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ ticket_code: string }>('/api/complaints', {
      method: 'POST',
      body: JSON.stringify({
        module_type: 'water',
        category,
        building,
        floor_or_area: 'Drinking Water Station',
        description: desc,
      }),
    });
    setDesc('');
    setMsg(`Water maintenance alert logged: ${res.ticket_code}`);
    load();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module G · Verified Drinking Water Logs</div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
            Water Hygiene Monitoring
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            Displays verified physical RO cooler inspection records logged by SCET Estate Hygiene Officers (never simulated live IoT telemetry).
          </p>
        </div>
        <Droplets className="w-7 h-7 text-cyan-500 hidden md:block" />
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
          {msg}
        </div>
      )}

      {/* Verified Inspection Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 overflow-x-auto">
        <h2 className="text-base font-display font-bold text-slate-900 dark:text-white mb-4">
          Verified Campus Drinking Water Stations
        </h2>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <th className="py-2 pr-3">Code</th>
              <th className="py-2 pr-3">Station &amp; Location</th>
              <th className="py-2 pr-3">Last Physical Check</th>
              <th className="py-2 pr-3 text-right">Verified TDS</th>
              <th className="py-2 pr-3">RO / UV Filter Stage</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {inspections.map((w) => (
              <tr key={w.id}>
                <td className="py-3 pr-3 font-mono font-semibold text-blue-600 dark:text-cyan-400">{w.station_code}</td>
                <td className="py-3 pr-3">
                  <div className="font-semibold text-slate-900 dark:text-white">{w.station_name}</div>
                  <div className="text-slate-500">
                    {w.building} · {w.floor}
                  </div>
                </td>
                <td className="py-3 pr-3">
                  <div className="font-mono">{w.last_inspected_at}</div>
                  <div className="text-[11px] text-slate-500">{w.inspector_name}</div>
                </td>
                <td className="py-3 pr-3 text-right font-mono tabular-nums font-semibold">{w.tds_ppm} ppm</td>
                <td className="py-3 pr-3 text-slate-600 dark:text-slate-300">{w.filter_stage_status}</td>
                <td className="py-3 font-semibold text-emerald-600 dark:text-emerald-400">{w.verified_status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Report Water Cooler / Leakage Issue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={submitWaterReport}
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 text-xs"
        >
          <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
            Report Water Cooler / Leakage Issue
          </h3>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          >
            <option value="Non-Working Water Cooler">Non-Working Water Cooler</option>
            <option value="Water Leakage">Water Pipe / Tap Leakage</option>
            <option value="Water Clarity / Taste Check">Water Clarity / Taste Inspection Request</option>
            <option value="Low Water Supply">Low Water Supply</option>
          </select>
          <input
            type="text"
            required
            value={building}
            onChange={(e) => setBuilding(e.target.value)}
            placeholder="Building & Floor"
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          />
          <textarea
            rows={3}
            required
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Describe cooler code or issue..."
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">
            Submit Maintenance Request
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
            Water Maintenance Requests ({waterReports.length})
          </h3>
          {waterReports.length === 0 ? (
            <p className="text-xs text-slate-500">No open water cooler malfunctions reported.</p>
          ) : (
            waterReports.map((r) => (
              <div key={r.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                <div className="font-semibold text-slate-900 dark:text-white">
                  <span className="font-mono text-blue-600 dark:text-cyan-400">{r.ticket_code}</span> · {r.category} ({r.building})
                </div>
                <div className="text-slate-600 dark:text-slate-300 mt-0.5">{r.description}</div>
                <div className="text-emerald-600 dark:text-emerald-400 font-semibold mt-1">Status: {r.status}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// K. LOST & FOUND
// ==========================================
export const LostAndFoundModule: React.FC<HygieneProps> = ({ user, onRequireAuth }) => {
  const [items, setItems] = useState<
    Array<{
      id: number;
      item_type: 'Lost' | 'Found';
      title: string;
      category: string;
      location: string;
      incident_date: string;
      description: string;
      image_data: string | null;
      reported_by_name: string;
      claimant_name: string;
      status: string;
      admin_verified: number;
    }>
  >([]);
  const [filter, setFilter] = useState<'All' | 'Lost' | 'Found'>('All');
  const [search, setSearch] = useState('');

  const [itemType, setItemType] = useState<'Lost' | 'Found'>('Lost');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [desc, setDesc] = useState('');
  const [imgData, setImgData] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<{ items: typeof items }>('/api/lost-found')
      .then((d) => setItems(d.items || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submitItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    await apiFetch('/api/lost-found', {
      method: 'POST',
      body: JSON.stringify({
        item_type: itemType,
        title,
        location,
        description: desc,
        image_data: imgData || undefined,
      }),
    });
    setTitle('');
    setLocation('');
    setDesc('');
    setImgData('');
    setMsg('Item published to Campus Lost & Found.');
    load();
  };

  const claimItem = async (id: number) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    await apiFetch(`/api/lost-found/${id}/claim`, {
      method: 'POST',
      body: JSON.stringify({ claim_contact: user.email }),
    });
    setMsg('Claim request logged! Visit Central Library / Admin Verification Desk with your ID card.');
    load();
  };

  const adminVerify = async (id: number) => {
    await apiFetch(`/api/lost-found/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ admin_verified: true, status: 'Verified & Handed Over' }),
    });
    load();
  };

  const filtered = items.filter((i) => {
    const matchT = filter === 'All' || i.item_type === filter;
    const matchQ = !search.trim() || i.title.toLowerCase().includes(search.toLowerCase()) || i.location.toLowerCase().includes(search.toLowerCase());
    return matchT && matchQ;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module K · Campus Belongings</div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
            Lost &amp; Found Registry
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item or lab..."
              className="pl-8 pr-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
            />
          </div>
          {(['All', 'Lost', 'Found'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                filter === t ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className={item.item_type === 'Found' ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>
                    {item.item_type.toUpperCase()}
                  </span>
                  <span className="font-mono">{item.incident_date}</span>
                </div>
                <h3 className="text-base font-display font-bold text-slate-900 dark:text-white mt-1">{item.title}</h3>
                <div className="text-xs text-slate-500 mt-0.5">Location: {item.location}</div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5">{item.description}</p>
                {item.image_data && (
                  <img src={item.image_data} alt={item.title} className="mt-2 h-28 w-full object-cover rounded-lg" />
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  {item.status} {item.admin_verified ? '· Verified' : ''}
                </span>
                <div className="flex gap-1.5">
                  {item.status === 'Open' && (
                    <button
                      onClick={() => claimItem(item.id)}
                      className="px-3 py-1 rounded-lg bg-blue-600 text-white font-semibold"
                    >
                      Claim
                    </button>
                  )}
                  {user?.role === 'admin' && item.status !== 'Verified & Handed Over' && (
                    <button
                      onClick={() => adminVerify(item.id)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                    >
                      Verify
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={submitItem}
          className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 h-fit text-xs"
        >
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">Report Lost or Found Item</h2>
          <select
            value={itemType}
            onChange={(e) => setItemType(e.target.value as 'Lost' | 'Found')}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          >
            <option value="Lost">I Lost an Item</option>
            <option value="Found">I Found an Item</option>
          </select>
          <input
            type="text"
            required
            placeholder="Item Name (e.g. Casio Calculator)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          />
          <input
            type="text"
            required
            placeholder="Where Lost / Found (e.g. Lab C-201)"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          />
          <textarea
            rows={3}
            required
            placeholder="Identifying marks or counter deposited..."
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          />
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setImgData(await readFileAsDataUrl(f));
            }}
            className="w-full text-[11px]"
          />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">
            Submit Report
          </button>
        </form>
      </div>
    </div>
  );
};

// ==========================================
// Q. EMERGENCY SUPPORT
// ==========================================
export const EmergencySupportModule: React.FC<HygieneProps> = () => {
  const [contacts, setContacts] = useState<
    Array<{ id: number; service_name: string; category: string; contact_number: string; location_on_campus: string; availability: string }>
  >([]);
  const [incidentType, setIncidentType] = useState('Medical Assistance');
  const [location, setLocation] = useState('');
  const [phone, setPhone] = useState('');
  const [desc, setDesc] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    apiFetch<{ contacts: typeof contacts }>('/api/emergency')
      .then((d) => setContacts(d.contacts || []))
      .catch(() => {});
  }, []);

  const reportEmergency = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/emergency/report', {
      method: 'POST',
      body: JSON.stringify({ incident_type: incidentType, location, contact_phone: phone, description: desc }),
    });
    setLocation('');
    setDesc('');
    setSent(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <div className="text-xs font-semibold text-red-600 dark:text-red-400">Module Q · 24x7 Campus Safety &amp; First-Aid</div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
          Emergency Support &amp; Helpline Directory
        </h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {contacts.map((c) => (
          <div
            key={c.id}
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4"
          >
            <div>
              <div className="text-xs text-slate-500">
                {c.category} · {c.availability}
              </div>
              <h3 className="text-base font-display font-bold text-slate-900 dark:text-white mt-0.5">{c.service_name}</h3>
              <div className="text-lg font-mono font-bold text-blue-600 dark:text-cyan-400 mt-1">{c.contact_number}</div>
              <div className="text-xs text-slate-500 mt-0.5">{c.location_on_campus}</div>
            </div>
            <PhoneCall className="w-5 h-5 text-red-500 shrink-0 mt-1" />
          </div>
        ))}
      </div>

      <form
        onSubmit={reportEmergency}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/60 p-6 space-y-4 text-xs"
      >
        <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-semibold text-sm">
          <AlertTriangle className="w-4 h-4" />
          <span>Dispatch Immediate Campus Security / Medical Alert</span>
        </div>

        {sent && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200">
            Emergency alert logged with SCET Main Gate Control Room. For life-threatening emergencies also dial 112 / 108 immediately.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={incidentType}
            onChange={(e) => setIncidentType(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          >
            <option value="Medical Assistance">Medical / First-Aid</option>
            <option value="Campus Security Alert">Campus Security Alert</option>
            <option value="Fire / Electrical Hazard">Fire / Electrical Hazard</option>
          </select>
          <input
            type="text"
            required
            placeholder="Exact Building, Floor & Room"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          />
          <input
            type="tel"
            placeholder="Callback Phone Number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            required
            placeholder="Situation details..."
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          />
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold shrink-0">
            Dispatch Campus Alert
          </button>
        </div>
      </form>
    </div>
  );
};

// ==========================================
// S. DIGITAL STUDENT DOCUMENTS + T. FEEDBACK & SUGGESTIONS
// ==========================================
export const DigitalDocumentsModule: React.FC<HygieneProps> = ({ user, onRequireAuth }) => {
  const [docs, setDocs] = useState<
    Array<{
      id: number;
      title: string;
      doc_category: string;
      file_name: string;
      file_data: string | null;
      verification_status: string;
      uploaded_at: string;
      full_name?: string;
    }>
  >([]);
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState('Academic Record');
  const [fileName, setFileName] = useState('');
  const [fileData, setFileData] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!user) return;
    apiFetch<{ documents: typeof docs }>('/api/documents')
      .then((d) => setDocs(d.documents || []))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <FileCheck className="w-8 h-8 text-cyan-500 mx-auto" />
          <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
            Digital Student Document Vault
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Sign in with your student or admin account to access verified bonafide certificates, fee clearances, and uploaded records.
          </p>
          <button onClick={onRequireAuth} className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">
            Sign In to Document Vault
          </button>
        </div>
      </div>
    );
  }

  const uploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileName) {
      setMsg('Select a file under 1.4 MB to upload.');
      return;
    }
    await apiFetch('/api/documents', {
      method: 'POST',
      body: JSON.stringify({ title, doc_category: cat, file_name: fileName, file_data: fileData }),
    });
    setTitle('');
    setFileName('');
    setFileData('');
    setMsg('Document uploaded securely to your Student Vault.');
    load();
  };

  const verifyDoc = async (id: number) => {
    await apiFetch(`/api/documents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ verification_status: 'Verified' }),
    });
    load();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module S · Encrypted Academic Records</div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
          Digital Student Documents
        </h1>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-3">
          {docs.map((d) => (
            <div
              key={d.id}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="text-xs space-y-1">
                <div className="text-slate-500">
                  {d.doc_category} {d.full_name ? `· ${d.full_name}` : ''} ·{' '}
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{d.verification_status}</span>
                </div>
                <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white">{d.title}</h3>
                <div className="font-mono text-[11px] text-slate-400">{d.file_name}</div>
              </div>

              <div className="flex items-center gap-2">
                {d.file_data && (
                  <a
                    href={d.file_data}
                    download={d.file_name}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                )}
                {user.role === 'admin' && d.verification_status !== 'Verified' && (
                  <button
                    onClick={() => verifyDoc(d.id)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                  >
                    Verify
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={uploadDoc}
          className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 h-fit text-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">Upload Student Document</h2>
            <Upload className="w-4 h-4 text-cyan-500" />
          </div>
          <input
            type="text"
            required
            placeholder="Document Title (e.g. Sem V Marksheet)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          />
          <select
            value={cat}
            onChange={(e) => setCat(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          >
            <option value="Academic Record">Academic Record</option>
            <option value="Identity / Caste / Domicile">Identity / Domicile</option>
            <option value="Fee Receipt">Fee Receipt</option>
            <option value="Internship Certificate">Internship Certificate</option>
          </select>
          <input
            type="file"
            required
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
          <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">
            Upload to Secure Vault
          </button>
        </form>
      </div>
    </div>
  );
};

export const FeedbackSuggestionsModule: React.FC<HygieneProps> = ({ user, onRequireAuth }) => {
  const [items, setItems] = useState<
    Array<{
      id: number;
      department_code: string;
      category: string;
      message: string;
      author_label?: string;
      admin_response: string;
      status: string;
    }>
  >([]);
  const [dept, setDept] = useState('CSE');
  const [cat, setCat] = useState('Academic Teaching & Labs');
  const [message, setMessage] = useState('');
  const [anon, setAnon] = useState(true);
  const [replyMap, setReplyMap] = useState<Record<number, string>>({});
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!user) return;
    apiFetch<{ items: typeof items }>('/api/feedback')
      .then((d) => setItems(d.items || []))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <MessageSquare className="w-8 h-8 text-cyan-500 mx-auto" />
          <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
            Student Feedback &amp; Campus Suggestions
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Sign in to submit department-wise feedback (with anonymous submission option) and track administration responses.
          </p>
          <button onClick={onRequireAuth} className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">
            Sign In to Submit Feedback
          </button>
        </div>
      </div>
    );
  }

  const submitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/feedback', {
      method: 'POST',
      body: JSON.stringify({ department_code: dept, category: cat, message, is_anonymous: anon }),
    });
    setMessage('');
    setToast('Thank you! Your suggestion has been recorded for administrative review.');
    load();
  };

  const respondFeedback = async (id: number) => {
    await apiFetch(`/api/feedback/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ admin_response: replyMap[id] || 'Acknowledged by SCET Quality Cell.', status: 'Action Planned' }),
    });
    load();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module T · Continuous Quality Improvement</div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
          Student Feedback &amp; Suggestions
        </h1>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={submitFeedback}
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 h-fit text-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">Share Constructive Suggestion</h2>
            <Sparkles className="w-4 h-4 text-cyan-500" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={dept}
              onChange={(e) => setDept(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
            >
              <option value="ALL">General Campus</option>
              <option value="CSE">CSE Dept</option>
              <option value="AIDS">AI-DS Dept</option>
              <option value="ETC">ETC Dept</option>
              <option value="ME">Mechanical Dept</option>
              <option value="CE">Civil Dept</option>
              <option value="EE">Electrical Dept</option>
            </select>
            <select
              value={cat}
              onChange={(e) => setCat(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
            >
              <option value="Academic Teaching & Labs">Teaching &amp; Labs</option>
              <option value="Library & Study Hours">Library &amp; Study</option>
              <option value="Canteen & Transport">Canteen &amp; Transport</option>
              <option value="Smart Campus Digital Feature">CAMPUS360 Feature</option>
            </select>
          </div>
          <textarea
            rows={4}
            required
            placeholder="Write your suggestion..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          />
          <label className="flex items-center gap-2 cursor-pointer text-slate-600 dark:text-slate-300">
            <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />
            <span>Submit anonymously</span>
          </label>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">
            Submit Feedback
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">
            Feedback &amp; Administrative Responses ({items.length})
          </h2>
          {items.length === 0 ? (
            <p className="text-xs text-slate-500">No feedback entries submitted yet.</p>
          ) : (
            items.map((f) => (
              <div key={f.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span>
                    Dept: {f.department_code} · {f.category} {f.author_label ? `· ${f.author_label}` : ''}
                  </span>
                  <span className="font-semibold text-blue-600 dark:text-cyan-400">{f.status}</span>
                </div>
                <p className="text-slate-800 dark:text-slate-200">{f.message}</p>
                {f.admin_response && (
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 text-emerald-700 dark:text-emerald-300">
                    Admin Response: {f.admin_response}
                  </div>
                )}
                {user.role === 'admin' && (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      placeholder="Write admin response..."
                      value={replyMap[f.id] || ''}
                      onChange={(e) => setReplyMap((p) => ({ ...p, [f.id]: e.target.value }))}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
                    />
                    <button
                      onClick={() => respondFeedback(f.id)}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
                    >
                      Reply
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
