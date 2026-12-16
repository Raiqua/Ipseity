import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api';

const today = () => new Date().toLocaleDateString('en-CA');
const rupees = (n) => '₹' + Number(n).toLocaleString('en-IN');
const IDEAS = ['Emergency fund', 'Vacation', 'New laptop', 'Education fund', 'Bike or car', 'Wedding'];

function daysLeft(deadline) {
  const ms = new Date(`${deadline}T00:00:00Z`) - new Date(`${today()}T00:00:00Z`);
  const d = Math.round(ms / 86400000);
  if (d < 0) return 'Deadline passed';
  if (d === 0) return 'Due today';
  return `${d} day${d === 1 ? '' : 's'} left`;
}

function GoalCard({ goal, onChange, onError }) {
  const [amount, setAmount] = useState('');

  async function contribute(sign) {
    const value = Number(amount);
    if (!value || value <= 0) return onError('Enter an amount above 0');
    try {
      await api.post(`/goals/${goal._id}/contribute`, { amount: sign * value });
      setAmount('');
      onChange();
    } catch (err) {
      onError(errorMessage(err));
    }
  }

  async function remove() {
    if (!window.confirm(`Delete the goal "${goal.name}"?`)) return;
    try {
      await api.delete(`/goals/${goal._id}`);
      onChange();
    } catch (err) {
      onError(errorMessage(err));
    }
  }

  return (
    <div className="bg-surface rounded-2xl p-4 space-y-3">
      <div className="flex justify-between items-start gap-2">
        <div>
          <p className="font-semibold">{goal.completed ? '🎉 ' : ''}{goal.name}</p>
          {goal.deadline && <p className="text-xs text-muted">{goal.deadline} · {daysLeft(goal.deadline)}</p>}
        </div>
        <button onClick={remove} className="text-red-400 cursor-pointer" aria-label="Delete goal">✕</button>
      </div>

      <div>
        <div className="flex justify-between text-sm">
          <span>{rupees(goal.savedAmount)} of {rupees(goal.targetAmount)}</span>
          <span className={goal.completed ? 'text-mint font-semibold' : 'text-muted'}>{goal.percent}%</span>
        </div>
        <div className="h-2 bg-field rounded mt-1"><div className={`h-2 rounded ${goal.completed ? 'bg-mint' : 'bg-accent'}`} style={{ width: `${goal.percent}%` }} /></div>
      </div>

      <div className="flex gap-2">
        <input className="input" type="number" min="0.01" step="0.01" placeholder="Amount (₹)" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <button onClick={() => contribute(1)} className="px-3 rounded-lg bg-accent font-semibold cursor-pointer whitespace-nowrap">+ Add</button>
        <button onClick={() => contribute(-1)} className="px-3 rounded-lg bg-field text-muted cursor-pointer whitespace-nowrap">− Take out</button>
      </div>
    </div>
  );
}

export default function Goals() {
  const [data, setData] = useState({ goals: [], summary: { total: 0, completed: 0, averagePercent: 0, totalSaved: 0, totalTarget: 0 } });
  const [form, setForm] = useState({ name: '', targetAmount: '', savedAmount: '', deadline: '' });
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const load = useCallback(async () => {
    try {
      const res = await api.get('/goals');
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

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function add(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/goals', form);
      setForm({ name: '', targetAmount: '', savedAmount: '', deadline: '' });
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const { goals, summary } = data;

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      <header className="flex justify-between items-center">
        <Link to="/" className="text-sm text-muted">← Back</Link>
        <h1 className="text-xl font-bold">Savings Goals</h1>
        <span className="w-10" />
      </header>

      {summary.total > 0 && (
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="bg-surface rounded-xl p-3"><p className="text-xs text-muted">Total saved</p><p className="font-bold text-mint">{rupees(summary.totalSaved)}</p></div>
          <div className="bg-surface rounded-xl p-3"><p className="text-xs text-muted">Average progress</p><p className="font-bold text-accent">{summary.averagePercent}%</p></div>
          <div className="bg-surface rounded-xl p-3"><p className="text-xs text-muted">Completed</p><p className="font-bold">{summary.completed}/{summary.total}</p></div>
        </div>
      )}

      <form onSubmit={add} className="bg-surface rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <input className="input col-span-2" name="name" list="goal-ideas" placeholder="Goal, e.g. Emergency fund" maxLength={60} value={form.name} onChange={change} required />
          <input className="input" name="targetAmount" type="number" min="0.01" step="0.01" placeholder="Target (₹)" value={form.targetAmount} onChange={change} required />
          <input className="input" name="savedAmount" type="number" min="0" step="0.01" placeholder="Already saved (₹)" value={form.savedAmount} onChange={change} />
          <label className="col-span-2 text-sm text-muted">Deadline (optional)
            <input className="input mt-1" name="deadline" type="date" value={form.deadline} onChange={change} />
          </label>
        </div>
        <datalist id="goal-ideas">{IDEAS.map((i) => <option key={i} value={i} />)}</datalist>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button className="btn">Add goal</button>
      </form>

      <div className="space-y-3">
        {goals.length === 0 && <p className="text-center text-muted py-6">No goals yet. Add your first one above.</p>}
        {goals.map((g) => <GoalCard key={g._id} goal={g} onChange={load} onError={setError} />)}
      </div>
    </div>
  );
}