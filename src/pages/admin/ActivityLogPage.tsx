import React, { useMemo, useState } from 'react';
import { db } from '../../services/db';
import { useRouter } from '../../context/RouterContext';
import { Search } from 'lucide-react';

type Kind = 'STOCK' | 'SALE' | 'ORDER' | 'PURCHASE';
interface Entry { id: string; at: string; kind: Kind; title: string; detail: string; by?: string; href?: string; amount?: number }

const KIND_LABEL: Record<Kind, string> = { STOCK: 'Stock', SALE: 'Sales', ORDER: 'Orders', PURCHASE: 'Purchases' };
const KIND_DOT: Record<Kind, string> = { STOCK: 'bg-sky-500', SALE: 'bg-emerald-500', ORDER: 'bg-amber-500', PURCHASE: 'bg-violet-500' };
const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const ACRONYMS = new Set(['UPI', 'COD', 'POS', 'GST', 'NEFT']);
const human = (s: string) =>
  s.split('_').map((w, i) => (ACRONYMS.has(w) ? w : i === 0 ? w[0] + w.slice(1).toLowerCase() : w.toLowerCase())).join(' ');

export const ActivityLogPage: React.FC = () => {
  const { navigate } = useRouter();
  const [kinds, setKinds] = useState<Set<Kind>>(new Set(['STOCK', 'SALE', 'ORDER', 'PURCHASE']));
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(100);

  const entries = useMemo(() => {
    const st = db.getState();
    const who = (id?: string) => (id ? st.profiles.find((p) => p.id === id)?.full_name : undefined);
    const variantName = (id: string) => {
      const v = db.getHydratedVariant(id);
      return v ? `${v.product.name} · ${v.variant_name}` : id;
    };
    const supplier = (id: string) => st.suppliers.find((s) => s.id === id)?.company_name ?? 'Supplier';
    const customer = (id?: string) => (id ? st.customers.find((c) => c.id === id)?.full_name : undefined);

    const out: Entry[] = [];
    db.getMovements().forEach((m) =>
      out.push({
        id: m.id, at: m.created_at, kind: 'STOCK', by: who(m.created_by),
        title: `${m.quantity_delta > 0 ? '+' : ''}${m.quantity_delta} ${variantName(m.variant_id)}`,
        detail: [human(m.movement_type), m.reason].filter(Boolean).join(' — '),
      })
    );
    st.sales.forEach((s) =>
      out.push({
        id: s.id, at: s.created_at, kind: 'SALE', by: who(s.processed_by), amount: s.total_amount, href: '/admin/sales',
        title: `${s.sale_number} · ${human(s.channel)}`,
        detail: [customer(s.customer_id) ?? 'Walk-in', human(s.payment_method), human(s.payment_status)].join(' · '),
      })
    );
    st.orders.forEach((o) =>
      out.push({
        id: o.id, at: o.updated_at ?? o.created_at, kind: 'ORDER', amount: o.total_amount, href: `/admin/orders/${o.id}`,
        title: `${o.order_number} · ${human(o.status)}`,
        detail: [customer(o.customer_id), human(o.payment_method)].filter(Boolean).join(' · '),
      })
    );
    st.purchases.forEach((p) =>
      out.push({
        id: p.id, at: p.created_at, kind: 'PURCHASE', by: who(p.received_by), amount: p.total_amount, href: '/admin/purchases',
        title: `${p.purchase_number} · ${human(p.status)}`,
        detail: [supplier(p.supplier_id), p.notes].filter(Boolean).join(' — '),
      })
    );
    return out.sort((a, b) => b.at.localeCompare(a.at));
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return entries.filter((e) => kinds.has(e.kind) && (!term || `${e.title} ${e.detail} ${e.by ?? ''}`.toLowerCase().includes(term)));
  }, [entries, kinds, q]);

  const shown = filtered.slice(0, limit);
  const byDay = shown.reduce<Record<string, Entry[]>>((acc, e) => {
    const d = new Date(e.at).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    (acc[d] ??= []).push(e);
    return acc;
  }, {});

  const toggle = (k: Kind) => setKinds((s) => {
    const n = new Set(s);
    if (n.has(k)) n.delete(k); else n.add(k);
    return n;
  });

  const exportCsv = () => {
    const rows = [['Time', 'Type', 'Event', 'Detail', 'By', 'Amount']].concat(
      filtered.map((e) => [e.at, KIND_LABEL[e.kind], e.title, e.detail, e.by ?? '', e.amount?.toString() ?? ''])
    );
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `activity-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Activity log</h1>
          <p className="text-xs text-slate-500 mt-1">Every stock movement, sale, order and purchase, newest first.</p>
        </div>
        <button type="button" onClick={exportCsv} className="self-start px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer">
           Export {filtered.length} rows
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search SKU, invoice, person…" className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl outline-none focus:border-slate-400" />
        </div>
        {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
          <button key={k} type="button" onClick={() => toggle(k)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border flex items-center gap-1.5 cursor-pointer ${kinds.has(k) ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-500 border-slate-200'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${KIND_DOT[k]}`} /> {KIND_LABEL[k]}
          </button>
        ))}
      </div>

      {Object.entries(byDay).map(([day, list]) => (
        <section key={day}>
          <h2 className="text-[11px] font-semibold text-slate-500 mb-2">{day}</h2>
          <ol className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {list.map((e) => (
              <li key={`${e.kind}-${e.id}`}>
                <button type="button" disabled={!e.href} onClick={() => e.href && navigate(e.href)}
                  className="w-full text-left px-4 py-2.5 flex items-start gap-3 enabled:hover:bg-slate-50 enabled:cursor-pointer">
                  <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${KIND_DOT[e.kind]}`} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-xs font-semibold text-slate-800 truncate">{e.title}</span>
                    <span className="block text-[11px] text-slate-500 truncate">{e.detail}{e.by ? ` · ${e.by}` : ''}</span>
                  </span>
                  <span className="text-right shrink-0">
                    {e.amount !== undefined && <span className="block text-xs font-semibold tabular-nums text-slate-800">{inr(e.amount)}</span>}
                    <span className="block text-[10px] text-slate-400 tabular-nums">{new Date(e.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      ))}

      {filtered.length === 0 && <p className="text-sm text-slate-500 text-center py-10">No activity matches.</p>}
      {filtered.length > limit && (
        <button type="button" onClick={() => setLimit((l) => l + 100)} className="w-full py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer">
          Show 100 more ({filtered.length - limit} left)
        </button>
      )}
    </div>
  );
};
