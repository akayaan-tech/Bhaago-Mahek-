/* ================= MAHEK RUN — Controls (Swipe + Keyboard) ================= */
const Controls = (() => {
  let handler = null;
  let sx = 0, sy = 0, active = false, lastEmit = 0;
  const SWIPE_MIN = 24;      // px minimum to count as a swipe
  const EMIT_COOLDOWN = 110; // ms — prevents accidental double movements

  function emit(action) {
    const now = performance.now();
    if (now - lastEmit < EMIT_COOLDOWN) return;
    lastEmit = now;
    if (handler) handler(action);
  }

  function handleSwipe(dx, dy) {
    const adx = Math.abs(dx), ady = Math.abs(dy);
    if (Math.max(adx, ady) < SWIPE_MIN) return;
    if (adx > ady) emit(dx > 0 ? 'right' : 'left');
    else emit(dy < 0 ? 'up' : 'down');
  }

  function init(cb) {
    handler = cb;
    const el = document.getElementById('game-container');

    // --- Touch ---
    el.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      sx = t.clientX; sy = t.clientY; active = true;
    }, { passive: true });
    el.addEventListener('touchmove', (e) => { e.preventDefault(); }, { passive: false });
    el.addEventListener('touchend', (e) => {
      if (!active) return; active = false;
      const t = e.changedTouches[0];
      handleSwipe(t.clientX - sx, t.clientY - sy);
    }, { passive: true });
    el.addEventListener('touchcancel', () => { active = false; }, { passive: true });

    // --- Mouse swipe (desktop testing) ---
    el.addEventListener('mousedown', (e) => { sx = e.clientX; sy = e.clientY; active = true; });
    window.addEventListener('mouseup', (e) => {
      if (!active) return; active = false;
      handleSwipe(e.clientX - sx, e.clientY - sy);
    });

    // --- Keyboard ---
    window.addEventListener('keydown', (e) => {
      const k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') { emit('left'); e.preventDefault(); }
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') { emit('right'); e.preventDefault(); }
      else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') { emit('up'); e.preventDefault(); }
      else if (k === 'ArrowDown' || k === 's' || k === 'S') { emit('down'); e.preventDefault(); }
      else if (k === 'p' || k === 'P' || k === 'Escape') { emit('pause'); }
      else if (k === 'Enter') { emit('confirm'); }
    });
  }

  return { init };
})();
