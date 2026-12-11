import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../api';
import type { CampusUser, ModuleId } from '../../types';
import {
  ArrowUpRight,
  Award,
  Briefcase,
  Bus,
  Calendar,
  Compass,
  Heart,
  MapPin,
  MessageCircle,
  Plus,
  ShoppingBag,
  Utensils,
} from 'lucide-react';

interface ModuleProps {
  user: CampusUser | null;
  onRequireAuth: () => void;
  onNavigate: (m: ModuleId) => void;
}

// ==========================================
// B. EVENTS & ACTIVITIES
// ==========================================
export const EventsActivitiesModule: React.FC<ModuleProps> = ({ user, onRequireAuth }) => {
  const [events, setEvents] = useState<
    Array<{
      id: number;
      title: string;
      category: string;
      description: string;
      event_date: string;
      event_time: string;
      venue: string;
      organizer: string;
      capacity: number;
      registered_count: number;
      is_registered: number;
    }>
  >([]);
  const [filter, setFilter] = useState('All');
  const [msg, setMsg] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Hackathon');
  const [date, setDate] = useState('');
  const [venue, setVenue] = useState('');
  const [desc, setDesc] = useState('');

  const load = useCallback(() => {
    apiFetch<{ events: typeof events }>('/api/events')
      .then((d) => setEvents(d.events || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const registerEvent = async (id: number) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      await apiFetch(`/api/events/${id}/register`, {
        method: 'POST',
        body: JSON.stringify({ note: 'Individual / Team Participation' }),
      });
      setMsg('Event seat confirmed! Check your notifications for confirmation.');
      load();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Could not register.');
    }
  };

  const createEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/events', {
      method: 'POST',
      body: JSON.stringify({ title, category, event_date: date, venue, description: desc, capacity: 120 }),
    });
    setTitle('');
    setDate('');
    setVenue('');
    setDesc('');
    setMsg('New campus event published.');
    load();
  };

  const canManage = user?.role === 'faculty' || user?.role === 'admin';
  const filtered = events.filter((ev) => filter === 'All' || ev.category === filter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module B · Student Life &amp; Technical Culture</div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
            Events, Hackathons &amp; Activities
          </h1>
        </div>

        <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-300/60 dark:border-slate-800">
          {['All', 'Hackathon', 'Workshop', 'Seminar', 'Cultural', 'Sports'].map((c) => (
            <button
              key={c}
              onClick={() => setFilter(c)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                filter === c ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map((ev) => (
          <div
            key={ev.id}
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-blue-600 dark:text-cyan-400">{ev.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{ev.event_date}</span>
                <span aria-hidden="true">·</span>
                <span>{ev.event_time}</span>
              </div>
              <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white mt-1">{ev.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">{ev.description}</p>
              <div className="text-xs text-slate-500 mt-2">
                Venue: <strong>{ev.venue}</strong> · Hosted by {ev.organizer}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                Registered: <strong>{ev.registered_count}</strong>/{ev.capacity}
              </span>
              {ev.is_registered ? (
                <span className="px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                  Seat Confirmed
                </span>
              ) : (
                <button
                  onClick={() => registerEvent(ev.id)}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
                >
                  Register Now
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {canManage && (
        <form
          onSubmit={createEvent}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 text-xs"
        >
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">Announce New Campus Event</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              placeholder="Event Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
            >
              <option value="Hackathon">Hackathon</option>
              <option value="Workshop">Workshop</option>
              <option value="Seminar">Seminar</option>
              <option value="Cultural">Cultural</option>
              <option value="Sports">Sports</option>
            </select>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
            />
            <input
              type="text"
              required
              placeholder="Venue (e.g. Auditorium A-301)"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              required
              placeholder="Event summary..."
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
            />
            <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 text-white font-semibold shrink-0">
              Publish Event
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

// ==========================================
// C. SMART CANTEEN
// ==========================================
export const SmartCanteenModule: React.FC<ModuleProps> = ({ user, onRequireAuth }) => {
  const [items, setItems] = useState<
    Array<{
      id: number;
      name: string;
      category: string;
      price: number;
      prep_mins: number;
      available: number;
      description: string;
    }>
  >([]);
  const [orders, setOrders] = useState<
    Array<{ id: number; token_number: string; items_json: string; total_amount: number; pickup_time: string; status: string }>
  >([]);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [pickupTime, setPickupTime] = useState('1:15 PM Lunch Break');
  const [msg, setMsg] = useState<string | null>(null);

  // Admin add menu item
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');

  const load = useCallback(() => {
    apiFetch<{ items: typeof items }>('/api/canteen/items')
      .then((d) => setItems(d.items || []))
      .catch(() => {});
    if (user) {
      apiFetch<{ orders: typeof orders }>('/api/canteen/orders')
        .then((d) => setOrders(d.orders || []))
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const updateCart = (id: number, delta: number) => {
    setCart((prev) => {
      const next = (prev[id] || 0) + delta;
      const copy = { ...prev };
      if (next <= 0) delete copy[id];
      else copy[id] = next;
      return copy;
    });
  };

  const cartLines = Object.entries(cart)
    .map(([idStr, qty]) => {
      const item = items.find((i) => i.id === Number(idStr));
      return item ? { ...item, qty: Number(qty) } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const cartTotal = cartLines.reduce((acc, l) => acc + l.price * l.qty, 0);

  const placeOrder = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (cartLines.length === 0) return;
    try {
      const res = await apiFetch<{ token_number: string }>('/api/canteen/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: cartLines.map((l) => ({ id: l.id, qty: l.qty })),
          pickup_time: pickupTime,
        }),
      });
      setCart({});
      setMsg(`Order placed! Present Digital Token ${res.token_number} at Smart Canteen Counter.`);
      load();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Order failed.');
    }
  };

  const toggleAvailability = async (id: number, current: number) => {
    await apiFetch(`/api/canteen/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ available: current === 0 }),
    });
    load();
  };

  const addMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/canteen/items', {
      method: 'POST',
      body: JSON.stringify({ name: newItemName, price: Number(newItemPrice), category: 'Quick Bites', prep_mins: 6 }),
    });
    setNewItemName('');
    setNewItemPrice('');
    load();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module C · Queue-Free Campus Dining</div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
          SCET Smart Canteen
        </h1>
      </div>

      {msg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {items.map((item) => {
            const qty = cart[item.id] || 0;
            return (
              <div
                key={item.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{item.category} · Pure Veg</span>
                    <span className="font-mono">{item.prep_mins} mins</span>
                  </div>
                  <h3 className="text-base font-display font-bold text-slate-900 dark:text-white mt-1">{item.name}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{item.description}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-base font-display font-bold text-slate-900 dark:text-white tabular-nums">
                    ₹{item.price}
                  </span>

                  <div className="flex items-center gap-2">
                    {user?.role === 'admin' && (
                      <button
                        onClick={() => toggleAvailability(item.id, item.available)}
                        className="text-[11px] underline text-slate-500"
                      >
                        {item.available ? 'Mark Sold Out' : 'Mark Available'}
                      </button>
                    )}

                    {item.available ? (
                      qty > 0 ? (
                        <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 rounded-lg px-2 py-1 text-xs font-semibold">
                          <button onClick={() => updateCart(item.id, -1)} className="px-1.5">
                            −
                          </button>
                          <span className="tabular-nums">{qty}</span>
                          <button onClick={() => updateCart(item.id, 1)} className="px-1.5">
                            +
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => updateCart(item.id, 1)}
                          className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
                        >
                          + Add
                        </button>
                      )
                    ) : (
                      <span className="text-xs text-red-500 font-medium">Sold Out</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Order Tray & Live Order Tracking */}
        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">Pre-Order Tray</h2>
              <ShoppingBag className="w-4 h-4 text-cyan-500" />
            </div>

            {cartLines.length === 0 ? (
              <p className="text-xs text-slate-500">Select items from today’s menu to reserve for break pickup.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {cartLines.map((l) => (
                  <div key={l.id} className="flex items-center justify-between">
                    <span>
                      {l.name} × {l.qty}
                    </span>
                    <span className="font-mono tabular-nums">₹{l.price * l.qty}</span>
                  </div>
                ))}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between font-bold text-sm">
                  <span>Total</span>
                  <span className="tabular-nums">₹{cartTotal}</span>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Preferred Pickup Slot</label>
                  <select
                    value={pickupTime}
                    onChange={(e) => setPickupTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
                  >
                    <option value="Next Short Break (15 mins)">Next Short Break (15 mins)</option>
                    <option value="1:15 PM Lunch Break">1:15 PM Lunch Break</option>
                    <option value="4:30 PM Evening Tea">4:30 PM Evening Tea</option>
                  </select>
                </div>
                <button
                  onClick={placeOrder}
                  className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                >
                  Confirm Canteen Order
                </button>
              </div>
            )}
          </div>

          {user && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white">Order History &amp; Tokens</h3>
                <Utensils className="w-4 h-4 text-cyan-500" />
              </div>
              {orders.length === 0 ? (
                <p className="text-xs text-slate-500">No active canteen tokens yet.</p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {orders.slice(0, 5).map((o) => (
                    <div key={o.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                      <div className="flex items-center justify-between font-semibold">
                        <span className="font-mono text-blue-600 dark:text-cyan-400">{o.token_number}</span>
                        <span className="tabular-nums">₹{o.total_amount}</span>
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Pickup: {o.pickup_time} · <strong className="text-emerald-600 dark:text-emerald-400">{o.status}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {user?.role === 'admin' && (
            <form
              onSubmit={addMenuItem}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2.5 text-xs"
            >
              <h3 className="font-display font-bold text-sm">Admin: Add Menu Item</h3>
              <input
                type="text"
                required
                placeholder="Dish Name"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              />
              <input
                type="number"
                required
                placeholder="Price (₹)"
                value={newItemPrice}
                onChange={(e) => setNewItemPrice(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              />
              <button type="submit" className="w-full py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white font-semibold">
                + Add Item
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// D. SCHOLARSHIP PORTAL
// ==========================================
export const ScholarshipPortalModule: React.FC<ModuleProps> = ({ user, onRequireAuth }) => {
  const [scholarships, setScholarships] = useState<
    Array<{
      id: number;
      title: string;
      provider: string;
      benefit: string;
      eligibility: string;
      required_docs: string;
      deadline: string;
      official_url: string;
    }>
  >([]);
  const [applications, setApplications] = useState<
    Array<{ id: number; scholarship_title: string; document_ref: string; status: string; full_name?: string }>
  >([]);
  const [applyingId, setApplyingId] = useState<number | null>(null);
  const [income, setIncome] = useState('');
  const [cat, setCat] = useState('CAP Merit');
  const [docRef, setDocRef] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<{ scholarships: typeof scholarships; applications: typeof applications }>('/api/scholarships')
      .then((d) => {
        setScholarships(d.scholarships || []);
        setApplications(d.applications || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submitTracking = async (e: React.FormEvent, schId: number) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      await apiFetch(`/api/scholarships/${schId}/apply`, {
        method: 'POST',
        body: JSON.stringify({ annual_income: income, category: cat, document_ref: docRef }),
      });
      setApplyingId(null);
      setIncome('');
      setDocRef('');
      setMsg('Scholarship verification tracking logged with SCET Scholarship Cell.');
      load();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Submission failed.');
    }
  };

  const verifyApp = async (appId: number) => {
    await apiFetch(`/api/scholarships/applications/${appId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Verified & Forwarded by SCET' }),
    });
    load();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module D · Financial Aid &amp; Merit Grants</div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
          Scholarship &amp; Grant Portal
        </h1>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {scholarships.map((s) => (
          <div
            key={s.id}
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{s.provider}</span>
                <span className="font-mono text-amber-600 dark:text-amber-400">Deadline {s.deadline}</span>
              </div>
              <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">{s.title}</h3>
              <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{s.benefit}</div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                <strong>Eligibility:</strong> {s.eligibility}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <strong>Documents:</strong> {s.required_docs}
              </p>
            </div>

            {applyingId === s.id ? (
              <form onSubmit={(e) => submitTracking(e, s.id)} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Annual Family Income (e.g. ₹3,20,000)"
                  value={income}
                  onChange={(e) => setIncome(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                />
                <input
                  type="text"
                  required
                  placeholder="MahaDBT / NSP Application ID"
                  value={docRef}
                  onChange={(e) => setDocRef(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-mono"
                />
                <div className="flex gap-2">
                  <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white font-semibold">
                    Submit for Institute Verification
                  </button>
                  <button type="button" onClick={() => setApplyingId(null)} className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800">
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <a
                  href={s.official_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                >
                  <span>Official Govt Portal</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
                <button
                  onClick={() => (user ? setApplyingId(s.id) : onRequireAuth())}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold"
                >
                  Log Verification ID
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {user && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">
              Scholarship Application Tracking
            </h2>
            <Award className="w-4 h-4 text-cyan-500" />
          </div>
          {applications.length === 0 ? (
            <p className="text-xs text-slate-500">No scholarship applications logged for institute verification yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {applications.map((a) => (
                <div
                  key={a.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-white">{a.scholarship_title}</span>{' '}
                    {a.full_name && <span>({a.full_name})</span>} · Ref: <span className="font-mono">{a.document_ref}</span> ·{' '}
                    <strong className="text-blue-600 dark:text-cyan-400">{a.status}</strong>
                  </div>
                  {user.role === 'admin' && a.status !== 'Verified & Forwarded by SCET' && (
                    <button
                      onClick={() => verifyApp(a.id)}
                      className="px-3 py-1 rounded bg-emerald-600 text-white font-semibold"
                    >
                      Verify
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ==========================================
// J. SMART BUS MANAGEMENT
// ==========================================
export const SmartBusModule: React.FC<ModuleProps> = ({ user, onRequireAuth }) => {
  const [routes, setRoutes] = useState<
    Array<{
      id: number;
      bus_number: string;
      route_name: string;
      stops_schedule: string;
      morning_arrival: string;
      evening_departure: string;
      driver_name: string;
      driver_contact: string;
      total_seats: number;
      occupied_seats: number;
      gps_hardware_connected: number;
    }>
  >([]);
  const [registrations, setRegistrations] = useState<
    Array<{ id: number; bus_number: string; route_name: string; boarding_stop: string; pass_status: string; full_name?: string }>
  >([]);

  const [selectedRouteId, setSelectedRouteId] = useState<number>(1);
  const [stopName, setStopName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<{ routes: typeof routes; registrations: typeof registrations }>('/api/buses')
      .then((d) => {
        setRoutes(d.routes || []);
        setRegistrations(d.registrations || []);
        if (d.routes?.[0]) setSelectedRouteId(d.routes[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const applyPass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      await apiFetch('/api/buses/register', {
        method: 'POST',
        body: JSON.stringify({ route_id: selectedRouteId, boarding_stop: stopName }),
      });
      setStopName('');
      setMsg('Bus Pass application submitted to Transport Administration.');
      load();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Could not apply.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module J · Campus Commute Fleet</div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
            Smart Bus Management
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            Nagpur city shuttle corridors, stop-wise morning schedules, vacant seat counts, and digital bus pass enrollment.
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2">
          GPS Hardware Note: Live vehicle telemetry displays only when physical AIS-140 GPS transponders stream active coordinates.
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          {routes.map((b) => {
            const vacant = Math.max(0, b.total_seats - b.occupied_seats);
            return (
              <div
                key={b.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-blue-600 dark:text-cyan-400">{b.bus_number}</span>
                  <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                    {vacant} Seats Available (of {b.total_seats})
                  </span>
                </div>
                <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">{b.route_name}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{b.stops_schedule}</p>
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>
                    Campus Arrival: <strong>{b.morning_arrival}</strong> · Evening Departure: <strong>{b.evening_departure}</strong>
                  </span>
                  <span>
                    Driver: {b.driver_name} ({b.driver_contact})
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">
                Apply for Campus Bus Pass
              </h2>
              <Bus className="w-4 h-4 text-cyan-500" />
            </div>
            <form onSubmit={applyPass} className="space-y-3 text-xs">
              <select
                value={selectedRouteId}
                onChange={(e) => setSelectedRouteId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              >
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.bus_number} · {r.route_name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Boarding Stop (e.g. Ajni Square / Trimurti Nagar)"
                value={stopName}
                onChange={(e) => setStopName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
              >
                Submit Bus Pass Request
              </button>
            </form>
          </div>

          {user && registrations.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2 text-xs">
              <h3 className="font-display font-bold text-sm">Pass Registration Status</h3>
              {registrations.map((r) => (
                <div key={r.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {r.bus_number} {r.full_name ? `· ${r.full_name}` : ''}
                  </div>
                  <div className="text-slate-500">Stop: {r.boarding_stop}</div>
                  <div className="text-blue-600 dark:text-cyan-400 font-semibold mt-0.5">{r.pass_status}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// P. STUDENT CLUBS & PLACEMENTS
// ==========================================
export const ClubsPlacementsModule: React.FC<ModuleProps> = ({ user, onRequireAuth }) => {
  const [items, setItems] = useState<
    Array<{
      id: number;
      entry_type: string;
      title: string;
      category: string;
      organization_or_lead: string;
      eligibility: string;
      schedule_or_deadline: string;
      description: string;
      is_registered: number;
    }>
  >([]);
  const [tab, setTab] = useState('All');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<{ items: typeof items }>('/api/clubs-placements')
      .then((d) => setItems(d.items || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const registerItem = async (id: number) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      await apiFetch(`/api/clubs-placements/${id}/register`, {
        method: 'POST',
        body: JSON.stringify({ statement: 'Interested B.Tech candidate' }),
      });
      setMsg('Enrollment confirmed with Club / T&P Coordinator.');
      load();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Already enrolled.');
    }
  };

  const filtered = items.filter((i) => tab === 'All' || i.entry_type === tab);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module P · Career &amp; Chapters</div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
            Student Clubs, Internships &amp; Placements
          </h1>
        </div>
        <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-300/60 dark:border-slate-800">
          {['All', 'Club', 'Placement', 'Internship', 'Training'].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                tab === t ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4"
          >
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold text-blue-600 dark:text-cyan-400">{item.entry_type}</span>
                <span>{item.schedule_or_deadline}</span>
              </div>
              <h3 className="text-base font-display font-bold text-slate-900 dark:text-white mt-1">{item.title}</h3>
              <div className="text-xs text-slate-500 mt-0.5">{item.organization_or_lead}</div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">{item.description}</p>
              <div className="text-xs text-slate-500 mt-2">
                <strong>Eligibility:</strong> {item.eligibility}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <Briefcase className="w-4 h-4 text-slate-400" />
              {item.is_registered ? (
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Enrolled / Applied</span>
              ) : (
                <button
                  onClick={() => registerItem(item.id)}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
                >
                  {item.entry_type === 'Club' ? 'Join Club' : 'Apply Now'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ==========================================
// U. CAMPUS MAP & NAVIGATION + STUDENT COMMUNITY
// ==========================================
export const CampusMapDirectoryModule: React.FC<ModuleProps> = ({ onNavigate }) => {
  const LOCATIONS: Array<{
    building: string;
    floors: string;
    facilities: string;
    module: ModuleId;
    action: string;
  }> = [
    {
      building: 'Main SCET Academic Block · Central Atrium',
      floors: 'Ground – 3rd Floor',
      facilities: 'Principal Office, Admin Counter, Scholarship Cell, Exam Control, Auditorium A-301',
      module: 'notices',
      action: 'View Official Notices',
    },
    {
      building: 'Main Academic Block · Wing A',
      floors: 'Ground – 2nd Floor',
      facilities: 'CSE & ETC Lecture Halls, Full-Stack Lab C-104, VLSI & Robotics Studio E-205, West Washrooms',
      module: 'labs',
      action: 'Open Lab Schedules',
    },
    {
      building: 'Main Academic Block · Wing B',
      floors: 'Ground – 2nd Floor',
      facilities: 'AI & Data Science Dept, Civil Dept, GPU Computing Lab C-201, Verified RO Cooler #3',
      module: 'water',
      action: 'Check Water Inspection Log',
    },
    {
      building: 'Library & Knowledge Rotunda',
      floors: 'Ground & 1st Floor',
      facilities: 'Central Engineering Book Stack, Digital Reading Terminals, Lost & Found Circulation Counter',
      module: 'library',
      action: 'Search Digital Library',
    },
    {
      building: 'Smart Canteen & Courtyard Plaza',
      floors: 'North Courtyard',
      facilities: 'Queue-Free Dining Counter, Hydration Bay, Segregated Cleanliness Bins',
      module: 'canteen',
      action: 'Open Canteen Menu',
    },
    {
      building: 'Main Entrance & Bus Terminal',
      floors: 'East Perimeter Gate',
      facilities: '24x7 Security Control Room, Nagpur City Bus Bays (Routes 01–04), First-Aid Dispatch',
      module: 'bus',
      action: 'Check Bus Timings',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Module U · Spatial Directory</div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
            Campus Map &amp; Building Navigation
          </h1>
        </div>
        <button
          onClick={() => onNavigate('campus3d')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold self-start sm:self-auto"
        >
          <Compass className="w-4 h-4" />
          <span>Launch Interactive 3D Campus Twin</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {LOCATIONS.map((loc) => (
          <div
            key={loc.building}
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4"
          >
            <div>
              <div className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-cyan-400 font-semibold">
                <MapPin className="w-3.5 h-3.5" />
                <span>{loc.floors}</span>
              </div>
              <h3 className="text-base font-display font-bold text-slate-900 dark:text-white mt-1">{loc.building}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">{loc.facilities}</p>
            </div>
            <button
              onClick={() => onNavigate(loc.module)}
              className="text-left text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
            >
              {loc.action} →
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const StudentCommunityModule: React.FC<ModuleProps> = ({ user, onRequireAuth }) => {
  const [posts, setPosts] = useState<
    Array<{
      id: number;
      author_name: string;
      author_role: string;
      topic_tag: string;
      title: string;
      body: string;
      likes: number;
      created_at: string;
    }>
  >([]);
  const [tag, setTag] = useState('Hackathon Team-Up');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const load = useCallback(() => {
    apiFetch<{ posts: typeof posts }>('/api/community')
      .then((d) => setPosts(d.posts || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const publishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    await apiFetch('/api/community', {
      method: 'POST',
      body: JSON.stringify({ topic_tag: tag, title, body }),
    });
    setTitle('');
    setBody('');
    load();
  };

  const likePost = async (id: number) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    await apiFetch(`/api/community/${id}/like`, { method: 'POST' });
    load();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <div className="text-xs font-semibold text-blue-600 dark:text-cyan-400">Campus Collaboration</div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white mt-0.5">
          SCET Student &amp; Faculty Community
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          {posts.map((p) => (
            <div
              key={p.id}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  <strong className="text-slate-900 dark:text-white">{p.author_name}</strong> · {p.author_role} ·{' '}
                  <span className="text-blue-600 dark:text-cyan-400">{p.topic_tag}</span>
                </span>
                <span className="font-mono">{p.created_at.slice(0, 10)}</span>
              </div>
              <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">{p.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{p.body}</p>
              <div className="pt-2">
                <button
                  onClick={() => likePost(p.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium hover:text-blue-600"
                >
                  <Heart className="w-3.5 h-3.5 text-cyan-500" />
                  <span className="tabular-nums">{p.likes} Helpful</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={publishPost}
          className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 h-fit text-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">Start Peer Discussion</h2>
            <MessageCircle className="w-4 h-4 text-cyan-500" />
          </div>
          <select
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          >
            <option value="Hackathon Team-Up">Hackathon Team-Up</option>
            <option value="Study Group">Study Group</option>
            <option value="Project Showcase">Project Showcase</option>
            <option value="Academic Resource">Academic Resource</option>
          </select>
          <input
            type="text"
            required
            placeholder="Discussion Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          />
          <textarea
            rows={4}
            required
            placeholder="Share details with fellow SCET engineers..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
          />
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Post to Community</span>
          </button>
        </form>
      </div>
    </div>
  );
};
