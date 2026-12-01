import { useEffect, useState } from 'react';
import { Car, Check, Pencil } from 'lucide-react';
import { api, inr, label } from '../lib/api.js';
import { Spinner, useToast } from '../components/Toast.jsx';

const CARS = ['hatchback', 'sedan', 'suv'];
const SERVICES = ['normal', 'deep'];

function PriceCell({ car, service, value, onSaved }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  useEffect(() => setDraft(value), [value]);

  const save = async () => {
    if (Number(draft) === value) return setEditing(false);
    setBusy(true);
    try {
      await api.post('/admin/pricing', { car_type: car, service_type: service, price: Number(draft) });
      toast(`${label(car)} ${service} wash → ${inr(draft)}`);
      onSaved();
      setEditing(false);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!editing) return (
    <button onClick={() => setEditing(true)} className="group flex items-center gap-2 rounded-lg px-3 py-2 text-lg font-bold hover:bg-brand-50">
      {value != null ? inr(value) : '—'} <Pencil className="size-3.5 text-slate-300 group-hover:text-brand-600" />
    </button>
  );
  return (
    <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <span className="text-slate-400">₹</span>
      <input autoFocus type="number" min="1" className="input w-28" value={draft} onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && (setDraft(value), setEditing(false))} />
      <button className="btn-primary px-2.5" disabled={busy}>{busy ? <Spinner className="size-4" /> : <Check className="size-4" />}</button>
    </form>
  );
}

export default function PricingMatrix() {
  const toast = useToast();
  const [prices, setPrices] = useState(null);

  const load = async () => {
    try {
      const { data } = await api.get('/get-pricing');
      setPrices(Object.fromEntries(data.pricing.map((p) => [`${p.car_type}:${p.service_type}`, p.price])));
    } catch (e) { toast(e.message, 'error'); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-6 max-w-3xl">
      <div><h1 className="text-2xl font-bold">Pricing Matrix</h1>
        <p className="text-sm text-slate-500">Click a price to edit. New prices apply to the next checkout; existing bookings keep what they paid.</p></div>
      <div className="card overflow-x-auto">
        {!prices ? <div className="p-10 grid place-items-center text-brand-600"><Spinner className="size-8" /></div> : (
          <table className="w-full">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-5 py-3">Vehicle</th>{SERVICES.map((s) => <th key={s} className="px-5 py-3">{label(s)} wash</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {CARS.map((c) => (
                <tr key={c}>
                  <td className="px-5 py-4 font-semibold"><span className="flex items-center gap-2"><Car className="size-5 text-brand-600" />{label(c)}</span></td>
                  {SERVICES.map((s) => <td key={s} className="px-3 py-2"><PriceCell car={c} service={s} value={prices[`${c}:${s}`]} onSaved={load} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
