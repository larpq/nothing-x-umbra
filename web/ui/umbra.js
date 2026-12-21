// Umbra theme: the pointer effects (spotlight, liquid lens, magnetic buttons,
// gliding selection thumbs) and the accent picker in Quick Settings. Loaded in <head> so the saved accent applies before the
// first paint. The look itself is in styles.umbra.css.

(function umbra() {
  const ACCENT_KEY = 'umbra.accent';
  const ACCENTS = ['white', 'ice', 'violet', 'rose', 'mint', 'amber'];
  const root = document.documentElement;

  function applyAccent(id) {
    const accent = ACCENTS.includes(id) ? id : 'white';
    if (accent === 'white') delete root.dataset.accent;
    else root.dataset.accent = accent;
    for (const sw of document.querySelectorAll('.u-swatch')) {
      const on = sw.dataset.accent === accent;
      sw.classList.toggle('on', on);
      sw.setAttribute('aria-checked', String(on));
    }
  }

  let saved = 'white';
  try { saved = localStorage.getItem(ACCENT_KEY) || 'white'; } catch {}
  applyAccent(saved);

  // A soft light that follows the cursor across whichever glass surface it's on.
  const SPOT = '.panel, .qs-tile, .segmented, .bass-track, .group, .bud-card, .dual-list, .qs-list, .eq-curve, .option-icon, .qs-find-btn';
  let spotEls = [];
  function clearSpots() {
    for (const el of spotEls) {
      el.style.removeProperty('--mx');
      el.style.removeProperty('--my');
    }
    spotEls = [];
  }

  function installSpotlight() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    window.addEventListener('pointermove', (e) => {
      const next = [];
      // The innermost surface and the panel behind it both light up.
      for (let el = e.target.closest?.(SPOT); el; el = el.parentElement?.closest(SPOT)) next.push(el);
      for (const el of spotEls) if (!next.includes(el)) {
        el.style.removeProperty('--mx');
        el.style.removeProperty('--my');
      }
      for (const el of next) {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${e.clientX - r.left}px`);
        el.style.setProperty('--my', `${e.clientY - r.top}px`);
      }
      spotEls = next;
    }, { passive: true });
    document.addEventListener('pointerleave', clearSpots);
    window.addEventListener('blur', clearSpots);
  }


  // ---- Liquid motion (ported from Umbra's fx.ts) ----------------------------

  // Groups where one glass lens flows to whichever item is hovered.
  const LENS_GROUP = '.header-actions, .battery, .options, .segmented, .qs-list, .dual-list, .group';
  const LENS_ITEM = '.icon-btn, .bud.clickable, .option, .segment, .qs-list-row, .dual-row:not(.locked), .group-row';
  // Buttons that lean toward the cursor and spring back.
  const MAGNET = '.icon-btn, .option-icon, .bass-toggle, .u-swatch, .qs-find-btn, .qs-icon';
  const PULL = 0.22;
  const MAX = 5; // px
  // Selection thumbs that glide between choices instead of jumping.
  const THUMB_GROUP = '.segmented';
  const THUMB_ITEM = '.segment[aria-checked="true"]';

  let lensGroup = null;
  let magEl = null;
  const motionOff = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function layer(group, cls) {
    let el = group.querySelector(`:scope > .${cls}`);
    if (!el) {
      el = document.createElement('div');
      el.className = cls;
      el.setAttribute('aria-hidden', 'true');
      if (getComputedStyle(group).position === 'static') group.style.position = 'relative';
      group.prepend(el);
    }
    return el;
  }

  // Place a lens or thumb over `item`; it appears in place the first time,
  // then flows from item to item.
  function place(el, group, item) {
    const gr = group.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    const first = !el.classList.contains('on');
    if (first) el.style.transition = 'none';
    el.style.transform = `translate(${r.left - gr.left - group.clientLeft + group.scrollLeft}px, ${r.top - gr.top - group.clientTop + group.scrollTop}px)`;
    el.style.width = `${r.width}px`;
    el.style.height = `${r.height}px`;
    el.style.borderRadius = getComputedStyle(item).borderRadius;
    if (first) {
      void el.offsetWidth;
      el.style.transition = '';
    }
    el.classList.add('on');
  }

  function hideLens(group) {
    group?.querySelector(':scope > .u-lens')?.classList.remove('on');
  }

  function onPointerLiquid(e) {
    const t = e.target;
    if (!t?.closest || motionOff()) return;

    const g = t.closest(LENS_GROUP);
    const item = g ? t.closest(LENS_ITEM) : null;
    if (lensGroup && lensGroup !== g) hideLens(lensGroup);
    lensGroup = g;
    if (g && item && g.contains(item) && !item.disabled) place(layer(g, 'u-lens'), g, item);
    else hideLens(g);

    const m = t.closest(MAGNET);
    if (magEl && magEl !== m) magEl.style.translate = '';
    magEl = m;
    if (m && !m.disabled && !m.closest(':disabled')) {
      const r = m.getBoundingClientRect();
      const dx = Math.max(-MAX, Math.min(MAX, (e.clientX - (r.left + r.width / 2)) * PULL));
      const dy = Math.max(-MAX, Math.min(MAX, (e.clientY - (r.top + r.height / 2)) * PULL));
      m.style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`;
    }
  }

  function releaseLiquid() {
    if (magEl) magEl.style.translate = '';
    magEl = null;
    hideLens(lensGroup);
    lensGroup = null;
  }

  // Keep every selection thumb on its checked choice. Runs after any change
  // to the controls, since the pages re-render them as the earbuds report.
  let thumbFrame = 0;
  function syncThumbs() {
    thumbFrame = 0;
    for (const g of document.querySelectorAll(THUMB_GROUP)) {
      const item = g.querySelector(THUMB_ITEM);
      const visible = item && g.offsetParent !== null;
      if (!visible) {
        g.querySelector(':scope > .u-thumb')?.classList.remove('on');
        continue;
      }
      place(layer(g, 'u-thumb'), g, item);
    }
  }
  function queueThumbs() {
    if (!thumbFrame) thumbFrame = requestAnimationFrame(syncThumbs);
  }

  function installLiquid() {
    window.addEventListener('pointermove', onPointerLiquid, { passive: true });
    document.addEventListener('pointerleave', releaseLiquid);
    window.addEventListener('blur', releaseLiquid);
    new MutationObserver((records) => {
      // Ignore our own layers moving, or the observer would feed itself.
      if (records.every((r) => r.target.classList?.contains('u-thumb') || r.target.classList?.contains('u-lens'))) return;
      queueThumbs();
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-checked', 'hidden', 'class'] });
    window.addEventListener('resize', queueThumbs);
    queueThumbs();
  }

  function installPicker() {
    const swatches = document.querySelector('.u-swatches');
    if (!swatches) return;
    swatches.addEventListener('click', (e) => {
      const sw = e.target.closest('.u-swatch');
      if (!sw) return;
      applyAccent(sw.dataset.accent);
      try { localStorage.setItem(ACCENT_KEY, sw.dataset.accent); } catch {}
    });
    applyAccent(root.dataset.accent || 'white');
  }

  document.addEventListener('DOMContentLoaded', () => {
    installSpotlight();
    installLiquid();
    installPicker();
  });
})();
