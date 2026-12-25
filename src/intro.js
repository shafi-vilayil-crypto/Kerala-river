// The opening for somebody new: three short pictures of the story, then alone or with friends, then a name.
// It runs before anything else has loaded, so the first Next works at once. Whoever has flown here before never sees it.
// The river behind it: pictures at first (style.css, #lobby), then the living one, seen from the same place (main.js).
(() => {
  const root = document.documentElement, LAST = 3, get = (s, k) => { try { return JSON.parse(s.getItem(`ponman.${k}`)); } catch { return null; } };
  const was = get(sessionStorage, 'intro'), known = get(localStorage, 'flown') || get(localStorage, 'teams') || get(localStorage, 'team'), guest = /[?&]t=/.test(location.search);
  const intro = window.intro = {
    step: known || window.tooOld ? LAST + 1 : was?.step ?? 0, mode: was?.mode || '', fresh: !known && !window.tooOld,
    get on() { return this.step <= LAST; },
    go(n, mode = this.mode) {
      this.step = Math.max(0, n === LAST && guest ? (n > this.step ? LAST + 1 : LAST - 1) : n); this.mode = mode; this.show();
      try { sessionStorage.setItem('ponman.intro', JSON.stringify({ step: this.step, mode })); } catch { /* no storage: the story from the start after a reload */ }
      document.dispatchEvent(new Event('intro')); const f = document.querySelector(!this.on ? '#start' : this.step === LAST ? '#ways' : '#next'); if (f && this.on) (f.id === 'ways' ? f.querySelector('button') : f).focus({ preventScroll: true });
    },
    next() { if (!this.on) return false; if (this.step < LAST) this.go(this.step + 1); else this.go(LAST + 1, 'solo'); return true; },
    show() { root.dataset.step = this.on ? this.step : 'name'; root.classList.toggle('intro', this.on); root.classList.toggle('fresh', this.fresh); },
  };
  intro.show();
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-intro]'); if (!b) return; e.preventDefault(); const k = b.dataset.intro;
    if (k === 'next') intro.next(); else if (k === 'back') intro.go(intro.step - 1); else if (k === 'skip') intro.go(LAST); else intro.go(LAST + 1, k);
  });
  document.addEventListener('keydown', (e) => { if (!intro.on || intro.step === LAST || e.repeat) return; if (e.key === 'ArrowRight') intro.next(); else if (e.key === 'ArrowLeft' && intro.step) intro.go(intro.step - 1); });
})();
