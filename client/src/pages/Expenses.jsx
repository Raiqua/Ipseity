import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api';

const CATEGORIES = {
  expense: ['Food', 'Transport', 'Rent', 'Bills', 'Shopping', 'Health', 'Entertainment', 'Education', 'Other'],
  income: ['Salary', 'Pocket money', 'Freelance', 'Gift', 'Other'],
};
const today = () => new Date().toLocaleDateString('en-CA'); // 2026-12-15
const rupees = (n) => '₹' + Number(n).toLocaleString('en-IN');

export default function Expenses() {
  const [month, setMonth] = useState(today().slice(0, 7));
  const [data, setData] = useState({
    transactions: [],
    summary: { income: 0, expense: 0, savings: 0, byCategory: [] },
  });
  const [form, setForm] = useState({ type: 'expense', amount: '', category: 'Food', date: today(), note: '' });
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const load = useCallback(async () => {
    try {
      const res = await api.get('/transactions', { params: { month } });
      setData(res.data);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('token');
        navigate('/login');
      } else setError(errorMessage(err));
    }
  }, [month, navigate]);

  useEffect(() => {
    load();
  }, [load]);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const changeType = (type) => setForm({ ...form, type, category: CATEGORIES[type][0] });

  async function add(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/transactions', form);
      setForm({ ...form, amount: '', note: '' });
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function remove(id) {
    try {
      await api.delete(`/transactions/${id}`);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const { income, expense, savings, byCategory } = data.summary;

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      <header className="flex justify-between items-center">
        <Link to="/" className="text-sm text-muted">← Back</Link>
        <h1 className="text-xl font-bold">Income & Expenses</h1>
        <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="input !w-auto" />
      </header>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="bg-surface rounded-xl p-3"><p className="text-xs text-muted">Income</p><p className="font-bold text-mint">{rupees(income)}</p></div>
        <div className="bg-surface rounded-xl p-3"><p className="text-xs text-muted">Spent</p><p className="font-bold text-amber-300">{rupees(expense)}</p></div>
        <div className="bg-surface rounded-xl p-3"><p className="text-xs text-muted">Saved</p><p className={`font-bold ${savings < 0 ? 'text-red-400' : 'text-accent'}`}>{rupees(savings)}</p></div>
      </div>

      <form onSubmit={add} className="bg-surface rounded-2xl p-4 space-y-3">
        <div className="flex gap-2">
          {['expense', 'income'].map((t) => (
            <button type="button" key={t} onClick={() => changeType(t)}
              className={`flex-1 rounded-lg py-2 capitalize cursor-pointer ${form.type === t ? 'bg-accent font-semibold' : 'bg-field text-muted'}`}>
              {t}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input className="input" name="amount" type="number" min="0.01" step="0.01" placeholder="Amount (₹)" value={form.amount} onChange={change} required />
          <select className="input" name="category" value={form.category} onChange={change}>
            {CATEGORIES[form.type].map((c) => <option key={c}>{c}</option>)}
          </select>
          <input className="input" name="date" type="date" value={form.date} onChange={change} required />
          <input className="input" name="note" placeholder="Note (optional)" maxLength={200} value={form.note} onChange={change} />
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button className="btn">Add {form.type}</button>
      </form>

      {byCategory.length > 0 && (
        <div className="bg-surface rounded-2xl p-4 space-y-2">
          <h2 className="font-semibold">Spending by category</h2>
          {byCategory.map(({ category, total }) => (
            <div key={category}>
              <div className="flex justify-between text-sm"><span>{category}</span><span className="text-muted">{rupees(total)}</span></div>
              <div className="h-2 bg-field rounded"><div className="h-2 bg-accent rounded" style={{ width: `${(total / expense) * 100}%` }} /></div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        {data.transactions.length === 0 && <p className="text-center text-muted py-6">No entries this month yet</p>}
        {data.transactions.map((t) => (
          <div key={t._id} className="bg-surface rounded-xl px-4 py-3 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm">{t.category}{t.note && <span className="text-muted"> — {t.note}</span>}</p>
              <p className="text-xs text-muted">{t.date.slice(0, 10)}</p>
            </div>
            <p className={`font-semibold ${t.type === 'income' ? 'text-mint' : 'text-amber-300'}`}>
              {t.type === 'income' ? '+' : '−'}{rupees(t.amount)}
            </p>
            <button onClick={() => remove(t._id)} className="text-red-400 cursor-pointer" aria-label="Delete entry">✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}