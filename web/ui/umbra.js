// Umbra theme: the pointer spotlight on glass surfaces and the accent picker
// in Quick Settings. Loaded in <head> so the saved accent applies before the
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
    installPicker();
  });
})();
