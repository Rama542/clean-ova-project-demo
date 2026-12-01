import { useEffect, useState } from 'react';
import { MapPinned, Plus, UserCheck, UserX } from 'lucide-react';
import { api } from '../lib/api.js';
import { Spinner, useToast } from '../components/Toast.jsx';

function Toggle({ on, onChange, disabled }) {
  return (
    <button role="switch" aria-checked={on} disabled={disabled} onClick={onChange}
      className={`relative h-6 w-11 rounded-full transition ${on ? 'bg-emerald-500' : 'bg-slate-300'} disabled:opacity-50`}>
      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition ${on ? 'left-5.5' : 'left-0.5'}`} />
    </button>
  );
}

export default function StaffManagement() {
  const toast = useToast();
  const [staff, setStaff] = useState(null);
  const [areas, setAreas] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const [area, setArea] = useState({ pincode: '', area_name: '' });
  const [busy, setBusy] = useState('');

  const load = async () => {
    try {
      const [s, a] = await Promise.all([api.get('/admin/staff'), api.get('/admin/service-areas')]);
      setStaff(s.data.staff);
      setAreas(a.data.areas);
    } catch (e) { toast(e.message, 'error'); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (key, fn, msg) => {
    setBusy(key);
    try { await fn(); if (msg) toast(msg); await load(); return true; }
    catch (e) { toast(e.message, 'error'); return false; }
    finally { setBusy(''); }
  };

  const addStaff = async (e) => {
    e.preventDefault();
    if (await run('add', () => api.post('/admin/staff', form), `${form.name} added — they can now sign in to the Staff app with ${form.email}`))
      setForm({ name: '', email: '', phone: '' });
  };
  const toggle = (s) => {
    const status = s.status === 'active' ? 'inactive' : 'active';
    run(`s${s.id}`, () => api.post('/admin/staff/toggle', { staff_id: s.id, status }), `${s.name} is now ${status}`);
  };
  const saveArea = async (e) => {
    e.preventDefault();
    if (await run('area', () => api.post('/admin/service-areas', area), `${area.pincode} ${area.area_name} saved`)) setArea({ pincode: '', area_name: '' });
  };
  const toggleArea = (a) => run(`a${a.id}`, () => api.post('/admin/service-areas', { ...a, is_active: !a.is_active }));

  const active = staff?.filter((s) => s.status === 'active').length ?? 0;

  return (
    <div className="space-y-8 max-w-5xl">
      <div><h1 className="text-2xl font-bold">Staff & Service Areas</h1>
        <p className="text-sm text-slate-500">Each active staff member adds one booking per 30-minute slot. {staff && <b>{active} active now.</b>}</p></div>

      <form onSubmit={addStaff} className="card p-4 grid gap-3 sm:grid-cols-[1fr_1.3fr_1fr_auto]">
        <input className="input" placeholder="Full name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className="input" type="email" placeholder="Google account email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input className="input" placeholder="Phone (10 digits)" required pattern="\+?\d{10,13}" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <button className="btn-primary" disabled={busy === 'add'}>{busy === 'add' ? <Spinner className="size-4" /> : <Plus className="size-4" />} Add staff</button>
      </form>

      <div className="card overflow-x-auto">
        {!staff ? <div className="p-10 grid place-items-center text-brand-600"><Spinner className="size-8" /></div> : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>{['Name', 'Google email', 'Phone', 'Jobs done', 'Active'].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staff.map((s) => (
                <tr key={s.id} className={s.status === 'inactive' ? 'text-slate-400' : ''}>
                  <td className="px-4 py-3 font-semibold flex items-center gap-2">
                    {s.status === 'active' ? <UserCheck className="size-4 text-emerald-600" /> : <UserX className="size-4" />}{s.name}</td>
                  <td className="px-4 py-3">{s.email}</td>
                  <td className="px-4 py-3">{s.phone}</td>
                  <td className="px-4 py-3">{s.jobs_completed}</td>
                  <td className="px-4 py-3"><Toggle on={s.status === 'active'} disabled={busy === `s${s.id}`} onChange={() => toggle(s)} /></td>
                </tr>
              ))}
              {staff.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-slate-500">No staff yet. Add your first team member above — customers can't book until at least one staff is active.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      <div>
        <h2 className="text-lg font-bold flex items-center gap-2 mb-3"><MapPinned className="size-5 text-brand-600" /> Serviceable pincodes</h2>
        <form onSubmit={saveArea} className="card p-4 grid gap-3 sm:grid-cols-[160px_1fr_auto] mb-3">
          <input className="input" placeholder="Pincode" required pattern="\d{6}" maxLength={6} value={area.pincode} onChange={(e) => setArea({ ...area, pincode: e.target.value })} />
          <input className="input" placeholder="Area name" required value={area.area_name} onChange={(e) => setArea({ ...area, area_name: e.target.value })} />
          <button className="btn-primary" disabled={busy === 'area'}><Plus className="size-4" /> Add area</button>
        </form>
        <div className="flex flex-wrap gap-2">
          {areas.map((a) => (
            <div key={a.id} className={`card flex items-center gap-3 px-3 py-2 text-sm ${a.is_active ? '' : 'opacity-60'}`}>
              <span><b>{a.pincode}</b> · {a.area_name}</span>
              <Toggle on={!!a.is_active} disabled={busy === `a${a.id}`} onChange={() => toggleArea(a)} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
