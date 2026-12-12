import React, { useMemo, useState } from 'react';
import { db } from '../../services/db';
import { transactionEngine } from '../../services/transactionEngine';
import { useRouter } from '../../context/RouterContext';
import { Copy, Check } from 'lucide-react';

const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const DAY = 86_400_000;
const WINDOW_DAYS = 30;

interface Line {
  variantId: string;
  name: string;
  sku: string;
  onHand: number;
  available: number;
  minAlert: number;
  sold: number;
  perDay: number;
  cover: number;
  suggested: number;
  unitCost: number;
  supplierId: string;
}

export const ReorderPlannerPage: React.FC = () => {
  const { navigate } = useRouter();
  const [leadDays, setLeadDays] = useState(5);
  const [targetDays, setTargetDays] = useState(21);
  const [qtyOverride, setQtyOverride] = useState<Record<string, number>>({});
  const [showAll, setShowAll] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [pickSupplier, setPickSupplier] = useState('');

  const suppliers = db.getSuppliers();
  const supplierName = (id: string) => suppliers.find((s) => s.id === id)?.company_name ?? 'No supplier on record';

  const { lines, windowEnd } = useMemo(() => {
    const movements = db.getMovements();
    // Anchor the window to the latest recorded activity so imported/seeded history still yields velocity.
    const latest = movements.reduce((m, x) => Math.max(m, Date.parse(x.created_at) || 0), 0) || Date.now();
    const start = latest - WINDOW_DAYS * DAY;

    const soldByVariant = new Map<string, number>();
    movements.forEach((m) => {
      if (!m.movement_type.startsWith('SALE') || m.quantity_delta >= 0) return;
      const t = Date.parse(m.created_at);
      if (t < start || t > latest) return;
      soldByVariant.set(m.variant_id, (soldByVariant.get(m.variant_id) ?? 0) - m.quantity_delta);
    });

    // Last supplier each variant was bought from.
    const purchases = db.getPurchases();
    const lastSupplier = new Map<string, { supplier: string; at: number }>();
    db.getPurchaseItems().forEach((pi) => {
      const po = purchases.find((p) => p.id === pi.purchase_id);
      if (!po || po.status === 'CANCELLED') return;
      const at = Date.parse(po.created_at);
      const prev = lastSupplier.get(pi.variant_id);
      if (!prev || at > prev.at) lastSupplier.set(pi.variant_id, { supplier: po.supplier_id, at });
    });

    const result: Line[] = [];
    db.getHydratedProducts().forEach((p) =>
      p.variants.forEach((v) => {
        if (!v.is_active) return;
        const onHand = v.inventory?.on_hand_qty ?? 0;
        const available = v.inventory?.available_qty ?? onHand;
        const sold = soldByVariant.get(v.id) ?? 0;
        const perDay = sold / WINDOW_DAYS;
        const cover = perDay > 0 ? available / perDay : Infinity;
        const byVelocity = Math.ceil(perDay * (leadDays + targetDays) - available);
        const byFloor = available <= v.min_stock_alert ? v.min_stock_alert * 2 - available : 0;
        result.push({
          variantId: v.id,
          name: `${p.name} · ${v.variant_name}`,
          sku: v.sku,
          onHand,
          available,
          minAlert: v.min_stock_alert,
          sold,
          perDay,
          cover,
          suggested: Math.max(0, byVelocity, byFloor),
          unitCost: v.purchase_cost,
          supplierId: lastSupplier.get(v.id)?.supplier ?? '',
        });
      })
    );
    result.sort((a, b) => a.cover - b.cover);
    return { lines: result, windowEnd: latest };
  }, [leadDays, targetDays]);

  const qty = (l: Line) => qtyOverride[l.variantId] ?? l.suggested;
  const visible = showAll ? lines : lines.filter((l) => l.suggested > 0);

  const groups = useMemo(() => {
    const g = new Map<string, Line[]>();
    visible.forEach((l) => g.set(l.supplierId, [...(g.get(l.supplierId) ?? []), l]));
    return [...g.entries()].sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1));
  }, [visible]);

  const totalValue = visible.reduce((s, l) => s + qty(l) * l.unitCost, 0);
  const atRisk = lines.filter((l) => l.cover <= leadDays).length;

  const raisePo = (supplierId: string, items: Line[]) => {
    const toOrder = items.filter((l) => qty(l) > 0);
    if (!supplierId || toOrder.length === 0) return;
    try {
      const po = transactionEngine.processPurchase({
        supplier_id: supplierId,
        items: toOrder.map((l) => ({ variant_id: l.variantId, quantity: qty(l), received_quantity: 0, unit_cost: l.unitCost })),
        notes: `Raised from reorder planner (lead ${leadDays}d, cover ${targetDays}d)`,
      });
      setNotice(`${po.purchase_number} raised with ${supplierName(supplierId)} for ${toOrder.length} item(s).`);
      setQtyOverride({});
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Could not raise purchase order.');
    }
  };

  const copyDraft = async (supplierId: string, items: Line[]) => {
    const body = items
      .filter((l) => qty(l) > 0)
      .map((l, i) => `${i + 1}. ${l.name} (${l.sku}) — ${qty(l)} units`)
      .join('\n');
    await navigator.clipboard?.writeText(`Order request — SNS Foods\nSupplier: ${supplierName(supplierId)}\n\n${body}`);
    setCopied(supplierId);
    setTimeout(() => setCopied(null), 1500);
  };

  const exportCsv = () => {
    const rows = [['Supplier', 'SKU', 'Item', 'On hand', 'Available', `Sold ${WINDOW_DAYS}d`, 'Days of cover', 'Order qty', 'Unit cost', 'Line value']];
    visible.forEach((l) =>
      rows.push([supplierName(l.supplierId), l.sku, l.name, `${l.onHand}`, `${l.available}`, `${l.sold}`,
        Number.isFinite(l.cover) ? l.cover.toFixed(1) : '', `${qty(l)}`, `${l.unitCost}`, `${qty(l) * l.unitCost}`])
    );
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `reorder-plan-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const coverTone = (c: number) =>
    c <= leadDays ? 'text-rose-600' : c <= leadDays + 7 ? 'text-amber-600' : 'text-slate-600';

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Reorder planner</h1>
          <p className="text-xs text-slate-500 mt-1">
            Based on sales from the {WINDOW_DAYS} days ending {new Date(windowEnd).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}. Quantities are editable before you raise a PO.
          </p>
        </div>
        <button type="button" onClick={exportCsv} className="self-start px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer">
           Export CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-500">
          Supplier lead time (days)
          <input type="number" min={0} value={leadDays} onChange={(e) => setLeadDays(Math.max(0, +e.target.value))} className="mt-1 w-full text-base font-bold text-slate-900 outline-none" />
        </label>
        <label className="bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-500">
          Stock to hold after arrival (days)
          <input type="number" min={1} value={targetDays} onChange={(e) => setTargetDays(Math.max(1, +e.target.value))} className="mt-1 w-full text-base font-bold text-slate-900 outline-none" />
        </label>
        <div className="bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-500">
          Runs out before restock
          <div className="mt-1 text-base font-bold text-rose-600">{atRisk} SKU{atRisk === 1 ? '' : 's'}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-500">
          Planned order value
          <div className="mt-1 text-base font-bold text-slate-900">{inr(totalValue)}</div>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl px-3 py-2">
          <span>{notice}</span>
          <button type="button" onClick={() => navigate('/admin/purchases')} className="font-semibold underline cursor-pointer">View purchases</button>
        </div>
      )}

      <label className="flex items-center gap-2 text-xs text-slate-600">
        <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
        Show SKUs that don't need reordering
      </label>

      {groups.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          Nothing needs reordering at these settings.
        </div>
      )}

      {groups.map(([supplierId, items]) => {
        const value = items.reduce((s, l) => s + qty(l) * l.unitCost, 0);
        return (
          <section key={supplierId || 'none'} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <header className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">{supplierName(supplierId)}</h2>
                <p className="text-[11px] text-slate-500">{items.length} SKU{items.length === 1 ? '' : 's'} · {inr(value)}</p>
              </div>
              {!supplierId && (
                <div className="flex gap-2">
                  <select value={pickSupplier} onChange={(e) => setPickSupplier(e.target.value)} className="px-2 py-1.5 rounded-lg border border-slate-200 text-[11px] bg-white">
                    <option value="">Choose supplier…</option>
                    {suppliers.filter((x) => x.is_active).map((x) => <option key={x.id} value={x.id}>{x.company_name}</option>)}
                  </select>
                  <button type="button" disabled={!pickSupplier || value <= 0} onClick={() => raisePo(pickSupplier, items)} className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1 cursor-pointer">
                     Raise PO
                  </button>
                </div>
              )}
              {supplierId && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => copyDraft(supplierId, items)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1 cursor-pointer">
                    {copied === supplierId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy for WhatsApp
                  </button>
                  <button type="button" disabled={value <= 0} onClick={() => raisePo(supplierId, items)} className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1 cursor-pointer">
                     Raise PO
                  </button>
                </div>
              )}
            </header>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="text-slate-500 text-left">
                  <tr className="[&>th]:px-4 [&>th]:py-2 [&>th]:font-medium">
                    <th>Item</th><th className="text-right">Available</th><th className="text-right">Sold {WINDOW_DAYS}d</th><th className="text-right">Cover</th><th className="text-right">Order qty</th><th className="text-right">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((l) => (
                    <tr key={l.variantId} className="border-t border-slate-100 [&>td]:px-4 [&>td]:py-2">
                      <td className="min-w-[200px]"><div className="font-semibold text-slate-800">{l.name}</div><div className="text-[10px] text-slate-400 font-mono">{l.sku}</div></td>
                      <td className="text-right tabular-nums">{l.available}<span className="text-slate-400"> / min {l.minAlert}</span></td>
                      <td className="text-right tabular-nums">{l.sold}</td>
                      <td className={`text-right tabular-nums font-semibold ${coverTone(l.cover)}`}>{Number.isFinite(l.cover) ? `${l.cover.toFixed(0)}d` : 'no sales'}</td>
                      <td className="text-right">
                        <input type="number" min={0} value={qty(l)} onChange={(e) => setQtyOverride((o) => ({ ...o, [l.variantId]: Math.max(0, +e.target.value) }))}
                          className="w-20 text-right border border-slate-200 rounded-lg px-2 py-1 tabular-nums" />
                      </td>
                      <td className="text-right tabular-nums">{inr(qty(l) * l.unitCost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
};
