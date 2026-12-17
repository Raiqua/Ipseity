import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { errorMessage } from '../api';

const today = () => new Date().toLocaleDateString('en-CA');
const rupees = (n) => '₹' + Number(n).toLocaleString('en-IN');
const monthLabel = (m) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });
const compact = (n) => (Math.abs(n) >= 1e5 ? `${(n / 1e5).toFixed(1)}L` : Math.abs(n) >= 1e3 ? `${Math.round(n / 1e3)}k` : n);

const CATEGORIES = {
  investment: ['Stocks', 'Mutual funds', 'SIP', 'Fixed deposit', 'Gold', 'Other'],
  asset: ['Property', 'Vehicle', 'Jewellery', 'Cash in hand', 'Other'],
};
const COLORS = { Savings: '#3f6b4b', Investments: '#7a2a33', Assets: '#c28a2c' };
const tooltipStyle = { background: '#f6f2e9', border: '1px solid #d9d1c1', borderRadius: 8, color: '#2a1417' };

export default function Wealth() {
  const [data, setData] = useState({ holdings: [], totals: { savings: 0, investments: 0, assets: 0, netWorth: 0 }, history: [] });
  const [form, setForm] = useState({ kind: 'investment', name: '', category: 'Stocks', amount: '', date: today() });
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const load = useCallback(async () => {
    try {
      const res = await api.get('/wealth', { params: { today: today() } });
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
  const changeKind = (kind) => setForm({ ...form, kind, category: CATEGORIES[kind][0] });

  async function add(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/wealth/holdings', form);
      setForm({ ...form, name: '', amount: '' });
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function updateValue(h) {
    const input = window.prompt(`New value of "${h.name}" (₹)`, h.amount);
    if (input === null) return;
    try {
      await api.put(`/wealth/holdings/${h._id}`, { amount: input });
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function remove(h) {
    if (!window.confirm(`Delete "${h.name}"?`)) return;
    try {
      await api.delete(`/wealth/holdings/${h._id}`);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const { holdings, totals, history } = data;
  const growth = history.length ? history[history.length - 1].netWorth - history[0].netWorth : 0;
  const pie = [
    { name: 'Savings', value: Math.max(0, totals.savings) },
    { name: 'Investments', value: totals.investments },
    { name: 'Assets', value: totals.assets },
  ].filter((p) => p.value > 0);

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      <h1 className="text-xl font-bold">Wealth Analytics</h1>

      <div className="bg-surface rounded-2xl p-5">
        <p className="text-sm text-muted">Net worth</p>
        <p className="text-3xl font-bold text-mint">{rupees(totals.netWorth)}</p>
        <p className={`text-sm ${growth < 0 ? 'text-red-400' : 'text-muted'}`}>
          {growth >= 0 ? '▲' : '▼'} {rupees(Math.abs(growth))} over the last 12 months
        </p>
        <p className="text-xs text-muted mt-2">
          Net worth = savings from your income and expense log + investments + assets listed below.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="bg-surface rounded-xl p-3"><p className="text-xs text-muted">Savings</p><p className={`font-bold ${totals.savings < 0 ? 'text-red-400' : 'text-mint'}`}>{rupees(totals.savings)}</p></div>
        <div className="bg-surface rounded-xl p-3"><p className="text-xs text-muted">Investments</p><p className="font-bold text-accent">{rupees(totals.investments)}</p></div>
        <div className="bg-surface rounded-xl p-3"><p className="text-xs text-muted">Assets</p><p className="font-bold text-amber-300">{rupees(totals.assets)}</p></div>
      </div>

      <div className="bg-surface rounded-2xl p-4">
        <h2 className="font-semibold mb-2">Net worth over time</h2>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={history} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="#d9d1c1" vertical={false} />
            <XAxis dataKey="month" tickFormatter={monthLabel} stroke="#7d726b" fontSize={11} interval="preserveStartEnd" />
            <YAxis tickFormatter={compact} stroke="#7d726b" fontSize={11} width={45} />
            <Tooltip contentStyle={tooltipStyle} labelFormatter={monthLabel} formatter={(v) => [rupees(v), 'Net worth']} />
            <Line type="monotone" dataKey="netWorth" stroke="#7a2a33" strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="bg-surface rounded-2xl p-4">
        <h2 className="font-semibold mb-2">Where your wealth is</h2>
        {pie.length === 0 ? (
          <p className="text-sm text-muted">Add income, investments or assets to see the split.</p>
        ) : (
          <div className="flex items-center gap-4">
            <ResponsiveContainer width="50%" height={160}>
              <PieChart>
                <Pie data={pie} dataKey="value" nameKey="name" innerRadius={40} outerRadius={70} stroke="none">
                  {pie.map((p) => <Cell key={p.name} fill={COLORS[p.name]} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => rupees(v)} />
              </PieChart>
            </ResponsiveContainer>
            <ul className="text-sm space-y-1">
              {pie.map((p) => (
                <li key={p.name}><span className="inline-block w-3 h-3 rounded-full mr-2" style={{ background: COLORS[p.name] }} />{p.name} · {Math.round((p.value / pie.reduce((s, x) => s + x.value, 0)) * 100)}%</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <form onSubmit={add} className="bg-surface rounded-2xl p-4 space-y-3">
        <h2 className="font-semibold">Add an investment or asset</h2>
        <div className="flex gap-2">
          {['investment', 'asset'].map((k) => (
            <button type="button" key={k} onClick={() => changeKind(k)}
              className={`flex-1 rounded-lg py-2 capitalize cursor-pointer ${form.kind === k ? 'bg-accent font-semibold' : 'bg-field text-muted'}`}>{k}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input className="input col-span-2" name="name" placeholder="Name, e.g. Nifty 50 index fund" maxLength={60} value={form.name} onChange={change} required />
          <select className="input" name="category" value={form.category} onChange={change}>
            {CATEGORIES[form.kind].map((c) => <option key={c}>{c}</option>)}
          </select>
          <input className="input" name="amount" type="number" min="0.01" step="0.01" placeholder="Current value (₹)" value={form.amount} onChange={change} required />
          <label className="col-span-2 text-sm text-muted">Date you got it
            <input className="input mt-1" name="date" type="date" max={today()} value={form.date} onChange={change} required />
          </label>
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button className="btn">Add {form.kind}</button>
      </form>

      <div className="space-y-2">
        {holdings.length === 0 && <p className="text-center text-muted py-4">No investments or assets yet.</p>}
        {holdings.map((h) => (
          <div key={h._id} className="bg-surface rounded-xl px-4 py-3 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm">{h.name}</p>
              <p className="text-xs text-muted capitalize">{h.kind} · {h.category} · since {h.date}</p>
            </div>
            <p className="font-semibold">{rupees(h.amount)}</p>
            <button onClick={() => updateValue(h)} className="text-xs text-accent cursor-pointer">Update</button>
            <button onClick={() => remove(h)} className="text-red-400 cursor-pointer" aria-label="Delete">✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}
