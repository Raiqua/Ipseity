import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api';

export default function ResetPassword() {
  const { token } = useParams();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (password !== confirm) return setError('Passwords do not match');
    try {
      await api.post('/auth/reset', { token, password });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-surface rounded-2xl p-6 space-y-4">
        <h1 style={{ fontSize: '1.75rem' }}>Set a new password</h1>

        {done ? (
          <>
            <p className="text-sm text-mint">Password changed. You can log in now.</p>
            <Link to="/login" className="btn block text-center">Go to log in</Link>
          </>
        ) : (
          <>
            <input className="input" type="password" placeholder="New password (8+ characters)"
              value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
            <input className="input" type="password" placeholder="Confirm new password"
              value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={8} required />
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button className="btn">Change password</button>
            {error.includes('expired') && (
              <Link to="/forgot" className="block text-center text-sm text-accent">Get a new link</Link>
            )}
          </>
        )}
      </form>
    </div>
  );
}
