import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api';

export default function Auth() {
  const [isRegister, setIsRegister] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.post(isRegister ? '/auth/register' : '/auth/login', form);
      localStorage.setItem('token', data.token);
      navigate('/');
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="px-6 py-5">
        <span className="text-xl font-semibold tracking-tight text-accent">Ipseity</span>
      </header>

      <main className="flex-1 grid md:grid-cols-2 gap-10 items-center max-w-5xl w-full mx-auto px-6 pb-12">
        <section>
          <h1 style={{ fontSize: 'clamp(2.25rem, 6vw, 3.75rem)', lineHeight: 1.05 }}>
            Smarter
            <br />
            <span className="text-muted">money</span> habits,
            <br />
            clearer <span className="text-muted">wealth</span>.
          </h1>
          <p className="mt-5 text-muted max-w-md">
            Track expenses, build daily saving habits, reach your goals and watch your net worth grow, all in one place.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2 text-sm">
            {['Expense tracker', 'Habit streaks', 'Savings goals', 'Net worth charts'].map((t) => (
              <li key={t} className="px-3 py-1 rounded-full border border-[#cfc6b4] text-accent">{t}</li>
            ))}
          </ul>
        </section>

        <form onSubmit={submit} className="bg-surface rounded-2xl p-6 space-y-4 w-full max-w-sm md:justify-self-end">
          <h2 className="text-xl font-light tracking-tight">{isRegister ? 'Create your account' : 'Welcome back'}</h2>

          {isRegister && (
            <input className="input" name="name" placeholder="Name" value={form.name} onChange={change} required />
          )}
          <input className="input" name="email" type="email" placeholder="Email" value={form.email} onChange={change} required />
          <input className="input" name="password" type="password" placeholder="Password" value={form.password} onChange={change} minLength={isRegister ? 8 : undefined} required />

          {!isRegister && (
            <div className="text-right -mt-2">
              <Link to="/forgot" className="text-sm text-accent hover:underline">Forgot password?</Link>
            </div>
          )}

          {error && <p className="text-sm text-red-400">{error}</p>}

          <button className="btn">{isRegister ? 'Create account' : 'Log in'}</button>

          <button type="button" className="w-full text-sm text-muted cursor-pointer"
            onClick={() => { setIsRegister(!isRegister); setError(''); }}>
            {isRegister ? 'Already have an account? Log in' : 'New here? Create an account'}
          </button>
        </form>
      </main>
    </div>
  );
}
