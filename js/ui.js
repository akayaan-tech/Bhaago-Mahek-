/* ================= MAHEK RUN — UI (Screens, HUD, Settings) ================= */
const UI = (() => {
  const $ = (id) => document.getElementById(id);
  let cb = {};
  let toastTimer = null;

  const show = (el) => el && el.classList.remove('hidden');
  const hide = (el) => el && el.classList.add('hidden');

  function init(callbacks) {
    cb = callbacks;

    const bind = (id, fn) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('click', (e) => {
        e.preventDefault();
        AudioSys.init();            // unlock audio on user gesture
        AudioSys.sfx.button();
        fn();
      });
    };
    bind('play-btn', () => cb.onPlay());
    bind('pause-btn', () => cb.onPause());
    bind('resume-btn', () => cb.onResume());
    bind('restart-btn', () => cb.onRestart());
    bind('again-btn', () => cb.onRestart());
    bind('home-btn', () => cb.onHome());

    // --- Sound sliders (start + pause screens, kept in sync) ---
    const pairs = [
      ['music-vol', 'music'], ['voice-vol', 'voice'], ['sfx-vol', 'sfx'],
      ['p-music-vol', 'music'], ['p-voice-vol', 'voice'], ['p-sfx-vol', 'sfx']
    ];
    const s = AudioSys.getSettings();
    pairs.forEach(([id, key]) => {
      const el = $(id);
      if (!el) return;
      el.value = Math.round(s[key] * 100);
      el.addEventListener('input', () => {
        const v = el.value / 100;
        AudioSys.setVolumes({ [key]: v });
        pairs.forEach(([id2, k2]) => { if (k2 === key && id2 !== id) { const e2 = $(id2); if (e2) e2.value = el.value; } });
      });
    });
  }

  function showStart(best) {
    $('best-score-start').textContent = best;
    show($('start-screen')); hide($('hud')); hide($('pause-screen')); hide($('gameover-screen'));
  }
  function showHUD() {
    hide($('start-screen')); hide($('pause-screen')); hide($('gameover-screen')); show($('hud'));
  }
  function showPause() { show($('pause-screen')); }
  function hidePause() { hide($('pause-screen')); }
  function showGameOver(score, best, coins, isNewBest) {
    $('final-score').textContent = score;
    $('final-best').textContent = best;
    $('final-coins').textContent = coins;
    $('new-best-badge').style.display = isNewBest ? 'block' : 'none';
    hide($('hud')); hide($('pause-screen')); show($('gameover-screen'));
  }
  function updateHUD(score, coins) {
    $('score-value').textContent = score;
    $('coin-value').textContent = coins;
  }
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    show(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => hide(t), 2200);
  }

  return { init, showStart, showHUD, showPause, hidePause, showGameOver, updateHUD, toast };
})();
