/* ================= MAHEK RUN — Audio System =================
   - Procedural background music (Web Audio, seamless loop)
   - Synthesized sound effects
   - Dynamic Hindi voice commentary (ONE consistent AI voice, MP3 clips)
   ================================================================ */
const AudioSys = (() => {
  let ctx = null, masterGain = null, musicGain = null, sfxGain = null;
  let noiseBuffer = null;
  let musicOn = false, musicTimer = null, nextNoteTime = 0, step = 0;

  let settings = { music: 0.4, voice: 0.9, sfx: 0.8 };
  try {
    const s = JSON.parse(localStorage.getItem('mahekRunSettings') || 'null');
    if (s) settings = Object.assign(settings, s);
  } catch (e) {}

  /* ---- Voice clips (all spoken by the SAME female voice) ---- */
  const VOICE_SRC = {
    bg1: 'assets/audio/commentary-01.mp3',
    bg2: 'assets/audio/commentary-02.mp3',
    jump: 'assets/audio/jump.mp3',
    collision: 'assets/audio/collision.mp3',
    highscore: 'assets/audio/highscore.mp3',
    gameover: 'assets/audio/gameover.mp3'
  };
  const BG_KEYS = ['bg1', 'bg2'];
  let voiceEl = null, voicePlaying = false, lastBg = -1, bgTimer = null, voiceCooldownUntil = 0;

  /* ================= Core ================= */
  function init() {
    if (ctx) { resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    masterGain = ctx.createGain(); masterGain.gain.value = 1; masterGain.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.connect(masterGain);
    sfxGain = ctx.createGain(); sfxGain.connect(masterGain);
    const len = ctx.sampleRate;
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    applyVolumes();
  }
  function resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }
  function applyVolumes() {
    if (!ctx) return;
    musicGain.gain.setTargetAtTime(settings.music * 0.5, ctx.currentTime, 0.05);
    sfxGain.gain.setTargetAtTime(settings.sfx, ctx.currentTime, 0.05);
    if (voiceEl) voiceEl.volume = settings.voice;
  }
  function setVolumes(v) {
    settings = Object.assign(settings, v);
    try { localStorage.setItem('mahekRunSettings', JSON.stringify(settings)); } catch (e) {}
    applyVolumes();
  }
  function getSettings() { return Object.assign({}, settings); }

  /* ================= Background Music (procedural loop) ================= */
  const BPM = 126, SPB = 60 / BPM / 4; // 16th-note duration
  const CHORDS = [
    { root: 36 }, // C
    { root: 43 }, // G
    { root: 45 }, // Am
    { root: 41 }  // F
  ];
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
  // Melody pattern (32 steps = 2 bars), index into PENTA, -1 = rest
  const MELODY = [0,-1,2,-1, 4,-1,2,-1, 0,-1,2,-1, 4,2,0,-1,
                  0,-1,2,-1, 4,-1,7,-1, 9,7,4,2, 0,-1,-1,-1];
  const BASS_STEPS = [0, 3, 6, 8, 11, 14];
  const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function kick(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.85, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g); g.connect(musicGain); o.start(t); o.stop(t + 0.15);
  }
  function hat(t, vol) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    src.connect(f); f.connect(g); g.connect(musicGain); src.start(t); src.stop(t + 0.05);
  }
  function clap(t) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    src.connect(f); f.connect(g); g.connect(musicGain); src.start(t); src.stop(t + 0.13);
  }
  function bassNote(freq, t, dur) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = freq;
    f.type = 'lowpass'; f.frequency.value = 520;
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(f); f.connect(g); g.connect(musicGain); o.start(t); o.stop(t + dur + 0.02);
  }
  function pluck(freq, t) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'square'; o.frequency.value = freq;
    f.type = 'lowpass'; f.frequency.value = 2400;
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(f); f.connect(g); g.connect(musicGain); o.start(t); o.stop(t + 0.2);
  }
  function scheduleStep(s, t) {
    const chord = CHORDS[Math.floor(s / 16) % 4];
    const st16 = s % 16;
    if (st16 % 4 === 0) kick(t);
    if (st16 % 4 === 2) hat(t, 0.05); else if (st16 % 2 === 1) hat(t, 0.018);
    if (st16 === 4 || st16 === 12) clap(t);
    if (BASS_STEPS.indexOf(st16) !== -1) {
      const oct = (st16 === 6 || st16 === 14) ? 12 : 0;
      bassNote(mf(chord.root + oct), t, SPB * 2);
    }
    const mIdx = MELODY[s % 32];
    if (mIdx >= 0) pluck(mf(chord.root + 36 + PENTA[mIdx]), t);
  }
  function startMusic() {
    if (!ctx || musicOn) return;
    musicOn = true; step = 0; nextNoteTime = ctx.currentTime + 0.06;
    musicTimer = setInterval(() => {
      while (nextNoteTime < ctx.currentTime + 0.15) {
        scheduleStep(step, nextNoteTime);
        nextNoteTime += SPB; step++;
      }
    }, 30);
  }
  function stopMusic() {
    musicOn = false;
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  /* ================= Sound Effects ================= */
  function tone(freqA, freqB, dur, type, vol, when) {
    if (!ctx) return;
    const t = ctx.currentTime + (when || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freqA, t);
    if (freqB) o.frequency.exponentialRampToValueAtTime(Math.max(freqB, 1), t + dur);
    g.gain.setValueAtTime(vol || 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(sfxGain); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, filterType, freqA, freqB, when) {
    if (!ctx) return;
    const t = ctx.currentTime + (when || 0);
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = filterType || 'lowpass';
    f.frequency.setValueAtTime(freqA || 1000, t);
    if (freqB) f.frequency.exponentialRampToValueAtTime(freqB, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(sfxGain); src.start(t); src.stop(t + dur + 0.02);
  }
  const sfx = {
    jump() { tone(320, 720, 0.18, 'sine', 0.35); },
    land() { tone(160, 60, 0.12, 'sine', 0.4); noise(0.06, 0.15, 'lowpass', 800); },
    slide() { noise(0.35, 0.25, 'bandpass', 900, 300); },
    coin() { tone(1318, 0, 0.08, 'sine', 0.3); tone(1975, 0, 0.18, 'sine', 0.3, 0.07); },
    collision() { noise(0.3, 0.5, 'lowpass', 3000, 200); tone(220, 40, 0.4, 'square', 0.3); tone(110, 30, 0.5, 'sine', 0.5, 0.05); },
    nearmiss() { noise(0.25, 0.3, 'bandpass', 400, 2400); },
    gameover() { tone(392, 0, 0.2, 'triangle', 0.35); tone(330, 0, 0.2, 'triangle', 0.35, 0.18); tone(262, 0, 0.35, 'triangle', 0.35, 0.36); },
    button() { tone(700, 900, 0.07, 'square', 0.15); },
    footstep(alt) { noise(0.05, alt ? 0.10 : 0.13, 'lowpass', alt ? 600 : 750); }
  };

  /* ================= Voice Commentary ================= */
  function voiceBusyNow() { return voiceEl && !voiceEl.paused && !voiceEl.ended; }
  function playVoice(key, priority) {
    const src = VOICE_SRC[key];
    if (!src) return;
    if (voiceBusyNow() && !priority) return;                 // never overlap clips
    if (Date.now() < voiceCooldownUntil && !priority) return; // cooldown between clips
    if (voiceEl) { try { voiceEl.pause(); } catch (e) {} voiceEl = null; }
    voiceEl = new Audio(src);
    voiceEl.volume = settings.voice;
    voiceEl.onended = () => { voicePlaying = false; voiceCooldownUntil = Date.now() + 700; };
    voiceEl.onerror = () => { voicePlaying = false; };
    voicePlaying = true;
    const p = voiceEl.play();
    if (p && p.catch) p.catch(() => { voicePlaying = false; });
  }
  function playBackgroundCommentary() {
    if (voiceBusyNow()) return;
    let idx;
    do { idx = Math.floor(Math.random() * BG_KEYS.length); } while (idx === lastBg); // no consecutive repeats
    lastBg = idx;
    playVoice(BG_KEYS[idx]);
  }
  function startCommentary() {
    stopCommentary();
    const loop = () => {
      bgTimer = setTimeout(() => { playBackgroundCommentary(); loop(); }, 9000 + Math.random() * 2500);
    };
    bgTimer = setTimeout(() => { playBackgroundCommentary(); loop(); }, 5000); // first line ~5s in
  }
  function stopCommentary() { if (bgTimer) { clearTimeout(bgTimer); bgTimer = null; } }
  function pauseVoice() { if (voiceEl && voicePlaying && !voiceEl.paused) voiceEl.pause(); }
  function resumeVoice() {
    if (voiceEl && voicePlaying && voiceEl.paused) {
      const p = voiceEl.play(); if (p && p.catch) p.catch(() => {});
    }
  }
  function stopVoice() {
    if (voiceEl) { try { voiceEl.pause(); } catch (e) {} voiceEl = null; }
    voicePlaying = false;
  }

  function pauseAll() { stopMusic(); stopCommentary(); pauseVoice(); }
  function resumeAll() { resume(); startMusic(); startCommentary(); resumeVoice(); }

  return {
    init, resume, setVolumes, getSettings,
    startMusic, stopMusic, sfx,
    playVoice, startCommentary, stopCommentary, stopVoice,
    pauseAll, resumeAll
  };
})();
