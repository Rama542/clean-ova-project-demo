import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Camera, MapPin, RefreshCw, Search, UserPlus, X } from 'lucide-react';
import { api, inr, label } from '../lib/api.js';
import { Spinner, useToast } from '../components/Toast.jsx';

const STATUSES = ['', 'pending', 'assigned', 'in_progress', 'completed', 'cancelled'];
const BADGE = {
  pending: 'bg-amber-100 text-amber-800', assigned: 'bg-sky-100 text-sky-800', in_progress: 'bg-violet-100 text-violet-800',
  completed: 'bg-emerald-100 text-emerald-800', cancelled: 'bg-slate-200 text-slate-600',
};

function Stat({ title, value, tone }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{title}</p>
      <p className={`mt-1 text-2xl font-bold ${tone || ''}`}>{value}</p>
    </div>
  );
}

function AssignModal({ booking, staff, onClose, onAssigned }) {
  const toast = useToast();
  const [staffId, setStaffId] = useState(booking.staff_id || '');
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState('');
  const active = staff.filter((s) => s.status === 'active');

  const assign = async () => {
    setBusy(true);
    setConflict('');
    try {
      const { data } = await api.post('/admin/assign-staff', { booking_id: booking.id, staff_id: Number(staffId) });
      toast(`${booking.booking_code} assigned to ${data.staff_name}`);
      onAssigned();
    } catch (e) {
      if (e.response?.status === 409) setConflict(e.message);
      else toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="card w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-bold">Assign staff</h3>
            <p className="text-sm text-slate-500">{booking.booking_code} · {booking.booking_date} at {booking.time_slot}</p>
          </div>
          <button onClick={onClose} className="btn-ghost p-1"><X className="size-5" /></button>
        </div>
        <select className="input mt-5" value={staffId} onChange={(e) => { setStaffId(e.target.value); setConflict(''); }}>
          <option value="">Select a staff member…</option>
          {active.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.phone}</option>)}
        </select>
        {conflict && (
          <div role="alert" className="mt-4 flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="size-5 shrink-0" />
            <div><p className="font-semibold">Double-booking prevented</p><p>{conflict}</p></div>
          </div>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={!staffId || busy} onClick={assign}>{busy && <Spinner className="size-4" />} Assign</button>
        </div>
      </div>
    </div>
  );
}

function PhotoGrid({ title, urls }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">{title}</p>
      {urls?.length ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {urls.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" className="aspect-square w-full rounded-lg object-cover bg-slate-100" /></a>)}
        </div>
      ) : <p className="text-sm text-slate-400">Not uploaded yet</p>}
    </div>
  );
}

function PhotosModal({ booking, onClose }) {
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="card w-full max-w-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between"><h3 className="text-lg font-bold">Inspection · {booking.booking_code}</h3>
          <button onClick={onClose} className="btn-ghost p-1"><X className="size-5" /></button></div>
        <PhotoGrid title="Before" urls={booking.before_photos} />
        <PhotoGrid title="After" urls={booking.after_photos} />
        {booking.staff_remarks && <p className="text-sm"><span className="font-semibold">Remarks: </span>{booking.staff_remarks}</p>}
      </div>
    </div>
  );
}

export default function BookingsDispatch() {
  const toast = useToast();
  const [status, setStatus] = useState('pending');
  const [date, setDate] = useState('');
  const [q, setQ] = useState('');
  const [bookings, setBookings] = useState([]);
  const [staff, setStaff] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(null);
  const [viewing, setViewing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [b, s, st] = await Promise.all([
        api.get('/admin/bookings', { params: { status: status || undefined, date: date || undefined, q: q || undefined } }),
        api.get('/admin/staff'), api.get('/admin/stats'),
      ]);
      setBookings(b.data.bookings);
      setStaff(s.data.staff);
      setStats(st.data.stats);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [status, date, q, toast]);

  useEffect(() => { const t = setTimeout(load, q ? 300 : 0); return () => clearTimeout(t); }, [load, q]);
  useEffect(() => { const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]); // live board

  const cancel = async (b) => {
    if (!window.confirm(`Cancel ${b.booking_code}? Refund must be issued from the Razorpay dashboard.`)) return;
    try { await api.post('/admin/cancel-booking', { booking_id: b.id }); toast(`${b.booking_code} cancelled`); load(); }
    catch (e) { toast(e.message, 'error'); }
  };

  const empty = useMemo(() => !loading && bookings.length === 0, [loading, bookings]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Live Dispatch</h1><p className="text-sm text-slate-500">Assign paid bookings to field staff. Auto-refreshes every 30s.</p></div>
        <button className="btn-ghost" onClick={load} disabled={loading}><RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
      </div>

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Stat title="Awaiting dispatch" value={stats.pending} tone={stats.pending ? 'text-amber-600' : ''} />
          <Stat title="Assigned" value={stats.assigned} />
          <Stat title="In progress" value={stats.in_progress} />
          <Stat title="Completed today" value={stats.completed_today} tone="text-emerald-600" />
          <Stat title="Today's revenue" value={inr(stats.revenue_today)} />
        </div>
      )}

      <div className="card p-3 flex flex-wrap gap-2 items-center">
        <div className="flex gap-1 overflow-x-auto">
          {STATUSES.map((s) => (
            <button key={s || 'all'} onClick={() => setStatus(s)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap ${status === s ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              {s ? label(s) : 'All'}
            </button>
          ))}
        </div>
        <input type="date" className="input w-auto ml-auto" value={date} onChange={(e) => setDate(e.target.value)} />
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
          <input className="input pl-9" placeholder="Booking ID, name, phone, pincode" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>{['Booking', 'Customer', 'Vehicle', 'Slot', 'Amount', 'Status', 'Staff', ''].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {bookings.map((b) => (
              <tr key={b.id} className="hover:bg-slate-50/60 align-top">
                <td className="px-4 py-3 font-semibold">{b.booking_code}
                  <p className="flex items-center gap-1 font-normal text-xs text-slate-500 max-w-56 truncate" title={b.address}><MapPin className="size-3" />{b.pincode} · {b.address}</p></td>
                <td className="px-4 py-3">{b.customer_name || '—'}<p className="text-xs text-slate-500">{b.customer_phone}</p></td>
                <td className="px-4 py-3">{label(b.car_type)}<p className="text-xs text-slate-500">{label(b.service_type)} wash</p></td>
                <td className="px-4 py-3 whitespace-nowrap">{b.booking_date}<p className="text-xs text-slate-500">{b.time_slot}</p></td>
                <td className="px-4 py-3">{inr(b.total_amount)}</td>
                <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${BADGE[b.job_status]}`}>{label(b.job_status)}</span></td>
                <td className="px-4 py-3">{b.staff_name || <span className="text-slate-400">Unassigned</span>}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    {['pending', 'assigned'].includes(b.job_status) && <>
                      <button className="btn-primary px-3 py-1.5" onClick={() => setAssigning(b)}><UserPlus className="size-4" />{b.staff_id ? 'Reassign' : 'Assign'}</button>
                      <button className="btn-ghost px-2 py-1.5 text-red-600" onClick={() => cancel(b)} title="Cancel booking"><X className="size-4" /></button>
                    </>}
                    {(b.before_photos || b.after_photos) && <button className="btn-ghost px-3 py-1.5" onClick={() => setViewing(b)}><Camera className="size-4" />Photos</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && bookings.length === 0 && <div className="p-10 grid place-items-center text-brand-600"><Spinner className="size-8" /></div>}
        {empty && <p className="p-10 text-center text-slate-500">No bookings match these filters.</p>}
      </div>

      {assigning && <AssignModal booking={assigning} staff={staff} onClose={() => setAssigning(null)} onAssigned={() => { setAssigning(null); load(); }} />}
      {viewing && <PhotosModal booking={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
