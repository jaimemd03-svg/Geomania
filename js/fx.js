// =========================================================
// FX: sonidos (generados con Web Audio, sin archivos), vibración y confeti
// =========================================================
const FX = (() => {
  let ctx = null;
  let enabled = Store.prefs().sound;

  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // El iPhone solo deja sonar audio después de que el usuario toque la pantalla
  document.addEventListener('pointerdown', () => { if (enabled) audio(); }, { once: true });

  function tone(freq, start, dur, type = 'sine', vol = 0.18, slideTo = null) {
    const a = audio();
    if (!a) return;
    const t0 = a.currentTime + start;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(a.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  const sounds = {
    click() { tone(660, 0, 0.06, 'triangle', 0.08); },
    correct() { tone(660, 0, 0.12, 'triangle'); tone(990, 0.09, 0.2, 'triangle'); },
    wrong() { tone(220, 0, 0.25, 'sawtooth', 0.1, 110); tone(160, 0.12, 0.3, 'square', 0.05, 90); },
    tick() { tone(1200, 0, 0.04, 'square', 0.04); },
    streak() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.07, 0.18, 'triangle', 0.14)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.15, 0.3, 'triangle', 0.14)); },
    record() { [523, 659, 784, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.25, 'square', 0.07)); },
    timeout() { tone(440, 0, 0.4, 'sawtooth', 0.08, 140); },
  };

  function play(name) {
    if (!enabled || !sounds[name]) return;
    try { sounds[name](); } catch (e) { /* sin audio */ }
  }

  function vibrate(ms) { if (navigator.vibrate) navigator.vibrate(ms); }

  // ---------- Confeti ----------
  const canvas = document.getElementById('confetti');
  const c2d = canvas.getContext('2d');
  let parts = [];
  let raf = null;
  const COLORS = ['#ff4fa0', '#6c3bff', '#22c55e', '#fbbf24', '#38bdf8', '#f97316'];

  function confetti(amount = 160) {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    c2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = 0; i < amount; i++) {
      parts.push({
        x: innerWidth / 2 + (Math.random() - 0.5) * 120,
        y: innerHeight * 0.35,
        vx: (Math.random() - 0.5) * 14,
        vy: -Math.random() * 14 - 4,
        s: 6 + Math.random() * 7,
        r: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.4,
        c: COLORS[(Math.random() * COLORS.length) | 0],
        life: 0,
      });
    }
    if (!raf) raf = requestAnimationFrame(step);
  }
  function step() {
    c2d.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(p => p.y < innerHeight + 40 && p.life < 400);
    for (const p of parts) {
      p.life++;
      p.vy += 0.35;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      c2d.save();
      c2d.translate(p.x, p.y);
      c2d.rotate(p.r);
      c2d.fillStyle = p.c;
      c2d.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      c2d.restore();
    }
    raf = parts.length ? requestAnimationFrame(step) : null;
    if (!raf) c2d.clearRect(0, 0, innerWidth, innerHeight);
  }

  return {
    play,
    vibrate,
    confetti,
    get enabled() { return enabled; },
    setEnabled(v) { enabled = v; if (v) audio(); },
  };
})();
