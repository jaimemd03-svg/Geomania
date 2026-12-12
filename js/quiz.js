// =========================================================
// Quiz: modos de juego, selección de preguntas y opciones
// =========================================================
const Quiz = (() => {
  // q = qué se muestra, a = qué se responde
  const MODES = [
    { id: 'flag-name', q: 'flag', a: 'name', icon: '🚩 → 🔤', title: 'Bandera → País', c1: '#ff6b6b', c2: '#e0245e' },
    { id: 'name-flag', q: 'name', a: 'flag', icon: '🔤 → 🚩', title: 'País → Bandera', c1: '#ffa62b', c2: '#f3542a' },
    { id: 'name-cap', q: 'name', a: 'capital', icon: '🔤 → 🏛️', title: 'País → Capital', c1: '#1fd1a5', c2: '#0e9466' },
    { id: 'cap-name', q: 'capital', a: 'name', icon: '🏛️ → 🔤', title: 'Capital → País', c1: '#3ec9f0', c2: '#2b6fd6' },
    { id: 'map-name', q: 'map', a: 'name', icon: '🗺️ → 🔤', title: 'Mapa → País', c1: '#a259ff', c2: '#5b1fd1' },
    { id: 'name-map', q: 'name', a: 'map', icon: '🔤 → 📍', title: 'País → Mapa', c1: '#ff5fa8', c2: '#c2185b' },
    { id: 'flag-map', q: 'flag', a: 'map', icon: '🚩 → 📍', title: 'Bandera → Mapa', c1: '#f472b6', c2: '#7c3aed' },
    { id: 'map-flag', q: 'map', a: 'flag', icon: '🗺️ → 🚩', title: 'Mapa → Bandera', c1: '#2dd4bf', c2: '#0f766e' },
  ];
  const MIX = { id: 'mix', icon: '🎲', title: 'Mixto', sub: 'Todos los modos mezclados', c1: '#fbbf24', c2: '#f97316' };
  const MODE = {};
  MODES.concat([MIX]).forEach(m => { MODE[m.id] = m; });

  const CONTINENTS = { AF: 'África', EU: 'Europa', AS: 'Asia', NA: 'Norteamérica', SA: 'Sudamérica', OC: 'Oceanía' };
  const CONT_FULL = { AF: 'África', EU: 'Europa', AS: 'Asia', NA: 'Norteamérica, Centroamérica y Caribe', SA: 'Sudamérica', OC: 'Oceanía' };

  const BY = {};
  COUNTRIES.forEach(c => { BY[c.c] = c; });

  const SIMILAR = {};
  SIMILAR_FLAGS.forEach(g => g.forEach(c => {
    SIMILAR[c] = (SIMILAR[c] || []).concat(g.filter(x => x !== c));
  }));

  // ---------- utilidades ----------
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const uniq = a => [...new Set(a)];

  // Normaliza texto: sin tildes, sin mayúsculas, sin espacios, guiones ni apóstrofos.
  // Las letras tienen que estar todas: "Paris" vale, "Pari" no.
  function norm(s) {
    return s.normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[\s\-‐–'’`´.,()]/g, '');
  }

  const capText = c => c.cap.join(' / ');

  function setCountries(setKey) {
    return COUNTRIES.filter(c => setKey === 'all' || c.u);
  }
  function pool(settings) {
    return setCountries(settings.set).filter(c => settings.continents.includes(c.k));
  }

  // ---------- distancia entre países (para "Difícil") ----------
  const LL = {};
  function dist(a, b) {
    if (!LL[a]) LL[a] = GeoMap.lonlat(a);
    if (!LL[b]) LL[b] = GeoMap.lonlat(b);
    return d3.geoDistance(LL[a], LL[b]);
  }

  // ¿Puede x ser una opción falsa para c sin causar ambigüedad?
  function compatible(c, x, mode) {
    if (x.c === c.c) return false;
    if (mode.a === 'capital' || mode.q === 'capital') {
      const cc = c.cap.map(norm);
      if (x.cap.some(k => cc.includes(norm(k)))) return false;   // p. ej. Chipre / Chipre del Norte (Nicosia)
    }
    return true;
  }

  function distractors(c, n, mode, settings) {
    const all = setCountries(settings.set).filter(x => compatible(c, x, mode));
    const codes = new Set(all.map(x => x.c));
    let order = [];
    if (settings.diff === 'hard') {
      const flagMode = mode.q === 'flag' || mode.a === 'flag';
      const sim = shuffle((SIMILAR[c.c] || []).filter(x => codes.has(x)));
      const nb = shuffle((c.nb || []).filter(x => codes.has(x)));
      const near = all.map(x => x.c).sort((a, b) => dist(c.c, a) - dist(c.c, b)).slice(0, 10);
      order = flagMode ? sim.concat(nb, near) : nb.concat(near, sim);
      order = uniq(order);
      // un poco de variedad: mezclamos entre los candidatos más difíciles
      const top = shuffle(order.slice(0, n + 2));
      order = top.concat(order.slice(n + 2));
    } else if (settings.diff === 'medium') {
      order = shuffle(all.filter(x => x.k === c.k).map(x => x.c));
    }
    const sameCont = shuffle(all.filter(x => x.k === c.k).map(x => x.c));
    const rest = shuffle(all.map(x => x.c));
    return uniq(order.concat(sameCont, rest)).slice(0, n).map(x => BY[x]);
  }

  // Elige los países de la partida. Los fallados aparecen más, pero como mucho un 20-30 %.
  function pickCountries(list, n, misses) {
    const shuffled = shuffle(list.slice());
    if (!n || n >= list.length) return shuffled;
    const missed = list.filter(c => misses[c.c]);
    const quota = Math.min(missed.length, Math.round(n * (0.2 + Math.random() * 0.1)));
    const chosen = [];
    const bag = missed.slice();
    while (chosen.length < quota && bag.length) {
      const total = bag.reduce((s, c) => s + misses[c.c].w, 0);
      let r = Math.random() * total;
      let idx = 0;
      for (; idx < bag.length - 1; idx++) { r -= misses[bag[idx].c].w; if (r <= 0) break; }
      chosen.push(bag.splice(idx, 1)[0]);
    }
    const others = shuffled.filter(c => !misses[c.c]);
    const fill = others.slice(0, n - chosen.length);
    if (chosen.length + fill.length < n) fill.push(...bag.slice(0, n - chosen.length - fill.length));
    return shuffle(chosen.concat(fill));
  }

  function answerKind(mode, settings) {
    if (mode.a === 'map') return 'tap';
    if (mode.a === 'flag') return 'choice';
    return settings.answer === 'type' ? 'type' : 'choice';
  }

  // Crea la lista de preguntas de una partida
  function buildGame(modeId, settings, review) {
    let specs;
    if (review) {
      specs = shuffle(review.slice());
    } else {
      const list = pickCountries(pool(settings), settings.nq, Store.misses());
      specs = list.map(c => ({
        code: c.c,
        mode: modeId === 'mix' ? MODES[(Math.random() * MODES.length) | 0].id : modeId,
      }));
    }
    return specs.map(s => makeQuestion(s.mode, BY[s.code], settings));
  }

  function makeQuestion(modeId, country, settings) {
    const mode = MODE[modeId];
    const kind = answerKind(mode, settings);
    const q = { mode: modeId, country, kind };
    if (kind === 'choice') {
      q.options = shuffle(distractors(country, settings.nopts - 1, mode, settings).concat([country]));
    }
    q.time = kind === 'choice' ? 15 : 25;
    if (mode.q === 'map' && kind === 'choice') q.time += 5;
    return q;
  }

  // Comprueba una respuesta escrita
  function checkTyped(q, text, settings) {
    const t = norm(text);
    if (!t) return false;
    const mode = MODE[q.mode];
    const c = q.country;
    let ok = [];
    if (mode.a === 'capital') {
      ok = c.cap.concat(c.capAlt || []);
    } else {
      ok = [c.n].concat(c.alt || []);
      if (mode.q === 'capital') {
        // Si otro país tiene la misma capital (Nicosia), también vale
        const caps = c.cap.map(norm);
        setCountries(settings.set).forEach(x => {
          if (x.cap.some(k => caps.includes(norm(k)))) ok.push(x.n, ...(x.alt || []));
        });
      }
    }
    return ok.some(o => norm(o) === t);
  }

  return { MODES, MIX, MODE, CONTINENTS, CONT_FULL, BY, pool, setCountries, buildGame, checkTyped, capText, shuffle, answerKind };
})();
