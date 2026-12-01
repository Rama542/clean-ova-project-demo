import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { ClipboardList, IndianRupee, LogOut, Sparkles, Users } from 'lucide-react';
import { api, getToken, setToken } from './lib/api.js';
import { Spinner, useToast } from './components/Toast.jsx';
import BookingsDispatch from './pages/BookingsDispatch.jsx';
import PricingMatrix from './pages/PricingMatrix.jsx';
import StaffManagement from './pages/StaffManagement.jsx';

const NAV = [
  { to: '/bookings', label: 'Dispatch', icon: ClipboardList },
  { to: '/pricing', label: 'Pricing', icon: IndianRupee },
  { to: '/staff', label: 'Staff & Areas', icon: Users },
];

function Login({ onLogin }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const signIn = async ({ credential }) => {
    setBusy(true);
    try {
      const { data } = await api.post('/auth/google', { id_token: credential, role: 'admin' });
      setToken(data.token);
      onLogin(data.user);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="min-h-screen grid place-items-center bg-gradient-to-br from-brand-50 via-white to-sky-50 p-4">
      <div className="card w-full max-w-sm p-8 text-center">
        <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-brand-600 text-white"><Sparkles /></div>
        <h1 className="text-2xl font-bold">Cleanova Admin</h1>
        <p className="mt-1 mb-6 text-sm text-slate-500">Sign in with your authorised Google account</p>
        <div className="flex justify-center">
          {busy ? <Spinner className="size-8 text-brand-600" />
            : <GoogleLogin onSuccess={signIn} onError={() => toast('Google sign-in was cancelled', 'error')} shape="pill" />}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(() => (getToken() ? JSON.parse(localStorage.getItem('cleanova_admin_user') || 'null') : null));

  useEffect(() => {
    const out = () => setUser(null);
    window.addEventListener('cleanova:logout', out);
    return () => window.removeEventListener('cleanova:logout', out);
  }, []);

  const login = (u) => { localStorage.setItem('cleanova_admin_user', JSON.stringify(u)); setUser(u); };
  const logout = () => { setToken(null); localStorage.removeItem('cleanova_admin_user'); setUser(null); };

  if (!user) return <Login onLogin={login} />;

  return (
    <div className="min-h-screen md:flex">
      <aside className="md:w-60 md:min-h-screen bg-ink text-slate-300 flex md:flex-col">
        <div className="hidden md:flex items-center gap-2 px-5 py-5 text-white font-bold text-lg">
          <span className="grid size-8 place-items-center rounded-lg bg-brand-600"><Sparkles className="size-4" /></span> Cleanova
        </div>
        <nav className="flex md:flex-col flex-1 gap-1 p-2 md:px-3 overflow-x-auto">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap ${isActive ? 'bg-white/10 text-white' : 'hover:bg-white/5'}`}>
              <Icon className="size-4" /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 md:border-t border-white/10">
          <p className="hidden md:block truncate text-xs text-slate-400 mb-2 px-2">{user.email}</p>
          <button onClick={logout} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-white/5">
            <LogOut className="size-4" /> <span className="hidden md:inline">Sign out</span>
          </button>
        </div>
      </aside>
      <main className="flex-1 p-4 md:p-8 min-w-0">
        <Routes>
          <Route path="/bookings" element={<BookingsDispatch />} />
          <Route path="/pricing" element={<PricingMatrix />} />
          <Route path="/staff" element={<StaffManagement />} />
          <Route path="*" element={<Navigate to="/bookings" replace />} />
        </Routes>
      </main>
    </div>
  );
}
