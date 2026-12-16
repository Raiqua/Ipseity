import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
    <div className="min-h-screen flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-surface rounded-2xl p-6 space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-accent">Ipseity</h1>
          <p className="text-sm text-muted">Financial Habit Builder & Wealth Growth Tracker</p>
        </div>

        {isRegister && (
          <input className="input" name="name" placeholder="Name" value={form.name} onChange={change} required />
        )}
        <input className="input" name="email" type="email" placeholder="Email" value={form.email} onChange={change} required />
        <input className="input" name="password" type="password" placeholder="Password" value={form.password} onChange={change} minLength={isRegister ? 8 : undefined} required />

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button className="btn">{isRegister ? 'Create account' : 'Log in'}</button>

        <button type="button" className="w-full text-sm text-muted cursor-pointer"
          onClick={() => { setIsRegister(!isRegister); setError(''); }}>
          {isRegister ? 'Already have an account? Log in' : 'New here? Create an account'}
        </button>
      </form>
    </div>
  );
}