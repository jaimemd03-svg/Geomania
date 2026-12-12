// =========================================================
// Store: todo lo que se guarda en el dispositivo (localStorage)
// =========================================================
const Store = (() => {
  const P = 'geo.';
  function get(key, def) {
    try {
      const v = localStorage.getItem(P + key);
      return v ? JSON.parse(v) : def;
    } catch (e) { return def; }
  }
  function set(key, value) {
    try { localStorage.setItem(P + key, JSON.stringify(value)); } catch (e) { /* almacenamiento lleno o privado */ }
  }

  const DEFAULT_SETTINGS = {
    set: 'un',                                     // 'un' = solo ONU, 'all' = ONU + no reconocidos
    continents: ['AF', 'EU', 'AS', 'NA', 'SA', 'OC'],
    diff: 'medium',                                // easy | medium | hard
    nopts: 4,                                      // 4 | 6 | 8
    answer: 'choice',                              // choice | type
    nq: 10,                                        // 10 | 20 | 50 | 0 (todas)
    timer: true,                                   // true = con tiempo, false = sin tiempo
  };

  return {
    // Preferencias (tema, sonido)
    prefs() { return Object.assign({ sound: true, theme: null }, get('prefs', {})); },
    savePrefs(p) { set('prefs', p); },

    // Configuración de la última partida
    settings() { return Object.assign({}, DEFAULT_SETTINGS, get('settings', {})); },
    saveSettings(s) { set('settings', s); },

    // Récords por modo: { best, games, answers, timeSum }
    records() { return get('records', {}); },
    record(mode) { return this.records()[mode] || { best: 0, games: 0, answers: 0, timeSum: 0 }; },
    saveGame(mode, score, answers, timeSum) {
      const all = this.records();
      const r = all[mode] || { best: 0, games: 0, answers: 0, timeSum: 0 };
      const isRecord = score > r.best && score > 0;
      if (isRecord) r.best = score;
      r.games++;
      r.answers += answers;
      r.timeSum += timeSum;
      all[mode] = r;
      set('records', all);
      return isRecord;
    },

    // Estadísticas: aciertos por modo, por continente y por país
    stats() { return Object.assign({ modes: {}, conts: {}, countries: {} }, get('stats', {})); },
    addAnswer(mode, country, ok) {
      const s = this.stats();
      const inc = (obj, key) => {
        obj[key] = obj[key] || { ok: 0, n: 0 };
        obj[key].n++;
        if (ok) obj[key].ok++;
      };
      inc(s.modes, mode);
      inc(s.conts, country.k);
      inc(s.countries, country.c);
      set('stats', s);
    },
    resetStats() { set('stats', { modes: {}, conts: {}, countries: {} }); set('records', {}); set('misses', {}); },

    // Memoria de fallos: { codigo: { w: peso, ok: aciertos seguidos } }
    // Fallar sube el peso; 3 aciertos seguidos lo quitan de la lista.
    misses() { return get('misses', {}); },
    noteMiss(code) {
      const m = this.misses();
      const e = m[code] || { w: 0, ok: 0 };
      e.w = Math.min(e.w + 1, 5);
      e.ok = 0;
      m[code] = e;
      set('misses', m);
    },
    noteHit(code) {
      const m = this.misses();
      if (!m[code]) return;
      m[code].ok++;
      if (m[code].ok >= 3) delete m[code];
      set('misses', m);
    },
  };
})();
