import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api';

const today = () => new Date().toLocaleDateString('en-CA');
const rupees = (n) => '₹' + Number(n).toLocaleString('en-IN');

function insight({ income, expense, savings, byCategory }) {
  if (!income && !expense) return 'Add your income and expenses to unlock insights.';
  if (!income) return 'You have logged spending but no income this month. Add your income to see your savings rate.';
  const rate = Math.round((savings / income) * 100);
  const top = byCategory[0];
  if (rate >= 20) return `Great job! You saved ${rate}% of your income this month.`;
  if (rate > 0) return `You saved ${rate}% of your income. Aim for 20%${top ? `, starting with ${top.category}, your biggest expense` : ''}.`;
  return `You spent more than you earned this month${top ? `. ${top.category} is your biggest expense` : ''}.`;
}

export default function Dashboard() {
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([
      api.get('/auth/me'),
      api.get('/transactions', { params: { month: today().slice(0, 7) } }),
      api.get('/habits', { params: { today: today() } }),
      api.get('/goals'),
      api.get('/wealth', { params: { today: today() } }),
    ])
      .then(([me, tx, habits, goals, wealth]) =>
        setD({ me: me.data, tx: tx.data, habits: habits.data, goals: goals.data, wealth: wealth.data }))
      .catch((err) => {
        if (err.response?.status === 401) {
          localStorage.removeItem('token');
          navigate('/login');
        } else setError(errorMessage(err));
      });
  }, [navigate]);

  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!d) return <p className="p-6 text-muted">Loading...</p>;

  const { income, expense, savings, byCategory } = d.tx.summary;
  const { totals, history } = d.wealth;
  const change = history.length > 1 ? history[history.length - 1].netWorth - history[history.length - 2].netWorth : 0;

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      <h1 className="text-xl font-bold">Hi, {d.me.name} </h1>

      <Link to="/wealth" className="block bg-surface rounded-2xl p-5">
        <p className="text-sm text-muted">Net worth</p>
        <p className="text-3xl font-bold text-mint">{rupees(totals.netWorth)}</p>
        <p className={`text-sm ${change < 0 ? 'text-red-400' : 'text-muted'}`}>
          {change >= 0 ? '▲' : '▼'} {rupees(Math.abs(change))} vs last month
        </p>
      </Link>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="bg-surface rounded-xl p-3"><p className="text-xs text-muted">Income</p><p className="font-bold text-mint">{rupees(income)}</p></div>
        <div className="bg-surface rounded-xl p-3"><p className="text-xs text-muted">Spent</p><p className="font-bold text-amber-300">{rupees(expense)}</p></div>
        <div className="bg-surface rounded-xl p-3"><p className="text-xs text-muted">Saved</p><p className={`font-bold ${savings < 0 ? 'text-red-400' : 'text-accent'}`}>{rupees(savings)}</p></div>
      </div>
      <p className="text-xs text-muted text-center -mt-2">This month</p>

      <div className="grid grid-cols-2 gap-3">
        <Link to="/habits" className="bg-surface rounded-xl p-4">
          <p className="text-xs text-muted">Habits done</p>
          <p className="text-xl font-bold">{d.habits.summary.done}/{d.habits.summary.total}</p>
          <p className="text-xs text-muted">{d.habits.summary.rate}% this period</p>
        </Link>
        <Link to="/goals" className="bg-surface rounded-xl p-4">
          <p className="text-xs text-muted">Goal progress</p>
          <p className="text-xl font-bold">{d.goals.summary.averagePercent}%</p>
          <p className="text-xs text-muted">{d.goals.summary.completed}/{d.goals.summary.total} goals complete</p>
        </Link>
      </div>

      <div className="bg-surface rounded-xl p-4 border-l-4 border-accent">
        <p className="text-sm text-muted"> Insight</p>
        <p>{insight(d.tx.summary)}</p>
        {d.me.financialGoal && <p className="text-xs text-muted mt-2">Your goal: {d.me.financialGoal}</p>}
      </div>
    </div>
  );
}