import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api';

const today = () => new Date().toLocaleDateString('en-CA');
const WHEN = { daily: 'today', weekly: 'this week', monthly: 'this month' };
const UNIT = { daily: 'day', weekly: 'week', monthly: 'month' };
const IDEAS = ['Save ₹100', 'Log all expenses', 'No impulse buying', 'Check my budget', 'Invest in SIP', 'Review goals'];

export default function Habits() {
  const [data, setData] = useState({ habits: [], summary: { total: 0, done: 0, rate: 0 } });
  const [form, setForm] = useState({ name: '', frequency: 'daily' });
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const load = useCallback(async () => {
    try {
      const res = await api.get('/habits', { params: { today: today() } });
      setData(res.data);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('token');
        navigate('/login');
      } else setError(errorMessage(err));
    }
  }, [navigate]);

  useEffect(() => {
    load();
  }, [load]);

  async function add(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/habits', { ...form, today: today() });
      setForm({ ...form, name: '' });
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function toggle(id) {
    try {
      await api.post(`/habits/${id}/toggle`, { date: today() });
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this habit and its streak?')) return;
    try {
      await api.delete(`/habits/${id}`);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const { habits, summary } = data;
  const pending = habits.filter((h) => !h.doneNow);

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      <header className="flex justify-between items-center">
        <Link to="/" className="text-sm text-muted">← Back</Link>
        <h1 className="text-xl font-bold">Habit Tracker</h1>
        <span className="w-10" />
      </header>

      {summary.total > 0 && (
        <div className="bg-surface rounded-2xl p-4">
          <div className="flex justify-between text-sm"><span>Completed this period</span><span className="text-mint">{summary.done}/{summary.total} ({summary.rate}%)</span></div>
          <div className="h-2 bg-field rounded mt-2"><div className="h-2 bg-mint rounded" style={{ width: `${summary.rate}%` }} /></div>
        </div>
      )}

      {pending.length > 0 && (
        <div className="rounded-2xl p-4 border border-amber-300/40 bg-amber-300/10">
          <p className="font-semibold text-amber-300">🔔 Reminder</p>
          <p className="text-sm text-muted">Still to do: {pending.map((h) => `${h.name} (${WHEN[h.frequency]})`).join(', ')}</p>
        </div>
      )}

      <form onSubmit={add} className="bg-surface rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <input className="input col-span-2" list="ideas" placeholder="New habit, e.g. Save ₹100" maxLength={60}
            value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <select className="input" value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>
        <datalist id="ideas">{IDEAS.map((i) => <option key={i} value={i} />)}</datalist>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button className="btn">Add habit</button>
      </form>

      <div className="space-y-2">
        {habits.length === 0 && <p className="text-center text-muted py-6">No habits yet. Add your first one above.</p>}
        {habits.map((h) => (
          <div key={h._id} className="bg-surface rounded-xl px-4 py-3 flex items-center gap-3">
            <button onClick={() => toggle(h._id)} aria-label={h.doneNow ? 'Mark as not done' : 'Mark as done'}
              className={`w-8 h-8 rounded-full border-2 flex items-center justify-center cursor-pointer ${h.doneNow ? 'bg-mint border-mint text-black' : 'border-muted'}`}>
              {h.doneNow && '✓'}
            </button>
            <div className="flex-1 min-w-0">
              <p className={h.doneNow ? 'line-through text-muted' : ''}>{h.name}</p>
              <p className="text-xs text-muted capitalize">{h.frequency} · {h.totalDone} times done</p>
            </div>
            <p className="text-sm font-semibold">🔥 {h.streak} {UNIT[h.frequency]}{h.streak === 1 ? '' : 's'}</p>
            <button onClick={() => remove(h._id)} className="text-red-400 cursor-pointer" aria-label="Delete habit">✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}