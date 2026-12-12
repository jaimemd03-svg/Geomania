// =========================================================
// UI: pantallas, partida, temporizador, resultados y estadísticas
// =========================================================
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const flagSrc = code => `flags/${code}.svg`;
  const { MODE, MODES, MIX, CONTINENTS, CONT_FULL, BY } = Quiz;

  // ---------------- Navegación entre pantallas ----------------
  let current = 'home';
  function show(id) {
    if (id === current) return;
    const prev = $('#screen-' + current), next = $('#screen-' + id);
    prev.classList.remove('active');
    prev.classList.add('leaving');
    setTimeout(() => prev.classList.remove('leaving'), 300);
    next.classList.add('active');
    next.scrollTop = 0;
    current = id;
  }

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { FX.play('click'); renderHome(); show('home'); });

  // ---------------- Tema y sonido ----------------
  const prefs = Store.prefs();
  function paintToggles() {
    const dark = document.documentElement.dataset.theme === 'dark';
    $('#btn-theme').textContent = dark ? '☀️' : '🌙';
    $('#btn-sound').textContent = FX.enabled ? '🔊' : '🔇';
    $('#btn-pause-theme').textContent = dark ? '☀️ Modo claro' : '🌙 Modo oscuro';
    $('#btn-pause-sound').textContent = FX.enabled ? '🔇 Silenciar' : '🔊 Activar sonido';
  }
  function toggleTheme() {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    prefs.theme = t;
    Store.savePrefs(prefs);
    FX.play('click');
    paintToggles();
  }
  function toggleSound() {
    FX.setEnabled(!FX.enabled);
    prefs.sound = FX.enabled;
    Store.savePrefs(prefs);
    FX.play('click');
    toast(FX.enabled ? 'Sonido activado' : 'Sonido silenciado');
    paintToggles();
  }
  $('#btn-theme').onclick = toggleTheme;
  $('#btn-sound').onclick = toggleSound;
  $('#btn-pause-theme').onclick = toggleTheme;
  $('#btn-pause-sound').onclick = toggleSound;

  // ---------------- Inicio ----------------
  function renderHome() {
    const grid = $('#mode-grid');
    grid.innerHTML = '';
    MODES.concat([MIX]).forEach((m, i) => {
      const r = Store.record(m.id);
      const b = document.createElement('button');
      b.className = 'mode-card' + (m.id === 'mix' ? ' wide' : '');
      b.style.setProperty('--c1', m.c1);
      b.style.setProperty('--c2', m.c2);
      b.style.animationDelay = i * 40 + 'ms';
      b.innerHTML = `<div class="mc-icons">${m.icon}</div>
        <div><div class="mc-title">${m.title}</div>
        <div class="mc-record">${r.best ? '🏆 Récord: ' + r.best : (m.sub || 'Sin récord todavía')}</div></div>`;
      b.onclick = () => { FX.play('click'); openSetup(m.id); };
      grid.appendChild(b);
    });
  }
  $('#btn-stats').onclick = () => { FX.play('click'); renderStats(); show('stats'); };

  // ---------------- Configuración ----------------
  let setupMode = null, S = null;
  function openSetup(modeId) {
    setupMode = modeId;
    S = Store.settings();
    renderSetup();
    show('setup');
  }

  function segment(title, items, isOn, onPick, extraClass = '') {
    const g = document.createElement('div');
    g.className = 'setup-group';
    g.innerHTML = `<h3>${title}</h3><div class="seg ${extraClass}"></div>`;
    const seg = g.querySelector('.seg');
    items.forEach(([val, label, small]) => {
      const b = document.createElement('button');
      b.className = isOn(val) ? 'on' : '';
      b.innerHTML = label + (small ? `<small>${small}</small>` : '');
      b.onclick = () => { FX.play('click'); onPick(val); renderSetup(); };
      seg.appendChild(b);
    });
    return g;
  }

  function renderSetup() {
    const m = MODE[setupMode];
    $('#setup-title').textContent = m.title;
    const body = $('#setup-body');
    body.innerHTML = '';
    const isMix = setupMode === 'mix';
    const canType = isMix || m.a === 'name' || m.a === 'capital';
    const usesChoices = isMix || m.a === 'flag' || (canType && S.answer === 'choice');

    const nUN = Quiz.setCountries('un').length, nAll = Quiz.setCountries('all').length;
    body.appendChild(segment('Países', [
      ['un', 'Solo ONU', nUN + ' países'],
      ['all', 'ONU + no reconocidos', nAll + ' en total'],
    ], v => S.set === v, v => { S.set = v; }));

    const allC = Object.keys(CONTINENTS);
    const allOn = S.continents.length === allC.length;
    body.appendChild(segment('Continentes', [['ALL', '🌍 Todos']].concat(allC.map(k => [k, CONTINENTS[k]])),
      v => (v === 'ALL' ? allOn : !allOn && S.continents.includes(v)),
      v => {
        if (v === 'ALL') S.continents = allC.slice();
        else if (allOn) S.continents = [v];
        else if (S.continents.includes(v)) {
          S.continents = S.continents.filter(x => x !== v);
          if (!S.continents.length) S.continents = allC.slice();
        } else S.continents = S.continents.concat([v]);
      }));

    if (canType) {
      body.appendChild(segment('Cómo responder', [
        ['choice', '👆 Opciones'],
        ['type', '⌨️ Escribir', 'sin errores de letras'],
      ], v => S.answer === v, v => { S.answer = v; }));
    }
    if (usesChoices) {
      body.appendChild(segment('Número de opciones', [[4, '4'], [6, '6'], [8, '8']],
        v => S.nopts === v, v => { S.nopts = v; }));
      body.appendChild(segment('Dificultad de las opciones', [
        ['easy', '😊 Fácil', 'al azar'],
        ['medium', '🤔 Medio', 'mismo continente'],
        ['hard', '🔥 Difícil', 'vecinos y parecidos'],
      ], v => S.diff === v, v => { S.diff = v; }));
    }
    body.appendChild(segment('Preguntas', [[10, '10'], [20, '20'], [50, '50'], [0, 'Todas']],
      v => S.nq === v, v => { S.nq = v; }));
    body.appendChild(segment('Tiempo', [
      [true, '⏱️ Con tiempo', 'más puntos si eres rápido'],
      [false, '♾️ Sin tiempo', 'piensa con calma'],
    ], v => S.timer === v, v => { S.timer = v; }));

    const n = Quiz.pool(S).length;
    const nq = S.nq ? Math.min(S.nq, n) : n;
    $('#pool-info').textContent = `${n} países disponibles · ${nq} preguntas · 3 vidas ❤️${S.timer ? '' : ' · sin tiempo'}`;
  }

  $('#btn-play').onclick = () => {
    FX.play('click');
    Store.saveSettings(S);
    startGame(setupMode, S);
  };

  // ---------------- Partida ----------------
  let G = null;     // estado de la partida
  let T = null;     // temporizador

  const needsMap = q => MODE[q.mode].q === 'map' || MODE[q.mode].a === 'map';
  const multFor = s => (s >= 10 ? 3 : s >= 6 ? 2 : s >= 3 ? 1.5 : 1);

  function startGame(modeId, settings, review = null) {
    GeoMap.prepare();
    const questions = Quiz.buildGame(modeId, settings, review);
    G = {
      modeId, settings, questions, review: !!review,
      i: -1, lives: 3, score: 0, streak: 0, bestStreak: 0,
      correct: 0, answered: 0, timed: 0, timeSum: 0,
      fails: [], prevKind: null, prevMap: false,
    };
    if (questions.some(needsMap)) GeoMap.setSet(Quiz.setCountries(settings.set).map(c => c.c), settings.set);
    $('#pause').classList.remove('show');
    $('#prompt').innerHTML = '';
    $('#answer').innerHTML = '';
    renderHud();
    show('game');
    next();
  }

  function renderHud() {
    $('#hud-lives').innerHTML = [0, 1, 2].map(i => `<span class="heart ${i >= G.lives ? 'lost' : ''}">❤️</span>`).join('');
    $('#hud-score').textContent = G.score;
    const mult = multFor(G.streak);
    const st = $('#hud-streak');
    st.textContent = G.streak ? `🔥${G.streak}${mult > 1 ? ' ×' + mult : ''}` : '🔥0';
    st.classList.toggle('hot', mult > 1);
    $('#hud-progress').textContent = `${Math.min(G.i + 1, G.questions.length)}/${G.questions.length}`;
  }

  function next() {
    hideFeedback();
    G.i++;
    if (G.i >= G.questions.length || G.lives <= 0) return endGame();
    const q = G.questions[G.i];
    G.q = q;
    G.locked = false;
    G.sel = null;
    renderHud();
    renderQuestion(q);
    startTimer(q.time);
  }

  function renderQuestion(q) {
    const mode = MODE[q.mode];
    const c = q.country;
    const prompt = $('#prompt'), answer = $('#answer'), body = $('#game-body');
    const reuseInput = q.kind === 'type' && G.prevKind === 'type' && answer.querySelector('.type-input');

    GeoMap.unmount();
    body.classList.remove('anim-in');
    void body.offsetWidth;            // reinicia la animación de entrada
    body.classList.add('anim-in');

    // ----- Pregunta -----
    prompt.className = 'prompt';
    let html = '';
    if (mode.q === 'flag') {
      if (mode.a === 'map') {
        prompt.classList.add('compact');
        html = `<img class="q-flag" src="${flagSrc(c.c)}" alt="Bandera"><div class="q-label">¿Dónde está este país?</div>`;
      } else {
        html = `<div class="q-label">¿De qué país es esta bandera?</div><img class="q-flag" src="${flagSrc(c.c)}" alt="Bandera">`;
      }
    } else if (mode.q === 'name') {
      const label = { flag: '¿Cuál es la bandera de…?', capital: '¿Cuál es la capital de…?', map: 'Toca en el mapa:' }[mode.a];
      if (mode.a === 'map') prompt.classList.add('compact');
      html = `<div class="q-label">${label}</div><div class="q-text">${esc(c.n)}</div>`;
    } else if (mode.q === 'capital') {
      html = `<div class="q-label">¿De qué país es la capital…?</div><div class="q-text">${esc(Quiz.capText(c))}</div>`;
    } else if (mode.q === 'map') {
      prompt.classList.add('with-map');
      html = `<div class="q-label">${mode.a === 'flag' ? '¿Cuál es la bandera del país resaltado?' : '¿Qué país está resaltado?'}</div><div class="map-slot"></div>`;
    }
    prompt.innerHTML = html;

    // ----- Respuesta -----
    answer.className = 'answer';
    if (q.kind === 'choice') {
      const isFlag = mode.a === 'flag';
      const grid = document.createElement('div');
      grid.className = `choices n${q.options.length}${isFlag ? ' flags' : ''}`;
      q.options.forEach((o, idx) => {
        const b = document.createElement('button');
        b.className = 'choice' + (isFlag ? ' flag-choice' : '');
        b.style.animationDelay = idx * 35 + 'ms';
        b.dataset.c = o.c;
        b.innerHTML = isFlag ? `<img src="${flagSrc(o.c)}" alt="Opción ${idx + 1}">`
          : esc(mode.a === 'capital' ? Quiz.capText(o) : o.n);
        b.onclick = () => submit(o.c === c.c, o.c, b);
        grid.appendChild(b);
      });
      answer.innerHTML = '';
      answer.appendChild(grid);
    } else if (q.kind === 'type') {
      let input;
      if (reuseInput) {
        input = reuseInput;
        input.value = '';
        input.className = 'type-input';
        input.readOnly = false;
      } else {
        answer.innerHTML = `<form class="type-row" autocomplete="off">
            <input class="type-input" type="text" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="go">
            <button class="big-btn primary" type="submit">OK</button>
          </form>
          <button class="skip-btn" type="button">No lo sé ⏭</button>`;
        input = answer.querySelector('.type-input');
        answer.querySelector('form').onsubmit = e => {
          e.preventDefault();
          if (G.locked) { if (G.waiting) next(); return; }
          const v = input.value;
          if (!v.trim()) return;
          submit(Quiz.checkTyped(G.q, v, G.settings), v, input);
        };
        answer.querySelector('.skip-btn').onclick = () => submit(false, null, input);
      }
      input.placeholder = mode.a === 'capital' ? 'Escribe la capital…' : 'Escribe el país…';
      input.focus({ preventScroll: true });
    } else if (q.kind === 'tap') {
      answer.classList.add('map-answer');
      answer.innerHTML = `<div class="map-slot"></div>
        <div class="map-actions"><button class="big-btn ok" id="btn-confirm" disabled>Toca un país en el mapa</button></div>`;
      $('#btn-confirm').onclick = () => { if (G.sel) submit(G.sel === c.c, G.sel); };
    }

    // ----- Mapa -----
    const slot = document.querySelector('#game-body .map-slot');
    if (slot) {
      GeoMap.mount(slot);
      GeoMap.clear();
      if (mode.q === 'map') {
        GeoMap.mark(c.c, 'hl');
        GeoMap.focus([c.c], G.prevMap);
      } else {
        GeoMap.focusContinents(G.settings.continents, G.prevMap);
        GeoMap.setTap(code => {
          if (G.locked) return;
          FX.play('click');
          GeoMap.unmark('sel');
          GeoMap.mark(code, 'sel');
          G.sel = code;
          const b = $('#btn-confirm');
          b.disabled = false;
          b.textContent = 'Confirmar ✓';
        });
      }
    }
    G.prevKind = q.kind;
    G.prevMap = !!slot;
  }

  // ---------------- Temporizador ----------------
  function startTimer(sec) {
    stopTimer();
    T = { total: sec * 1000, elapsed: 0, last: performance.now(), lastSec: null, raf: 0 };
    const fill = $('#timer-fill');
    const loop = () => {
      if (!T) return;
      const now = performance.now();
      if (T.paused) {           // en pausa el reloj no avanza
        T.last = now;
        T.raf = requestAnimationFrame(loop);
        return;
      }
      T.elapsed += Math.max(0, now - T.last);
      T.last = now;
      paintTimerMode();
      if (!G.settings.timer) {  // sin tiempo: la barra se queda llena y nunca se acaba
        fill.style.width = '100%';
        fill.className = 'timer-fill';
        T.raf = requestAnimationFrame(loop);
        return;
      }
      const frac = Math.max(0, 1 - T.elapsed / T.total);
      fill.style.width = frac * 100 + '%';
      fill.className = 'timer-fill' + (frac < 0.25 ? ' low' : frac < 0.5 ? ' mid' : '');
      const left = Math.ceil((T.total - T.elapsed) / 1000);
      if (left <= 3 && left > 0 && left !== T.lastSec) { T.lastSec = left; FX.play('tick'); }
      if (frac <= 0) { submit(false, null, null, true); return; }
      T.raf = requestAnimationFrame(loop);
    };
    T.raf = requestAnimationFrame(loop);
  }
  function stopTimer() {
    if (!T) return null;
    cancelAnimationFrame(T.raf);
    // Sin tiempo no hay bonus por rapidez
    const frac = G && !G.settings.timer ? 0 : Math.max(0, 1 - T.elapsed / T.total);
    const r = { sec: T.elapsed / 1000, frac };
    T = null;
    return r;
  }
  // La barra del reloj se ve apagada cuando se juega sin tiempo
  function paintTimerMode() {
    $('.progress-row .timer').classList.toggle('off', !!G && !G.settings.timer);
  }
  // Si la app pasa a segundo plano, el reloj no corre
  // y además la partida se pausa sola
  document.addEventListener('visibilitychange', () => {
    if (T) T.last = performance.now();
    if (document.hidden && current === 'game' && G && !G.paused) pause(true);
  });

  // ---------------- Pausa ----------------
  function pause(silent = false) {
    if (!G || G.paused) return;
    G.paused = true;
    if (T) T.paused = true;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    $('#pause-info').textContent =
      `Pregunta ${Math.min(G.i + 1, G.questions.length)} de ${G.questions.length} · ${G.score} puntos · ${'❤️'.repeat(G.lives) || '💔'}`;
    resetQuitButton();
    paintToggles();
    paintTimerButton();
    $('#pause').classList.add('show');
    if (!silent) FX.play('click');
  }
  function resume() {
    if (!G || !G.paused) return;
    G.paused = false;
    $('#pause').classList.remove('show');
    FX.play('click');
    if (T) { T.paused = false; T.last = performance.now(); }
    if (G.pendingNext) { G.pendingNext = false; next(); return; }
    const inp = document.querySelector('#answer .type-input:not([readonly])');
    if (inp) inp.focus({ preventScroll: true });
  }
  let quitTimer = null;
  function resetQuitButton() {
    clearTimeout(quitTimer);
    const b = $('#btn-quit');
    b.classList.remove('confirm');
    b.textContent = '🚪 Abandonar partida';
  }
  $('#btn-pause').onclick = () => pause();
  $('#btn-resume').onclick = resume;

  // Cambiar entre con tiempo y sin tiempo en mitad de la partida
  function paintTimerButton() {
    if (!G) return;
    $('#btn-pause-timer').textContent = G.settings.timer ? '♾️ Jugar sin tiempo' : '⏱️ Jugar con tiempo';
  }
  $('#btn-pause-timer').onclick = () => {
    if (!G) return;
    G.settings.timer = !G.settings.timer;
    Store.saveSettings(G.settings);          // se recuerda para la próxima partida
    if (G.settings.timer && T) T.elapsed = 0; // al volver a poner tiempo, la pregunta empieza con el reloj lleno
    FX.play('click');
    toast(G.settings.timer ? '⏱️ Tiempo activado' : '♾️ Sin tiempo: piensa con calma');
    paintTimerButton();
    paintTimerMode();
  };
  // Abandonar pide un segundo toque para no salir sin querer
  $('#btn-quit').onclick = () => {
    const b = $('#btn-quit');
    if (!b.classList.contains('confirm')) {
      FX.play('click');
      b.classList.add('confirm');
      b.textContent = '¿Seguro? Toca otra vez para salir';
      quitTimer = setTimeout(resetQuitButton, 3000);
      return;
    }
    resetQuitButton();
    stopTimer();
    GeoMap.unmount();
    G = null;
    hideFeedback();
    $('#pause').classList.remove('show');
    renderHome();
    show('home');
  };

  // ---------------- Responder ----------------
  function submit(ok, given, el, timeout = false) {
    if (!G || G.locked || G.paused) return;
    G.locked = true;
    const t = stopTimer() || { sec: 0, frac: 0 };
    const q = G.q, c = q.country, mode = MODE[q.mode];
    G.answered++;
    if (!timeout) { G.timed++; G.timeSum += t.sec; }
    Store.addAnswer(q.mode, c, ok);

    const choices = document.querySelector('#answer .choices');
    if (choices) {
      choices.classList.add('locked');
      choices.querySelectorAll('.choice').forEach(b => {
        if (b.dataset.c === c.c) b.classList.add('correct');
        else if (b === el) b.classList.add('wrong');
        else b.classList.add('dim');
      });
    }
    if (el && el.classList.contains('type-input')) {
      el.classList.add(ok ? 'correct' : 'wrong');
      el.readOnly = true;
    }
    const usesMap = needsMap(q);
    if (usesMap) {
      GeoMap.setTap(null);
      GeoMap.unmark('sel');
      GeoMap.unmark('hl');
      if (mode.a === 'map' && given && !ok) GeoMap.mark(given, 'wrong');
      GeoMap.mark(c.c, 'correct');
      if (mode.a === 'map') GeoMap.focus(ok || !given ? [c.c] : [c.c, given], true);
    }

    if (ok) {
      G.correct++;
      G.streak++;
      G.bestStreak = Math.max(G.bestStreak, G.streak);
      const mult = multFor(G.streak);
      const pts = Math.round((100 + 100 * t.frac) * mult);
      G.score += pts;
      Store.noteHit(c.c);
      FX.play('correct');
      FX.vibrate(15);
      floatPoints('+' + pts, el);
      announceStreak(G.streak);
      flash('ok');
      renderHud();
      bumpScore();
      setTimeout(() => {
        if (!G || G.q !== q) return;
        if (G.paused) G.pendingNext = true;   // seguirá al reanudar
        else next();
      }, usesMap ? 1400 : 900);
    } else {
      G.lives--;
      G.streak = 0;
      Store.noteMiss(c.c);
      G.fails.push({ code: c.c, mode: q.mode, given: describeGiven(q, given) });
      FX.play(timeout ? 'timeout' : 'wrong');
      FX.vibrate([60, 40, 60]);
      flash('bad');
      renderHud();
      const hearts = document.querySelectorAll('#hud-lives .heart');
      if (hearts[G.lives]) hearts[G.lives].classList.add('breaking');
      showFeedback(q, given, timeout);
    }
  }

  function describeGiven(q, given) {
    if (!given) return null;
    const mode = MODE[q.mode];
    if (q.kind === 'type') return given;
    const g = BY[given];
    if (!g) return null;
    return mode.a === 'capital' ? Quiz.capText(g) : g.n;
  }

  function showFeedback(q, given, timeout) {
    const c = q.country;
    const fb = $('#feedback');
    const last = G.lives <= 0 || G.i >= G.questions.length - 1;
    const g = describeGiven(q, given);
    fb.innerHTML = `<div class="fb-row">
        <img src="${flagSrc(c.c)}" alt="">
        <div>
          <div class="fb-title bad">${timeout ? '⏰ ¡Se acabó el tiempo!' : '❌ ¡Fallo!'}</div>
          <div><b>${esc(c.n)}</b></div>
          <div class="fb-info">Capital: ${esc(Quiz.capText(c))} · ${CONT_FULL[c.k]}</div>
          ${g ? `<div class="fb-info">Tu respuesta: ${esc(g)}</div>` : ''}
        </div>
      </div>
      <button class="big-btn primary" id="btn-next">${G.lives <= 0 ? '💔 Ver resultados' : last ? '🏁 Ver resultados' : 'Siguiente ➜'}</button>`;
    fb.classList.add('show');
    G.waiting = true;
    $('#btn-next').onclick = () => { FX.play('click'); next(); };
  }
  function hideFeedback() {
    $('#feedback').classList.remove('show');
    if (G) G.waiting = false;
  }

  function floatPoints(text, el) {
    const d = document.createElement('div');
    d.className = 'float-points';
    d.textContent = text;
    let x = innerWidth / 2, y = innerHeight / 2;
    if (el && el.getBoundingClientRect) {
      const r = el.getBoundingClientRect();
      x = r.left + r.width / 2; y = r.top + r.height / 2;
    }
    d.style.left = x - 40 + 'px';
    d.style.top = y - 20 + 'px';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 1000);
  }

  function bumpScore() {
    const s = $('#hud-score');
    s.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 300 });
  }

  function flash(kind) {
    const sc = $('#screen-game');
    sc.classList.remove('flash-ok', 'flash-bad');
    void sc.offsetWidth;
    sc.classList.add('flash-' + kind);
  }

  function announceStreak(s) {
    let msg = null;
    if (s === 3) msg = '🔥 ¡Racha de 3!<br>×1.5';
    else if (s === 6) msg = '🔥🔥 ¡Racha de 6!<br>×2';
    else if (s === 10) msg = '🔥🔥🔥 ¡Imparable!<br>×3';
    else if (s > 10 && s % 5 === 0) msg = `🚀 ¡Racha de ${s}!`;
    if (!msg) return;
    const p = $('#streak-pop');
    p.innerHTML = msg;
    p.classList.remove('go');
    void p.offsetWidth;
    p.classList.add('go');
    setTimeout(() => FX.play('streak'), 150);
    if (s >= 10) FX.confetti(60);
  }

  // Teclado en el ordenador: 1-8 para elegir opción, Enter para seguir
  document.addEventListener('keydown', e => {
    if (current !== 'game' || !G) return;
    if (e.key === 'Escape' || e.key === 'p' && e.target.tagName !== 'INPUT') {
      e.preventDefault();
      if (G.paused) resume(); else pause();
      return;
    }
    if (G.paused) return;
    if (G.waiting && e.key === 'Enter' && !(e.target && e.target.classList && e.target.classList.contains('type-input'))) {
      e.preventDefault(); next(); return;
    }
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= 8 && !G.locked && e.target.tagName !== 'INPUT') {
      const btns = document.querySelectorAll('#answer .choice');
      if (btns[n - 1]) btns[n - 1].click();
    }
  });

  // ---------------- Resultados ----------------
  function endGame() {
    stopTimer();
    GeoMap.unmount();
    const g = G;
    const isRecord = !g.review && Store.saveGame(g.modeId, g.score, g.timed, g.timeSum);
    const avg = g.timed ? (g.timeSum / g.timed).toFixed(1) + ' s' : '—';
    const perfect = g.correct === g.questions.length;
    const title = g.lives <= 0 ? '💔 ¡Sin vidas!' : perfect ? '🌟 ¡Perfecto!' : '🏁 ¡Partida terminada!';
    const m = MODE[g.modeId];
    const best = Store.record(g.modeId).best;

    const failsHtml = g.fails.map(f => {
      const c = BY[f.code];
      const fm = MODE[f.mode];
      return `<div class="miss-item">
        <img src="${flagSrc(c.c)}" alt="">
        <div><b>${esc(c.n)}</b>
          <span>Capital: ${esc(Quiz.capText(c))}${g.modeId === 'mix' ? ' · ' + fm.title : ''}</span>
          ${f.given ? `<span><br>Respondiste: ${esc(f.given)}</span>` : ''}
        </div></div>`;
    }).join('');

    $('#results-body').innerHTML = `
      <h1>${title}</h1>
      <div style="color:var(--muted);font-weight:800">${m.title}${g.review ? ' · Repaso' : ''}</div>
      <div class="res-score" id="res-score">0</div>
      ${isRecord ? '<div class="res-record">🏆 ¡Nuevo récord!</div>' : (g.review ? '' : `<div style="color:var(--muted);font-weight:700">Récord: ${best}</div>`)}
      <div class="res-stats">
        <div class="res-stat"><b>${g.correct}/${g.answered}</b><span>aciertos</span></div>
        <div class="res-stat"><b>${avg}</b><span>tiempo medio</span></div>
        <div class="res-stat"><b>🔥${g.bestStreak}</b><span>mejor racha</span></div>
      </div>
      <div class="res-buttons">
        ${g.fails.length ? `<button class="big-btn primary" id="btn-review">🧠 Repasar fallos (${g.fails.length})</button>` : ''}
        <button class="big-btn ${g.fails.length ? 'secondary' : 'primary'}" id="btn-again">🔄 Jugar otra vez</button>
        <button class="big-btn secondary" id="btn-menu">🏠 Menú</button>
      </div>
      ${g.fails.length ? `<h2 class="section">Países fallados</h2><div class="miss-list">${failsHtml}</div>` : ''}`;

    show('results');
    countUp($('#res-score'), g.score);
    if (isRecord) { FX.play('record'); setTimeout(() => FX.confetti(200), 250); }
    else if (g.lives <= 0) FX.play('lose');
    else { FX.play('streak'); if (perfect) FX.confetti(120); }

    const reviewBtn = $('#btn-review');
    if (reviewBtn) reviewBtn.onclick = () => {
      FX.play('click');
      const seen = new Set();
      const list = g.fails.filter(f => !seen.has(f.code + f.mode) && seen.add(f.code + f.mode)).map(f => ({ code: f.code, mode: f.mode }));
      startGame(g.modeId, g.settings, list);
    };
    $('#btn-again').onclick = () => { FX.play('click'); startGame(g.modeId, g.settings); };
    $('#btn-menu').onclick = () => { FX.play('click'); renderHome(); show('home'); };
    G = null;
  }

  function countUp(el, target) {
    const t0 = performance.now(), dur = 900;
    const step = now => {
      const p = Math.min(1, (now - t0) / dur);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---------------- Estadísticas ----------------
  function bars(entries) {
    if (!entries.length) return '<div class="empty">Aún no hay datos. ¡Juega una partida!</div>';
    return entries.map(([label, v]) => {
      const pct = Math.round(100 * v.ok / v.n);
      return `<div class="bar-row"><span>${label}</span><div class="bar"><div style="width:0" data-w="${pct}"></div></div><span class="pct">${pct}% · ${v.n}</span></div>`;
    }).join('');
  }

  function renderStats() {
    const s = Store.stats();
    const recs = Store.records();
    const modeRows = MODES.concat([MIX]).map(m => {
      const r = recs[m.id];
      const avg = r && r.answers ? (r.timeSum / r.answers).toFixed(1) + ' s' : '—';
      return `<tr><td>${m.title}</td><td>${r && r.best ? '🏆 ' + r.best : '—'}</td><td>${avg}</td><td>${r ? r.games : 0}</td></tr>`;
    }).join('');

    const worst = Object.entries(s.countries)
      .map(([code, v]) => ({ c: BY[code], fails: v.n - v.ok, v }))
      .filter(x => x.c && x.fails > 0)
      .sort((a, b) => b.fails - a.fails || (a.v.ok / a.v.n) - (b.v.ok / b.v.n))
      .slice(0, 15);
    const misses = Object.keys(Store.misses()).length;

    $('#stats-body').innerHTML = `
      <h2 class="section">🏆 Récords por modo</h2>
      <table class="record-table">
        <tr><td style="color:var(--muted)">Modo</td><td style="color:var(--muted)">Récord</td><td style="color:var(--muted)">T. medio</td><td style="color:var(--muted)">Partidas</td></tr>
        ${modeRows}
      </table>
      <h2 class="section">🎮 Acierto por modo</h2>
      ${bars(MODES.filter(m => s.modes[m.id]).map(m => [m.title, s.modes[m.id]]))}
      <h2 class="section">🌍 Acierto por continente</h2>
      ${bars(Object.keys(CONTINENTS).filter(k => s.conts[k]).map(k => [CONTINENTS[k], s.conts[k]]))}
      <h2 class="section">😅 Países que más fallas</h2>
      ${worst.length ? '<div class="miss-list">' + worst.map(x => `<div class="miss-item">
          <img src="${flagSrc(x.c.c)}" alt="">
          <div><b>${esc(x.c.n)}</b><span>${x.fails} ${x.fails === 1 ? 'fallo' : 'fallos'} de ${x.v.n} · ${Math.round(100 * x.v.ok / x.v.n)}% de acierto</span></div>
        </div>`).join('') + '</div>' : '<div class="empty">¡Ningún fallo todavía!</div>'}
      <p class="empty">🧠 Ahora mismo la app te pregunta más a menudo por ${misses} ${misses === 1 ? 'país' : 'países'} que has fallado.</p>
      <button class="big-btn secondary" id="btn-reset">🗑️ Borrar estadísticas y récords</button>`;

    requestAnimationFrame(() => requestAnimationFrame(() =>
      document.querySelectorAll('#stats-body .bar > div').forEach(d => { d.style.width = d.dataset.w + '%'; })));
    $('#btn-reset').onclick = () => {
      if (!confirm('¿Seguro que quieres borrar todas las estadísticas, récords y fallos guardados?')) return;
      Store.resetStats();
      renderStats();
      toast('Estadísticas borradas');
    };
  }

  // ---------------- Arranque ----------------
  paintToggles();
  renderHome();
})();
