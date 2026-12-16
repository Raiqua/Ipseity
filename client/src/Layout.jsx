import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import api from './api';
import Avatar from './Avatar';

const links = [
  ['/', 'Dashboard'],
  ['/expenses', 'Expenses'],
  ['/habits', 'Habits'],
  ['/goals', 'Goals'],
  ['/wealth', 'Wealth'],
  ['/feedback', 'Feedback'],
];

export default function Layout() {
  const [user, setUser] = useState(null);
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/auth/me')
      .then(({ data }) => setUser(data))
      .catch(() => {});
  }, []);

  // Close the dropdown when you click elsewhere or press Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!menuRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function logout() {
    localStorage.removeItem('token');
    navigate('/login');
  }

  const items = user?.role === 'admin' ? [...links, ['/admin', 'Admin']] : links;

  return (
    <div>
      <header className="bg-surface sticky top-0 z-30 flex items-center">
        <Link to="/" className="font-bold text-accent text-xl px-4 shrink-0">Ipseity</Link>

        <nav className="flex-1 overflow-x-auto">
          <div className="flex w-max ml-auto px-2">
            {items.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/'}
                className={({ isActive }) =>
                  `px-3 py-3 text-sm whitespace-nowrap border-b-2 ${isActive ? 'text-accent border-accent' : 'text-muted border-transparent'}`}>
                {label}
              </NavLink>
            ))}
          </div>
        </nav>

        <div className="pl-2 pr-3 shrink-0 relative" ref={menuRef}>
          <button onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open}
            aria-label="Profile menu" className="rounded-full cursor-pointer block ring-2 ring-transparent hover:ring-accent/40">
            <Avatar user={user} />
          </button>

          {open && (
            <div role="menu" className="absolute right-3 mt-2 w-56 bg-surface rounded-xl py-1 z-40"
              style={{ boxShadow: '0 10px 25px rgb(15 23 42 / 0.15)' }}>
              <div className="px-4 py-3 border-b border-slate-200">
                <p className="font-semibold truncate">{user?.name}</p>
                <p className="text-xs text-muted truncate">{user?.email}</p>
              </div>
              <Link role="menuitem" to="/profile" onClick={() => setOpen(false)}
                className="block px-4 py-2 text-sm hover:bg-field">Edit profile</Link>
              <button role="menuitem" onClick={logout}
                className="w-full text-left px-4 py-2 text-sm hover:bg-field cursor-pointer">Log out</button>
            </div>
          )}
        </div>
      </header>

      <Outlet context={{ user, setUser }} />
    </div>
  );
}