// =========================================================
// GeoMap: mapa del mundo con D3 (zoom, pellizco, toques y resaltados)
// =========================================================
const GeoMap = (() => {
  const W = 1000, H = 510;              // tamaño "base" del mapa (luego se escala a la pantalla)
  const SMALL_AREA = 16;                // por debajo de esta área, el país lleva un círculo para tocarlo
  const MARKER_R = 10;                  // radio en píxeles de pantalla del círculo de toque
  // En el conjunto "solo ONU", estas siluetas cuentan como parte del país que las reconoce la ONU
  const MERGE_UN = { 'name:Somaliland': 'so', 'name:Kosovo': 'rs', 'name:N. Cyprus': 'cy' };
  // Encuadres por continente [oeste, norte, este, sur]
  const VIEWS = {
    EU: [-25, 71, 50, 33], AF: [-26, 38, 60, -36], AS: [25, 56, 150, -11],
    NA: [-170, 72, -50, 7], SA: [-82, 13, -34, -56], OC: [110, 12, -169.5, -48],
  };

  // La proyección se gira 11° para que Samoa, Tonga y Niue queden junto a Fiyi y no partidos en el borde
  const projection = d3.geoNaturalEarth1().rotate([-11, 0]);
  const path = d3.geoPath(projection);
  let prepared = false;
  const feats = {};       // clave de silueta -> { f, main, el }
  const info = {};        // código país -> { keys:[...], point:[lon,lat] }
  let owner = {};         // clave de silueta -> código país (según el conjunto)
  let svg, gRoot, gMarkers, gRings, zoom, wrap;
  let markers = {};       // código -> <circle>
  let k0 = 1, homeT = d3.zoomIdentity, curT = d3.zoomIdentity;
  let lastView = null;    // para volver a encuadrar si cambia el tamaño
  let tapHandler = null;

  const keyOf = g => (g.id ? g.id : 'name:' + g.properties.name);

  // Polígono más grande de una silueta (para encuadrar sin irse a islas lejanas)
  function mainPolygon(f) {
    const g = f.geometry;
    if (!g || g.type !== 'MultiPolygon') return f;
    let best = null, bestA = -1;
    for (const coords of g.coordinates) {
      const p = { type: 'Feature', geometry: { type: 'Polygon', coordinates: coords } };
      const a = d3.geoArea(p);
      if (a > bestA) { bestA = a; best = p; }
    }
    return best;
  }

  // Decodifica el mapa y calcula datos geográficos (no necesita pantalla)
  function prepare() {
    if (prepared) return;
    prepared = true;
    const fc = topojson.feature(WORLD, WORLD.objects.countries);
    projection.fitSize([W, H], { type: 'Sphere' });
    for (const f of fc.features) {
      let k = keyOf(f);
      // Si dos siluetas comparten código (p. ej. Australia e islas Ashmore, ambas "036"),
      // el código se queda para la más grande y la otra se guarda por su nombre
      if (feats[k]) {
        const other = 'name:' + f.properties.name;
        if (d3.geoArea(f) > d3.geoArea(feats[k].f)) {
          feats['name:' + feats[k].f.properties.name] = feats[k];
        } else k = other;
      }
      feats[k] = { f, main: mainPolygon(f) };
    }
    for (const c of COUNTRIES) {
      info[c.c] = { keys: c.m && feats[c.m] ? [c.m] : [], point: c.p || null };
    }
  }

  // Centro geográfico [lon, lat] de un país (para buscar países cercanos)
  function lonlat(code) {
    prepare();
    const i = info[code];
    if (i.point) return i.point;
    return d3.geoCentroid(feats[i.keys[0]].main);
  }

  function build() {
    prepare();
    wrap = document.getElementById('map-wrap');
    svg = d3.select(wrap).insert('svg', ':first-child');
    gRoot = svg.append('g');
    const gC = gRoot.append('g');
    for (const k in feats) {
      feats[k].el = gC.append('path')
        .attr('class', 'country')
        .attr('d', path(feats[k].f))
        .attr('data-k', k)
        .node();
    }
    gMarkers = gRoot.append('g');
    gRings = gRoot.append('g');

    zoom = d3.zoom()
      .scaleExtent([1, 80])
      .on('zoom', e => {
        curT = e.transform;
        gRoot.attr('transform', curT);
        resizeMarkers();
      });
    svg.call(zoom).on('dblclick.zoom', null);

    svg.on('click', e => {
      if (!tapHandler) return;
      const t = e.target;
      let code = null;
      if (t.dataset && t.dataset.c) code = t.dataset.c;
      else if (t.dataset && t.dataset.k) code = owner[t.dataset.k] || null;
      if (code) tapHandler(code);
    });

    document.getElementById('map-zoom-in').onclick = () => svg.transition().duration(250).call(zoom.scaleBy, 1.8);
    document.getElementById('map-zoom-out').onclick = () => svg.transition().duration(250).call(zoom.scaleBy, 1 / 1.8);
    document.getElementById('map-zoom-reset').onclick = () => { lastView = null; home(true); };

    new ResizeObserver(() => layout()).observe(wrap);
  }

  // Ajusta el zoom al tamaño actual del contenedor
  let lastW = 0, lastH = 0;
  function layout() {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h || (w === lastW && h === lastH)) return;
    lastW = w; lastH = h;
    k0 = Math.min(w / W, h / H);
    homeT = d3.zoomIdentity.translate((w - W * k0) / 2, (h - H * k0) / 2).scale(k0);
    zoom.extent([[0, 0], [w, h]])
      .scaleExtent([k0 * 0.9, k0 * 120])
      .translateExtent([[-W * 0.1, -H * 0.15], [W * 1.1, H * 1.15]]);
    if (lastView) fit(lastView, false); else home(false);
  }

  function apply(t, animate) {
    if (animate) svg.transition().duration(750).ease(d3.easeCubicInOut).call(zoom.transform, t);
    else svg.call(zoom.transform, t);
  }

  function home(animate) { apply(homeT, animate); }

  // Encuadra unos límites [[x0,y0],[x1,y1]] en coordenadas base
  function fit(b, animate, minSpan = 0) {
    lastView = b;
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    let [[x0, y0], [x1, y1]] = b;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const bw = Math.max(x1 - x0, minSpan), bh = Math.max(y1 - y0, minSpan * 0.6);
    let k = 0.85 * Math.min(w / bw, h / bh);
    k = Math.max(k0, Math.min(k, k0 * 60));
    apply(d3.zoomIdentity.translate(w / 2 - cx * k, h / 2 - cy * k).scale(k), animate);
  }

  function boundsOf(code) {
    const i = info[code];
    const keys = Object.keys(owner).filter(k => owner[k] === code);
    let b = null;
    const add = bb => {
      if (!b) b = [[...bb[0]], [...bb[1]]];
      else {
        b[0][0] = Math.min(b[0][0], bb[0][0]); b[0][1] = Math.min(b[0][1], bb[0][1]);
        b[1][0] = Math.max(b[1][0], bb[1][0]); b[1][1] = Math.max(b[1][1], bb[1][1]);
      }
    };
    // Solo el polígono principal de la silueta propia del país (o su punto)
    if (i.point) { const p = projection(i.point); add([p, p]); }
    else if (i.keys.length) add(path.bounds(feats[i.keys[0]].main));
    // Siluetas unidas (p. ej. Somalilandia dentro de Somalia en modo ONU)
    for (const k of keys) if (!i.keys.includes(k)) add(path.bounds(feats[k].main));
    return b;
  }

  function centerOf(code) {
    const i = info[code];
    if (i.point) return projection(i.point);
    return path.centroid(feats[i.keys[0]].main);
  }

  function isSmall(code) {
    const i = info[code];
    if (!i.keys.length) return true;
    const f = feats[i.keys[0]];
    const a = path.area(f.f);
    const bb = path.bounds(f.main);
    return a < SMALL_AREA || Math.max(bb[1][0] - bb[0][0], bb[1][1] - bb[0][1]) < 5;
  }

  // Elige qué países se pueden tocar según el conjunto (ONU o ONU + no reconocidos)
  function setSet(codes, setKey) {
    if (!svg) build();
    owner = {};
    for (const code of codes) for (const k of info[code].keys) owner[k] = code;
    if (setKey === 'un') for (const k in MERGE_UN) owner[k] = MERGE_UN[k];
    for (const k in feats) feats[k].el.classList.toggle('play', !!owner[k]);

    gMarkers.selectAll('*').remove();
    markers = {};
    const small = codes.filter(isSmall)
      .map(c => ({ c, a: info[c].keys.length ? path.area(feats[info[c].keys[0]].f) : 0 }))
      .sort((a, b) => b.a - a.a);                   // los más pequeños encima
    for (const { c } of small) {
      const [x, y] = centerOf(c);
      markers[c] = gMarkers.append('circle')
        .attr('class', 'marker')
        .attr('cx', x).attr('cy', y)
        .attr('data-c', c)
        .node();
    }
    resizeMarkers();
  }

  function resizeMarkers() {
    const k = curT.k || 1;
    // Al acercar mucho, el círculo se hace un poco más pequeño para no tapar a los vecinos
    const r = (curT.k > k0 * 10 ? MARKER_R * 0.7 : MARKER_R) / k;
    for (const c in markers) markers[c].setAttribute('r', r);
    gRings.selectAll('circle').attr('r', 18 / k);
  }

  function elementsOf(code) {
    const els = [];
    for (const k in owner) if (owner[k] === code) els.push(feats[k].el);
    if (markers[code]) els.push(markers[code]);
    return els;
  }

  function mark(code, cls) {
    for (const el of elementsOf(code)) el.classList.add(cls);
    if (isSmall(code) && (cls === 'hl' || cls === 'correct')) {
      const [x, y] = centerOf(code);
      gRings.append('circle').attr('class', 'ring' + (cls === 'correct' ? ' ok' : ''))
        .attr('cx', x).attr('cy', y).attr('r', 18 / (curT.k || 1));
    }
  }
  function unmark(cls) {
    wrap.querySelectorAll('.' + cls).forEach(el => el.classList.remove(cls));
  }
  function clear() {
    if (!svg) return;
    ['hl', 'sel', 'correct', 'wrong'].forEach(unmark);
    gRings.selectAll('*').remove();
  }

  return {
    prepare,
    lonlat,
    setSet,
    // Mueve el mapa dentro de un contenedor de la pantalla
    mount(container) {
      if (!svg) build();
      container.appendChild(wrap);
      layout();
    },
    unmount() {
      if (wrap) document.getElementById('map-holder').appendChild(wrap);
      tapHandler = null;
    },
    clear,
    mark,
    unmark,
    // Encuadra uno o varios países
    focus(codes, animate = true, minSpan = 70) {
      let b = null;
      for (const c of codes) {
        const bb = boundsOf(c);
        if (!bb) continue;
        b = b ? [[Math.min(b[0][0], bb[0][0]), Math.min(b[0][1], bb[0][1])], [Math.max(b[1][0], bb[1][0]), Math.max(b[1][1], bb[1][1])]] : bb;
      }
      if (b) fit(b, animate, minSpan);
    },
    // Encuadra los continentes elegidos (o el mundo entero)
    focusContinents(conts, animate = false) {
      if (!conts || conts.length >= 6) { lastView = null; home(animate); return; }
      let b = null;
      for (const k of conts) {
        const [w, n, e, s] = VIEWS[k];
        const bb = [[projection([w, 0])[0], projection([0, n])[1]], [projection([e, 0])[0], projection([0, s])[1]]];
        b = b ? [[Math.min(b[0][0], bb[0][0]), Math.min(b[0][1], bb[0][1])], [Math.max(b[1][0], bb[1][0]), Math.max(b[1][1], bb[1][1])]] : bb;
      }
      fit(b, animate);
    },
    setTap(handler) {
      tapHandler = handler;
      wrap.classList.toggle('tap', !!handler);
    },
  };
})();
