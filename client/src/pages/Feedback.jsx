import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../api';

export default function Feedback() {
  const [form, setForm] = useState({ type: 'feedback', message: '' });
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/feedback/mine');
      setItems(res.data);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setSent(false);
    try {
      await api.post('/feedback', form);
      setForm({ ...form, message: '' });
      setSent(true);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      <h1 className="text-xl font-bold">Feedback & Complaints</h1>

      <form onSubmit={submit} className="bg-surface rounded-2xl p-4 space-y-3">
        <div className="flex gap-2">
          {['feedback', 'complaint'].map((t) => (
            <button type="button" key={t} onClick={() => setForm({ ...form, type: t })}
              className={`flex-1 rounded-lg py-2 capitalize cursor-pointer ${form.type === t ? 'bg-accent font-semibold' : 'bg-field text-muted'}`}>{t}</button>
          ))}
        </div>
        <textarea className="input" rows={4} maxLength={1000} placeholder="Tell us what you think, or what went wrong..."
          value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required />
        {error && <p className="text-sm text-red-400">{error}</p>}
        {sent && <p className="text-sm text-mint">Thank you! We received it.</p>}
        <button className="btn">Send</button>
      </form>

      <div className="space-y-2">
        {items.map((f) => (
          <div key={f._id} className="bg-surface rounded-xl p-4 space-y-1">
            <div className="flex justify-between text-xs text-muted">
              <span className="capitalize">{f.type} · {f.createdAt.slice(0, 10)}</span>
              <span className={f.status === 'resolved' ? 'text-mint' : 'text-amber-300'}>{f.status}</span>
            </div>
            <p className="text-sm whitespace-pre-wrap">{f.message}</p>
            {f.reply && <p className="text-sm border-l-2 border-accent pl-3 text-muted">Reply: {f.reply}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}