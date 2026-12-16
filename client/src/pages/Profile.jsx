import { useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import api, { errorMessage } from '../api';
import Avatar from '../Avatar';

// Crop to a square and shrink so the photo stays small (about 15 KB)
async function resizeToJpeg(file, size = 200) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  canvas.getContext('2d').drawImage(
    bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size
  );
  return canvas.toDataURL('image/jpeg', 0.85);
}

export default function Profile() {
  const [user, setUser] = useState(null);
  const [message, setMessage] = useState('');
  const [photoMessage, setPhotoMessage] = useState('');
  const { setUser: setHeaderUser } = useOutletContext();
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/auth/me')
      .then(({ data }) => setUser(data))
      .catch((err) => {
        if (err.response?.status === 401) {
          localStorage.removeItem('token');
          navigate('/login');
        } else setMessage(errorMessage(err));
      });
  }, [navigate]);

  const change = (e) => setUser({ ...user, [e.target.name]: e.target.value });

  async function save(e) {
    e.preventDefault();
    try {
      const { data } = await api.put('/auth/me', user);
      setUser((prev) => ({ ...prev, ...data }));
      setMessage('Profile saved');
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  async function saveAvatar(avatar) {
    try {
      const { data } = await api.put('/auth/me/avatar', { avatar });
      setUser((prev) => ({ ...prev, avatar: data.avatar }));
      setHeaderUser(data);
      setPhotoMessage(avatar ? 'Photo updated' : 'Photo removed');
    } catch (err) {
      setPhotoMessage(errorMessage(err));
    }
  }

  async function choosePhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024)
      return setPhotoMessage('Choose an image smaller than 5 MB');

    let avatar;
    try {
      avatar = await resizeToJpeg(file);
    } catch {
      return setPhotoMessage('Could not read that image');
    }
    saveAvatar(avatar);
  }

  if (!user) return <p className="p-6 text-muted">{message || 'Loading...'}</p>;

  return (
    <div className="max-w-lg mx-auto p-4 space-y-4">
      <div className="bg-surface rounded-2xl p-6 flex items-center gap-4">
        <Avatar user={user} size={72} />
        <div className="space-y-2">
          <div className="flex gap-2">
            <label className="px-4 py-2 rounded-lg bg-accent text-sm font-semibold cursor-pointer">
              Upload photo
              <input type="file" accept="image/*" className="hidden" onChange={choosePhoto} />
            </label>
            {user.avatar && (
              <button onClick={() => saveAvatar('')} className="px-4 py-2 rounded-lg bg-field text-muted text-sm cursor-pointer">Remove</button>
            )}
          </div>
          {photoMessage && <p className="text-sm text-mint">{photoMessage}</p>}
        </div>
      </div>

      <form onSubmit={save} className="bg-surface rounded-2xl p-6 space-y-3">
        <h1 className="font-semibold">Edit profile</h1>
        <p className="text-sm text-muted">{user.name} · {user.email}</p>
        <label className="block text-sm text-muted">Occupation
          <input className="input mt-1" name="occupation" placeholder="Student" value={user.occupation} onChange={change} />
        </label>
        <label className="block text-sm text-muted">Monthly income (₹)
          <input className="input mt-1" name="monthlyIncome" type="number" min="0" value={user.monthlyIncome} onChange={change} />
        </label>
        <label className="block text-sm text-muted">Main financial goal
          <input className="input mt-1" name="financialGoal" placeholder="Build an emergency fund" value={user.financialGoal} onChange={change} />
        </label>
        <button className="btn">Save profile</button>
        {message && <p className="text-sm text-mint">{message}</p>}
      </form>
    </div>
  );
}