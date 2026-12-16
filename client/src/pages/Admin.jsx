import { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { errorMessage } from '../api';

const monthLabel = (m) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });
const tooltipStyle = { background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, color: '#0f172a' };
const adminError = (err) => (err.response?.status === 403 ? 'Admins only' : errorMessage(err));

function Overview() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/stats').then((r) => setS(r.data)).catch((err) => setError(adminError(err)));
  }, []);

  async function download() {
    try {
      const res = await api.get('/admin/report', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ipseity-report-${new Date().toLocaleDateString('en-CA')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(adminError(err));
    }
  }

  if (error) return <p className="text-red-400">{error}</p>;
  if (!s) return <p className="text-muted">Loading...</p>;

  const cards = [
    ['Total users', s.totalUsers],
    ['Active (30 days)', s.activeUsers],
    ['New this month', s.newUsersThisMonth],
    ['Weekly engagement', `${s.weeklyEngagement}%`],
    ['Entries this month', s.entriesThisMonth],
    ['Total entries', s.totalEntries],
    ['Habit completion', `${s.habitCompletionRate}%`],
    ['Avg goal progress', `${s.avgGoalCompletion}%`],
    ['Open feedback', s.openFeedback],
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3 text-center">
        {cards.map(([label, value]) => (
          <div key={label} className="bg-surface rounded-xl p-3">
            <p className="text-xs text-muted">{label}</p>
            <p className="text-xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      <div className="bg-surface rounded-2xl p-4">
        <h2 className="font-semibold mb-2">Last 6 months</h2>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={s.monthly} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="month" tickFormatter={monthLabel} stroke="#64748b" fontSize={11} />
            <YAxis allowDecimals={false} stroke="#64748b" fontSize={11} width={30} />
            <Tooltip contentStyle={tooltipStyle} labelFormatter={monthLabel} cursor={{ fill: '#0f172a0d' }} />
            <Legend />
            <Bar dataKey="signups" name="New users" fill="#2563eb" radius={[4, 4, 0, 0]} />
            <Bar dataKey="entries" name="Entries added" fill="#059669" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <button onClick={download} className="btn">⬇ Download analytics report (CSV)</button>
    </div>
  );
}

function Users() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api.get('/admin/users', { params: { search } });
      setUsers(res.data);
    } catch (err) {
      setError(adminError(err));
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  async function patch(u, body) {
    setError('');
    try {
      await api.patch(`/admin/users/${u._id}`, body);
      load();
    } catch (err) {
      setError(adminError(err));
    }
  }

  async function remove(u) {
    if (!window.confirm(`Delete ${u.name} and ALL their data? This cannot be undone.`)) return;
    setError('');
    try {
      await api.delete(`/admin/users/${u._id}`);
      load();
    } catch (err) {
      setError(adminError(err));
    }
  }

  return (
    <div className="space-y-3">
      <input className="input" placeholder="Search by name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
      {error && <p className="text-sm text-red-400">{error}</p>}
      {users.map((u) => (
        <div key={u._id} className="bg-surface rounded-xl p-4 space-y-2">
          <div className="flex justify-between items-start gap-2">
            <div className="min-w-0">
              <p className="font-semibold truncate">{u.name}</p>
              <p className="text-xs text-muted truncate">{u.email}</p>
            </div>
            <div className="flex gap-1 text-xs">
              {u.role === 'admin' && <span className="px-2 py-0.5 rounded-full bg-accent/30 text-accent">admin</span>}
              <span className={`px-2 py-0.5 rounded-full ${u.disabled ? 'bg-red-400/20 text-red-400' : 'bg-mint/20 text-mint'}`}>{u.disabled ? 'blocked' : 'active'}</span>
            </div>
          </div>
          <p className="text-xs text-muted">
            Joined {u.createdAt.slice(0, 10)} · Last active {u.lastActiveAt ? u.lastActiveAt.slice(0, 10) : 'never'} · {u.entries} entries · {u.habits} habits · {u.goals} goals
          </p>
          <div className="flex gap-2 text-xs">
            <button onClick={() => patch(u, { disabled: !u.disabled })} className="px-3 py-1 rounded-lg bg-field cursor-pointer">{u.disabled ? 'Unblock' : 'Block'}</button>
            <button onClick={() => patch(u, { role: u.role === 'admin' ? 'user' : 'admin' })} className="px-3 py-1 rounded-lg bg-field cursor-pointer">{u.role === 'admin' ? 'Remove admin' : 'Make admin'}</button>
            <button onClick={() => remove(u)} className="px-3 py-1 rounded-lg bg-red-400/20 text-red-400 cursor-pointer ml-auto">Delete</button>
          </div>
        </div>
      ))}
      {users.length === 0 && !error && <p className="text-center text-muted py-4">No users found</p>}
    </div>
  );
}

function FeedbackItem({ f, onSave }) {
  const [reply, setReply] = useState(f.reply);
  const resolved = f.status === 'resolved';

  return (
    <div className="bg-surface rounded-xl p-4 space-y-2">
      <div className="flex justify-between text-xs text-muted">
        <span className="capitalize">{f.type} · {f.user?.name ?? 'Deleted user'} · {f.createdAt.slice(0, 10)}</span>
        <span className={resolved ? 'text-mint' : 'text-amber-300'}>{f.status}</span>
      </div>
      <p className="text-sm whitespace-pre-wrap">{f.message}</p>
      <textarea className="input" rows={2} maxLength={1000} placeholder="Write a reply (optional)" value={reply} onChange={(e) => setReply(e.target.value)} />
      <div className="flex gap-2 text-xs">
        {resolved ? (
          <button onClick={() => onSave(f, { status: 'open', reply })} className="px-3 py-1 rounded-lg bg-field cursor-pointer">Reopen</button>
        ) : (
          <button onClick={() => onSave(f, { status: 'resolved', reply })} className="px-3 py-1 rounded-lg bg-accent font-semibold cursor-pointer">Resolve</button>
        )}
        {reply !== f.reply && (
          <button onClick={() => onSave(f, { reply })} className="px-3 py-1 rounded-lg bg-field cursor-pointer">Save reply</button>
        )}
      </div>
    </div>
  );
}

function FeedbackTab() {
  const [status, setStatus] = useState('open');
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api.get('/admin/feedback', { params: { status } });
      setItems(res.data);
    } catch (err) {
      setError(adminError(err));
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  async function save(f, body) {
    setError('');
    try {
      await api.patch(`/admin/feedback/${f._id}`, body);
      load();
    } catch (err) {
      setError(adminError(err));
    }
  }

  return (
    <div className="space-y-3">
      <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="open">Open</option>
        <option value="resolved">Resolved</option>
        <option value="all">All</option>
      </select>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {items.map((f) => <FeedbackItem key={f._id + f.status + f.reply} f={f} onSave={save} />)}
      {items.length === 0 && !error && <p className="text-center text-muted py-4">Nothing here</p>}
    </div>
  );
}

export default function Admin() {
  const [tab, setTab] = useState('overview');
  const tabs = [['overview', 'Overview'], ['users', 'Users'], ['feedback', 'Feedback']];

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      <h1 className="text-xl font-bold">Admin Panel</h1>
      <div className="flex gap-2">
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex-1 rounded-lg py-2 cursor-pointer ${tab === id ? 'bg-accent font-semibold' : 'bg-surface text-muted'}`}>{label}</button>
        ))}
      </div>
      {tab === 'overview' && <Overview />}
      {tab === 'users' && <Users />}
      {tab === 'feedback' && <FeedbackTab />}
    </div>
  );
}