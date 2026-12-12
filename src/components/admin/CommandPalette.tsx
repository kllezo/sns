import React, { useEffect, useMemo, useRef, useState } from 'react';
import { db } from '../../services/db';
import { useRouter } from '../../context/RouterContext';
import { Search, CornerDownLeft } from 'lucide-react';

interface Cmd { id: string; group: string; label: string; hint?: string; href: string }

const PAGES: [string, string][] = [
  ['Dashboard', '/admin'], ['POS terminal', '/admin/pos'], ['Orders & delivery', '/admin/orders'],
  ['Sales & invoices', '/admin/sales'], ['Products & variants', '/admin/products'], ['New product', '/admin/products/new'],
  ['Categories', '/admin/categories'], ['Brands', '/admin/brands'], ['Inventory register', '/admin/inventory'],
  ['Expiry tracker', '/admin/expiry'], ['Reorder planner', '/admin/reorder'], ['Suppliers', '/admin/suppliers'],
  ['Purchases', '/admin/purchases'], ['Customers & credit', '/admin/customers'], ['Commercial ledger', '/admin/ledger'],
  ['P&L & analytics', '/admin/analytics'], ['Activity log', '/admin/activity'], ['Shipping settings', '/admin/settings/shipping'],
];

export const openCommandPalette = () => window.dispatchEvent(new Event('sns:cmdk'));

export const CommandPalette: React.FC = () => {
  const { navigate } = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQ(''); setIdx(0);
        setOpen((o) => !o);
      } else if (e.key === 'Escape') setOpen(false);
    };
    const onOpen = () => { setQ(''); setIdx(0); setOpen(true); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('sns:cmdk', onOpen);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('sns:cmdk', onOpen); };
  }, []);


  const results = useMemo<Cmd[]>(() => {
    if (!open) return [];
    const term = q.trim().toLowerCase();
    const pages = PAGES.filter(([l]) => !term || l.toLowerCase().includes(term)).map(([label, href]) => ({ id: href, group: 'Go to', label, href }));
    if (term.length < 2) return pages;
    const products: Cmd[] = [];
    db.getHydratedProducts().forEach((p) => p.variants.forEach((v) => {
      if (`${p.name} ${v.variant_name} ${v.sku}`.toLowerCase().includes(term))
        products.push({ id: v.id, group: 'Products', label: `${p.name} · ${v.variant_name}`, hint: `${v.sku} · ${v.inventory?.available_qty ?? 0} in stock`, href: '/admin/inventory' });
    }));
    const customers = db.getCustomers()
      .filter((c) => `${c.full_name} ${c.business_name ?? ''} ${c.phone}`.toLowerCase().includes(term))
      .map((c) => ({ id: c.id, group: 'Customers', label: c.business_name || c.full_name, hint: c.phone, href: '/admin/customers' }));
    const orders = db.getOrders()
      .filter((o) => o.order_number.toLowerCase().includes(term))
      .map((o) => ({ id: o.id, group: 'Orders', label: o.order_number, hint: o.status.replace(/_/g, ' ').toLowerCase(), href: `/admin/orders/${o.id}` }));
    return [...pages, ...products.slice(0, 6), ...customers.slice(0, 5), ...orders.slice(0, 5)];
  }, [open, q]);

  if (!open) return null;

  const go = (c?: Cmd) => { if (!c) return; setOpen(false); navigate(c.href); };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); go(results[idx]); }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/40 flex items-start justify-center pt-[12vh] px-4" onMouseDown={() => setOpen(false)}>
      <div role="dialog" aria-label="Search" className="w-full max-w-lg bg-white rounded-2xl shadow-sm overflow-hidden" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-4 border-b border-slate-100">
          <Search className="w-4 h-4 text-slate-400" />
          <input ref={inputRef} autoFocus value={q} onChange={(e) => { setQ(e.target.value); setIdx(0); }} onKeyDown={onKeyDown}
            placeholder="Jump to a page, SKU, customer or order…" className="flex-1 py-3.5 text-sm outline-none" />
          <kbd className="text-[10px] text-slate-400 border border-slate-200 rounded px-1.5 py-0.5">esc</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto py-1">
          {results.length === 0 && <li className="px-4 py-6 text-center text-xs text-slate-500">No matches.</li>}
          {results.map((c, i) => {
            const header = c.group !== results[i - 1]?.group ? c.group : null;
            return (
              <React.Fragment key={`${c.group}-${c.id}`}>
                {header && <li className="px-4 pt-2 pb-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wide">{header}</li>}
                <li>
                  <button type="button" onMouseEnter={() => setIdx(i)} onClick={() => go(c)}
                    className={`w-full text-left px-4 py-2 flex items-center gap-3 cursor-pointer ${i === idx ? 'bg-slate-100' : ''}`}>
                    <span className="flex-1 min-w-0 truncate text-xs font-medium text-slate-800">{c.label}</span>
                    {c.hint && <span className="text-[11px] text-slate-400 truncate max-w-[45%]">{c.hint}</span>}
                    {i === idx && <CornerDownLeft className="w-3.5 h-3.5 text-slate-400" />}
                  </button>
                </li>
              </React.Fragment>
            );
          })}
        </ul>
      </div>
    </div>
  );
};
