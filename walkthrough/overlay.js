// Injected into every page during recording: cursor, click ripple, highlight box + callout, title cards, smooth scroll.
(() => {
  if (window.__tour) return;
  const css = `
#__t_cursor{position:fixed;left:0;top:0;width:24px;height:24px;margin:-12px 0 0 -12px;border-radius:50%;
  background:rgba(245,158,11,.30);border:2.5px solid #fff;box-shadow:0 1px 8px rgba(0,0,0,.5);
  z-index:2147483647;pointer-events:none;transition-property:transform;transition-timing-function:cubic-bezier(.4,0,.2,1)}
.__t_ripple{position:fixed;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;border:3px solid #f59e0b;
  z-index:2147483646;pointer-events:none;animation:__t_r .7s ease-out forwards}
@keyframes __t_r{to{transform:scale(4.2);opacity:0}}
#__t_hl{position:fixed;border:3px solid #f59e0b;border-radius:12px;box-shadow:0 0 0 9999px rgba(15,23,42,.42);
  z-index:2147483640;pointer-events:none;opacity:0;transition:opacity .3s, left .35s, top .35s, width .35s, height .35s}
#__t_label{position:fixed;background:#0f172a;color:#fff;font:600 16px/1.35 Inter,system-ui,sans-serif;padding:9px 14px;
  border-radius:10px;border:1.5px solid #f59e0b;z-index:2147483642;pointer-events:none;max-width:340px;opacity:0;transition:opacity .3s}
#__t_svg{position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:2147483641;pointer-events:none}
#__t_card{position:fixed;inset:0;background:#0c0a09;color:#fafaf9;z-index:2147483645;display:flex;align-items:center;
  justify-content:center;flex-direction:column;text-align:center;padding:80px;opacity:0;transition:opacity .6s;pointer-events:none;
  font-family:Inter,system-ui,sans-serif}
#__t_card h1{font:600 64px/1.1 'Playfair Display',Georgia,serif;margin:0 0 22px;letter-spacing:-.01em}
#__t_card p{font-size:24px;line-height:1.55;color:#d6d3d1;max-width:900px;margin:6px 0}
#__t_card .k{font-size:15px;color:#f59e0b;font-weight:600;letter-spacing:.08em;text-transform:uppercase;margin-bottom:18px}
`;
  const el = (id, tag = 'div') => {
    let e = document.getElementById(id);
    if (!e) {
      e = document.createElement(tag);
      e.id = id;
      document.documentElement.appendChild(e);
    }
    return e;
  };
  const ensure = () => {
    if (!document.getElementById('__t_css')) {
      const s = document.createElement('style');
      s.id = '__t_css';
      s.textContent = css;
      document.documentElement.appendChild(s);
    }
  };
  const svgNS = 'http://www.w3.org/2000/svg';
  window.__tour = {
    move(x, y, ms) {
      ensure();
      const c = el('__t_cursor');
      c.style.display = 'block';
      c.style.transitionDuration = `${ms}ms`;
      c.style.transform = `translate(${x}px, ${y}px)`;
    },
    place(x, y) {
      this.move(x, y, 0);
    },
    hideCursor() {
      ensure();
      el('__t_cursor').style.display = 'none';
    },
    ripple(x, y) {
      ensure();
      const r = document.createElement('div');
      r.className = '__t_ripple';
      r.style.left = `${x}px`;
      r.style.top = `${y}px`;
      document.documentElement.appendChild(r);
      setTimeout(() => r.remove(), 800);
    },
    highlight(rect, label) {
      ensure();
      const pad = 8;
      const hl = el('__t_hl');
      const L = rect.x - pad, T = rect.y - pad, W = rect.width + pad * 2, H = rect.height + pad * 2;
      Object.assign(hl.style, { left: `${L}px`, top: `${T}px`, width: `${W}px`, height: `${H}px`, opacity: '1' });
      const lab = el('__t_label');
      const svg = el('__t_svg', 'div');
      svg.innerHTML = '';
      if (!label) {
        lab.style.opacity = '0';
        return;
      }
      lab.textContent = label;
      lab.style.opacity = '1';
      const vw = innerWidth, vh = innerHeight;
      const lw = Math.min(340, lab.offsetWidth || 260), lh = lab.offsetHeight || 40;
      // Prefer right, then left, then below, then above.
      let lx, ly, ax, ay;
      if (L + W + 60 + lw < vw) { lx = L + W + 56; ly = Math.max(16, Math.min(vh - lh - 16, T + H / 2 - lh / 2)); ax = L + W; ay = T + H / 2; }
      else if (L - 60 - lw > 0) { lx = L - 56 - lw; ly = Math.max(16, Math.min(vh - lh - 16, T + H / 2 - lh / 2)); ax = L; ay = T + H / 2; }
      else if (T + H + 60 + lh < vh) { lx = Math.max(16, Math.min(vw - lw - 16, L + W / 2 - lw / 2)); ly = T + H + 48; ax = L + W / 2; ay = T + H; }
      else { lx = Math.max(16, Math.min(vw - lw - 16, L + W / 2 - lw / 2)); ly = Math.max(16, T - 48 - lh); ax = L + W / 2; ay = T; }
      lab.style.left = `${lx}px`;
      lab.style.top = `${ly}px`;
      const bx = ax < lx ? lx : ax > lx + lw ? lx + lw : lx + lw / 2;
      const by = ay < ly ? ly : ay > ly + lh ? ly + lh : ly + lh / 2;
      const s = document.createElementNS(svgNS, 'svg');
      s.setAttribute('width', vw);
      s.setAttribute('height', vh);
      s.innerHTML = `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="6 5"/>
        <circle cx="${ax}" cy="${ay}" r="5" fill="#f59e0b"/>`;
      svg.appendChild(s);
    },
    clear() {
      ensure();
      el('__t_hl').style.opacity = '0';
      el('__t_label').style.opacity = '0';
      el('__t_svg', 'div').innerHTML = '';
    },
    card(html) {
      ensure();
      const c = el('__t_card');
      c.innerHTML = html;
      c.style.opacity = '1';
    },
    hideCard() {
      ensure();
      el('__t_card').style.opacity = '0';
    },
    scrollTo(y, ms) {
      return new Promise((res) => {
        const start = scrollY, t0 = performance.now();
        const step = (now) => {
          const u = Math.min(1, (now - t0) / ms);
          const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
          scrollTo(0, start + (y - start) * e);
          if (u < 1) requestAnimationFrame(step); else res();
        };
        requestAnimationFrame(step);
      });
    },
  };
})();
