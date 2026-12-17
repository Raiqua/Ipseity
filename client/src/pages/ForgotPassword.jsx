import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/forgot', { email });
      setMessage(data.message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-surface rounded-2xl p-6 space-y-4">
        <h1 style={{ fontSize: '1.75rem' }}>Forgot password?</h1>
        <p className="text-sm text-muted">Enter your email and we will send you a link to set a new password.</p>

        {message ? (
          <p className="text-sm text-mint">{message} Check your spam folder too.</p>
        ) : (
          <>
            <input className="input" type="email" placeholder="Email" value={email}
              onChange={(e) => setEmail(e.target.value)} required />
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button className="btn" disabled={busy}>{busy ? 'Sending...' : 'Send reset link'}</button>
          </>
        )}

        <Link to="/login" className="block text-center text-sm text-muted">Back to log in</Link>
      </form>
    </div>
  );
}
