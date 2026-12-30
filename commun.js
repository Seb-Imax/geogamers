/* Briques communes : outils, vue 360, carte interactive, classement, timer cube, score. */
window.GEO = (function () {
  const $ = (s, r) => (r || document).querySelector(s);

  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === false || v == null) continue;
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
    return e;
  }

  const lien = (page, p) => {
    const u = new URLSearchParams(p || {});
    const db = new URLSearchParams(location.search).get("db");
    if (db) u.set("db", db);
    const s = u.toString();
    return page + (s ? "?" + s : "");
  };

  const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const nouveauCode = () => Array.from({ length: 4 }, () => ALPHA[(Math.random() * ALPHA.length) | 0]).join("");
  const aleaId = () => Math.random().toString(36).slice(2, 10);
  const COULEURS = ["#ff4fa3", "#4fd1ff", "#ffd24f", "#7dff6b", "#b48cff", "#ff9a33", "#4fffd0", "#f8383d"];
  /* les joueurs de la soiree : leur prenom est impose (Géo le dit a voix haute). Pour en changer un : ici, et refaire ses enregistrements */
  const PRENOMS = [{ id: "yann", nom: "Yann" }, { id: "theo", nom: "Théo" }, { id: "jayson", nom: "Jayson" }];
  const CHOIX_COULEURS = [0, 1, 2, 4, 5, 7];      // rose, bleu, jaune, violet, orange, rouge : ni vert ni turquoise, reserves a la bonne reponse et aux boutons
  const NOMS_COULEURS = { 0: "rose", 1: "bleu", 2: "jaune", 4: "violet", 5: "orange", 7: "rouge" };

  const lireJSON = async (u) => { const r = await fetch(u, { cache: "no-cache" }); if (!r.ok) throw new Error(u + " " + r.status); return r.json(); };
  const valeurs = (o) => Object.entries(o || {}).map(([id, v]) => Object.assign({ id }, v));

  function charger(url) {
    return new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error("image " + url)); i.src = url; });
  }

  /* un jeu peut avoir plusieurs "niveaux" (cartes) : ex. Call of Duty -> Nuketown, Cargo...
     chaque niveau a son nom, sa mini-carte et son echelle */
  const niveauDe = (jeu, manche) => ((jeu || {}).niveaux || []).find((n) => manche && n.id === manche.niveau) || null;
  /* tolerance du placement selon la taille de la carte : plus la carte est petite, plus il faut etre precis.
     Points du placement = 100 x exp(-distance / tolerance), la distance etant en fraction de la largeur de la carte. */
  const TAILLES = { "tres-petite": 0.045, petite: 0.06, moyenne: 0.08, grande: 0.12, immense: 0.2 };
  /* carte et echelle effectives d'une manche (ne servent que si le jeu repondu est le bon) */
  const carteDe = (jeu, manche) => {
    jeu = jeu || {};
    if (!manche || manche.jeu !== jeu.id) return { carte: jeu.carte, echelle: jeu.echelle };
    const niv = niveauDe(jeu, manche);
    const tol = (o) => o && (o.echelle || TAILLES[o.taille]);
    return { carte: manche.carte !== undefined ? manche.carte : ((niv && niv.carte) || jeu.carte), echelle: tol(manche) || tol(niv) || tol(jeu) };
  };
  /* cette manche demande-t-elle aussi le nom de la carte ? (choix du maitre dans la salle d'attente) */
  const demandeNiveau = (cfg, manche) => !!manche && !!manche.niveau && !!((cfg || {}).niveaux || {})[manche.id];

  /* ---------- le joueur ECRIT le nom du jeu : reconnaissance tolerante ---------- */
  /* chiffres romains : « Assassin's Creed III » ne doit pas passer pour « IV », et « Black Ops II » vaut « Black Ops 2 » */
  const ROMAINS = { ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9 };
  const net = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['\u2019`]/g, "").replace(/\b(ii|iii|iv|v|vi|vii|viii|ix)\b/g, (r) => ROMAINS[r]).replace(/[^a-z0-9]+/g, "");
  function lev(a, b) {
    if (a === b) return 0;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let k = 1; k <= b.length; k++) cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  const chiffres = (t) => (String(t).match(/\d+/g) || []).join("-");   // "black ops 3" ne doit jamais valider "black ops 2"
  const tolerance = (n) => (n <= 4 ? 0 : n <= 8 ? 1 : n <= 14 ? 2 : 3);
  /** trouverNiveau(texte, niveaux) -> id de la carte reconnue, ou null */
  const toleranceCarte = (n) => (n <= 3 ? 0 : n <= 7 ? 1 : n <= 12 ? 2 : 3);   // noms de cartes souvent courts
  function trouverNiveau(texte, niveaux) {
    const t = net(texte); if (!t) return null;
    let best = null;
    for (const n of niveaux || []) for (const a of [n.nom].concat(n.alias || [])) {
      const k = net(a); if (!k || chiffres(k) !== chiffres(t)) continue;
      const d = lev(t, k);
      if (d <= toleranceCarte(k.length) && (!best || d < best.d)) best = { id: n.id, d };
    }
    return best ? best.id : null;
  }
  /** 6 propositions tirees au sort mais identiques pour tous : la bonne + des leurres */
  function propositions(graine, niveaux, bonId, combien) {
    const liste = (niveaux || []).slice(); combien = combien || 6;
    if (liste.length <= combien) return melanger(liste, graine);
    const bon = liste.find((n) => n.id === bonId);
    const autres = melanger(liste.filter((n) => n.id !== bonId), graine).slice(0, combien - (bon ? 1 : 0));
    return melanger(bon ? [bon].concat(autres) : autres, graine + "x");
  }
  function melanger(t, graine) {
    let h = 2166136261; for (const c of String(graine)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    const a = t.slice();
    for (let i = a.length - 1; i > 0; i--) { h = (Math.imul(h, 48271) + 11) >>> 0; const k = h % (i + 1); [a[i], a[k]] = [a[k], a[i]]; }
    return a;
  }

  /** trouverJeu(texte, jeux, attendu) -> { id } | { famille: true } (ex. "call of duty" seul : titre a preciser) | { id: null }
      attendu = le jeu de la manche : quand un jeu porte le nom de sa saga (« Red Dead Redemption »), son nom exact est bon pendant sa manche et « a preciser » pendant celle de la suite */
  function trouverJeu(texte, jeux, attendu) {
    const t = net(texte); if (!t) return { id: null };
    const ici = jeux.find((j) => j.id === attendu); if (ici && [ici.nom].concat(ici.alias || []).some((a) => net(a) === t)) return { id: attendu };
    for (const j of jeux) if ((j.famille || []).some((f) => net(f) === t)) return { famille: true, id: null };
    let best = null;
    for (const j of jeux) for (const a of [j.nom].concat(j.alias || [])) {
      const n = net(a); if (!n || chiffres(n) !== chiffres(t)) continue;
      const d = lev(t, n);
      if (d <= tolerance(n.length) && (!best || d < best.d || (d === best.d && j.id === attendu))) best = { id: j.id, d };
    }
    /* nom de saga seul mais mal ecrit (« asasin creed ») : pareil, on demande le titre exact */
    for (const j of jeux) for (const f of j.famille || []) { const n = net(f), d = lev(t, n); if (n.length > 7 && chiffres(n) === chiffres(t) && d <= 2 && (!best || d < best.d || (d === best.d && best.id !== attendu))) return { famille: true, id: null }; }
    return { id: best ? best.id : null };
  }

  /* ---------- score ---------- */
  const BAREME = { precision: 100, vitesse: 0, jeu: 100, niveau: 50 };
  /* niveau de difficulte d'une manche (choisi dans le salon) : multiplie tous les points de la manche */
  const COEFS = { 1: 1, 2: 2, 3: 3 };
  const difficulteDe = (config, idManche) => +(((config || {}).difficultes || {})[idManche]) || 1;
  const coefDe = (config, idManche) => COEFS[difficulteDe(config, idManche)] || 1;   // jeu trouve 100, placement jusqu'a 100, nom de la carte : bonus 50 (25 avec les propositions)
  const ptsNiveauPour = (aide, b) => Math.round(((b || BAREME).niveau) * (aide ? 0.5 : 1));
  function points({ jeuOk, d, echelle, reste, bareme }) {
    const b = bareme || BAREME;
    if (!jeuOk) return { pts: 0, acc: 0, base: 0, bonus: 0 };
    const acc = Math.exp(-d / (echelle || 0.15));
    const base = Math.round(b.precision * acc);
    const bonus = Math.round(b.vitesse * acc * Math.max(0, Math.min(1, reste)));
    return { pts: base + bonus, acc, base, bonus };
  }

  /* ---------- panorama 360 (WebGL) ---------- */
  function Pano(canvas, opts) {
    opts = opts || {};
    const gl = canvas.getContext("webgl");
    if (!gl) return null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0,1);}"));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER,
      "precision highp float;varying vec2 q;uniform sampler2D s;uniform float y,x,a,f;" +
      "void main(){vec3 d=normalize(vec3(q.x*a*f,q.y*f,1.));" +
      "d=vec3(d.x,d.y*cos(x)+d.z*sin(x),d.z*cos(x)-d.y*sin(x));" +
      "d=vec3(d.x*cos(y)+d.z*sin(y),d.y,d.z*cos(y)-d.x*sin(y));" +
      "gl_FragColor=texture2D(s,vec2(fract(atan(d.x,d.z)/6.2831853+.5),.5-asin(d.y)/3.14159265));}"));
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const U = (n) => gl.getUniformLocation(pr, n);

    let yaw = 0, pitch = 0, fov = 0.9, pret = false, surVue = null;
    const signaler = () => { if (surVue) surVue({ y: yaw, x: pitch, f: fov }); };
    function dessiner() {
      const r = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(canvas.clientWidth * r)), hh = Math.max(1, Math.round(canvas.clientHeight * r));
      if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; }
      gl.viewport(0, 0, w, hh);
      gl.uniform1f(U("y"), yaw); gl.uniform1f(U("x"), pitch);
      gl.uniform1f(U("a"), w / hh); gl.uniform1f(U("f"), fov);
      gl.clearColor(0.04, 0.05, 0.11, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      if (pret) gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    async function chargerImage(url) {
      pret = false; dessiner();
      const img = await charger(url);
      const m = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
      let src = img;
      if (img.naturalWidth > m) {
        const c = document.createElement("canvas"); c.width = m; c.height = m / 2;
        c.getContext("2d").drawImage(img, 0, 0, m, m / 2); src = c;
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
      pret = true; yaw = 0; pitch = 0; fov = 0.9; dessiner(); signaler();
    }
    const api = { charger: chargerImage, dessiner,
      vue: () => ({ y: yaw, x: pitch, f: fov }),
      regler(v) { if (!v) return; yaw = +v.y || 0; pitch = +v.x || 0; fov = +v.f || 0.9; dessiner(); },
      surVue(f) { surVue = f; } };
    if (opts.interactif === false) { new ResizeObserver(dessiner).observe(canvas); return api; }

    // gestes : glisser pour tourner, pincer / molette pour zoomer
    const pts = new Map(); let d0 = 0;
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a.x - b.x, a.y - b.y); }
    });
    canvas.addEventListener("pointermove", (e) => {
      const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size === 1) {
        const k = 2 * fov / canvas.clientHeight;
        yaw -= (e.clientX - p.x) * k;
        pitch = Math.max(-1.5, Math.min(1.5, pitch + (e.clientY - p.y) * k));
      }
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]; const d1 = Math.hypot(a.x - b.x, a.y - b.y);
        if (d0 > 0) fov = Math.max(0.3, Math.min(1.6, fov * d0 / d1));
        d0 = d1;
      }
      dessiner(); signaler();
    });
    const fin = (e) => { pts.delete(e.pointerId); };
    canvas.addEventListener("pointerup", fin); canvas.addEventListener("pointercancel", fin);
    canvas.addEventListener("wheel", (e) => { e.preventDefault(); fov = Math.max(0.3, Math.min(1.6, fov * (1 + e.deltaY * 0.001))); dessiner(); signaler(); }, { passive: false });
    new ResizeObserver(dessiner).observe(canvas);

    return api;
  }

  /* ---------- carte interactive ---------- */
  /* o.fenetre (tele) : la marge de droite reste a Géo, meme quand la carte est agrandie ; elle s'etend alors vers la gauche */
  function Carte(host, o) {
    const fenetre = !!(o || {}).fenetre;
    host.classList.add("carte");
    host.innerHTML = '<div class="repere"></div><div class="vp"><div class="mono"><img draggable="false" alt=""><svg class="liens" viewBox="0 0 100 100" preserveAspectRatio="none"></svg><div class="pins"></div></div></div>' +
      '<div class="zoomb"><button type="button" data-z="+" aria-label="Zoom avant">+</button><button type="button" data-z="-" aria-label="Zoom arriere">−</button></div>';
    const vp = $(".vp", host), mono = $(".mono", host), img = $("img", host), svg = $(".liens", host), pins = $(".pins", host), repere = $(".repere", host);
    let W = 0, H = 0, s = 1, tx = 0, ty = 0, onTap = null, ratio = 1, film = 0;
    const large = () => fenetre ? (vp.clientWidth + W) / 2 : vp.clientWidth;      // jusqu'ou la carte peut aller a droite

    function appliquer() { mono.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + s + ")"; mono.style.setProperty("--inv", 1 / s); caler(); }
    /* les etiquettes restent entieres : poussees vers l'interieur pres d'un bord, retournees si elles depassent en haut ou en bas */
    function caler() {
      const vw = vp.clientWidth, vh = vp.clientHeight; if (!vw || !W) return; const g = Math.max(0, tx), dr = Math.min(large(), tx + W * s);      // bords visibles de la carte : a cote, c'est la place de Géo
      for (const p of pins.children) {
        const e = p.querySelector(":scope > span"); if (!e) continue; const x = tx + parseFloat(p.style.left) / 100 * W * s, y = ty + parseFloat(p.style.top) / 100 * H * s, d = e.offsetWidth / 2 + 6, ht = e.offsetHeight + 16, dedans = x >= 0 && x <= dr;
        p._dx = dedans ? Math.max(0, d - (x - g)) - Math.max(0, x + d - dr) : 0; e.style.setProperty("--dx", p._dx + "px");
        if (!p.classList.contains("cible")) { p.classList.toggle("retourne", y < ht && y + ht < vh); continue; }
        /* « Bonne réponse » : dessous, dessus, ou un peu plus loin, la ou elle ne cache aucun point */
        const autres = [...pins.children].filter((q) => q !== p).map((q) => [tx + parseFloat(q.style.left) / 100 * W * s, ty + parseFloat(q.style.top) / 100 * H * s]); let m = null;
        for (const [sens, plus] of [[1, 0], [-1, 0], [1, 24], [-1, 24]]) {
          const milieu = y + sens * (ht / 2 + 5 + plus), n = autres.filter(([a, b]) => Math.abs(a - x - p._dx) < d + 4 && Math.abs(b - milieu) < ht / 2 + 1).length + (sens > 0 ? y + ht + plus > vh : y < ht + plus ? 1 : 0) * 9; if (!m || n < m[0]) m = [n, sens, plus];
        }
        p.classList.toggle("retourne", m[1] < 0); p._dy = m[1] * m[2]; e.style.setProperty("--dy", p._dy + "px");
      }
      ranger(vw, vh, g, dr);
    }
    /* les photos des joueurs : chacune flotte pres de son point, reliee par une tige. Points colles : elles s'ecartent, sans se toucher ni couvrir un autre point, la bonne reponse ou le bord */
    function ranger(vw, vh, g, dr) {
      const L = [], murs = [], pts = [], xy = (p) => [tx + parseFloat(p.style.left) / 100 * W * s, ty + parseFloat(p.style.top) / 100 * H * s];
      for (const p of pins.children) {
        const [x, y] = xy(p), t = p.querySelector(":scope > .tete"); pts.push([x, y, p]); if (t) { L.push({ p, t, x, y, w: t.offsetWidth / 2 + 4, h: t.offsetHeight / 2 + 4, r: t.offsetWidth / 2 + 15, c: p.dataset.roi ? t.offsetWidth * .4 : 0 }); continue; }
        const e = p.querySelector(":scope > span"); if (e) { const hh = e.offsetHeight / 2, haut = p.classList.contains("cible") === p.classList.contains("retourne"); murs.push([x + (parseFloat(e.style.getPropertyValue("--dx")) || 0), y + (haut ? -1 : 1) * (hh + 13) + (p._dy || 0), e.offsetWidth / 2 + 3, hh + 3]); }
      }
      const zb = $(".zoomb", host); if (zb.offsetWidth) murs.push([zb.offsetLeft + zb.offsetWidth / 2, zb.offsetTop + zb.offsetHeight / 2, zb.offsetWidth / 2 + 4, zb.offsetHeight / 2 + 4]);
      if (!L.length) return; const visible = (o) => o.x >= g && o.x <= dr && o.y >= 0 && o.y <= vh, chev = (ax, ay, aw, ah, bx, by, bw, bh) => Math.max(0, Math.min(ax + aw, bx + bw) - Math.max(ax - aw, bx - bw)) * Math.max(0, Math.min(ay + ah, by + bh) - Math.max(ay - ah, by - bh));
      const cout = (o, a, k) => {
        const d = o.r * k, X = o.x + Math.cos(a) * d, Y = o.y + Math.sin(a) * d; let c = (k - 1) * 260 + (1 + Math.sin(a)) * 60 + (o.a != null ? Math.min(60, (Math.abs(Math.cos(a) - Math.cos(o.a)) + Math.abs(Math.sin(a) - Math.sin(o.a))) * 40 + Math.abs(k - o.k) * 40) : 0);      // au plus pres, plutot au-dessus, et sans changer de place pour rien
        c += chev(X, Y, o.w - 4, o.h - 4, o.x, o.y, 9, 9) * 6;      // son propre point reste visible sous l'etiquette de ses points
        for (const q of L) if (q !== o && q.X != null) { c += chev(X, Y - o.c / 2, o.w, o.h + o.c / 2, q.X, q.Y - q.c / 2, q.w, q.h + q.c / 2) * 6; if (surTige(q.x, q.y, q.X, q.Y, X, Y, o.w - 4)) c += 500; if (surTige(o.x, o.y, X, Y, q.X, q.Y, q.w - 4)) c += 500; }
        for (const m of murs) c += chev(X, Y - o.c / 2, o.w, o.h + o.c / 2, ...m) * 6; for (const [x, y, p] of pts) if (p !== o.p) { const e = Math.hypot(X - x, Y - y) - o.w - 7; if (e < 0) c += 300 - e * 20; }
        if (visible(o)) c += (Math.max(0, g + o.w - X) + Math.max(0, X + o.w - dr) + Math.max(0, o.h + o.c - Y) + Math.max(0, Y + o.h - vh)) * 220; return [c, X, Y];
      };
      for (const o of L) { const d = o.p.dataset; if (d.a) { o.a = +d.a; o.k = +d.k; } }
      for (let tour = 0; tour < 6; tour++) for (const o of L) { let m = null; for (let i = 0; i < 24; i++) for (const k of [1, 1.35, 1.8, 2.4, 3.1]) { const a = i * Math.PI / 12, [c, X, Y] = cout(o, a, k); if (!m || c < m[0] - 1e-6) m = [c, X, Y, a, k]; } o.n = m; o.X = m[1]; o.Y = m[2]; }
      for (const o of L) { const [, X, Y, a, k] = o.n; o.p.dataset.a = a; o.p.dataset.k = k; tenir(o.p, X - o.x, Y - o.y); }
    }
    /* la photo a (ax, ay) de son point, et la tige qui les relie */
    function tenir(p, ax, ay) {
      let deg = Math.atan2(ay, ax) * 180 / Math.PI; if (p._o) deg += Math.round((p._o[2] - deg) / 360) * 360; p._o = [ax, ay, deg];
      p.style.setProperty("--ax", ax.toFixed(1) + "px"); p.style.setProperty("--ay", ay.toFixed(1) + "px"); p.style.setProperty("--long", Math.hypot(ax, ay).toFixed(1) + "px"); p.style.setProperty("--deg", deg.toFixed(1) + "deg");
    }
    const surTige = (x1, y1, x2, y2, cx, cy, r) => { const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / l)); return Math.hypot(x1 + dx * u - cx, y1 + dy * u - cy) < r; };
    function borner() {
      const vw = large(), vh = vp.clientHeight, sw = W * s, sh = H * s;
      tx = fenetre ? (sw <= vw ? vw - sw : Math.min(0, Math.max(vw - sw, tx))) : sw <= vw ? (vw - sw) / 2 : Math.min(0, Math.max(vw - sw, tx));
      ty = sh <= vh ? (vh - sh) / 2 : Math.min(0, Math.max(vh - sh, ty));
    }
    function ajuster() {
      const vw = vp.clientWidth, vh = vp.clientHeight;
      if (!img.naturalWidth || !vw || !vh) return;
      const b = Math.min(vw / img.naturalWidth, vh / img.naturalHeight);
      W = img.naturalWidth * b; H = img.naturalHeight * b; ratio = img.naturalHeight / img.naturalWidth;
      mono.style.width = W + "px"; mono.style.height = H + "px"; borner(); appliquer();
      repere.style.cssText = "left:" + (vw - W) / 2 + "px;top:" + (vh - H) / 2 + "px;width:" + W + "px;height:" + H + "px"; vp.style.clipPath = fenetre ? "inset(0 " + (vw - large()) + "px 0 0)" : "";
    }
    /* ---------- la camera : elle avance doucement vers des points, puis s'y arrete ---------- */
    /* le cadre qui montre ces points avec leurs photos : { s, tx, ty }, s = 1 pour la carte entiere */
    function cadre(L) {
      const vw = large(), vh = vp.clientHeight, tete = (pins.querySelector(".pin-av") || {}).offsetWidth || 40;
      const xs = L.map((p) => p.x * W), ys = L.map((p) => p.y * H), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), mx = tete * 1.7, mh = tete * 2.5, mb = tete * 1.1;
      const fin = Math.max(2.2, Math.min(3, 1.8 * img.naturalWidth / W)), tient = Math.min((vw - 2 * mx) / Math.max(1, x1 - x0), (vh - mh - mb) / Math.max(1, y1 - y0)), k = Math.max(1, Math.min(fin, tient));      // au-dela de fin, l'image serait floue
      return { s: k, serre: tient / fin, tx: vw / 2 - (x0 + x1) / 2 * k, ty: mh + (vh - mh - mb) / 2 - (y0 + y1) / 2 * k };
    }
    /* v = null : retour a la carte entiere. Les photos glissent en meme temps, en ligne droite : elles ne se croisent jamais */
    function viser(v, duree) {
      const n = ++film, P0 = [...pins.children], haut = (p) => { const l = p.querySelector(":scope > span"); return l ? (p.classList.contains("retourne") === p.classList.contains("cible") ? -6 - l.offsetHeight : p.offsetHeight + 7) : 0; }, lire = () => P0.map((p) => [p._o && p._o.slice(), p._dx || 0, haut(p) + (p._dy || 0)]), d = [s, tx, ty], avant = lire();
      host.classList.add("vise"); s = v ? v.s : 1; tx = v ? v.tx : 0; ty = v ? v.ty : 0; borner(); const a = [s, tx, ty]; appliquer(); const apres = lire(), bases = P0.map(haut), t0 = performance.now(), mel = (x, y, e) => x + (y - x) * e;
      const pas = (t) => {
        if (n !== film) return; const k = Math.min(1, Math.max(0, (t - t0) / duree)), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        s = mel(d[0], a[0], e); tx = mel(d[1], a[1], e); ty = mel(d[2], a[2], e); mono.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + s + ")"; mono.style.setProperty("--inv", 1 / s);
        P0.forEach((p, i) => { const [o1, x1, y1] = avant[i], [o2, x2, y2] = apres[i]; if (o1 && o2) tenir(p, mel(o1[0], o2[0], e), mel(o1[1], o2[1], e)); const l = p.querySelector(":scope > span"); if (l) { l.style.setProperty("--dx", (p._dx = mel(x1, x2, e)) + "px"); l.style.setProperty("--dy", (p._dy = mel(y1, y2, e) - bases[i]) + "px"); } });
        if (k < 1) requestAnimationFrame(pas); else host.classList.remove("vise");
      };
      pas(t0);
    }
    let surGeste = null;
    function aLaMain() { film++; if (host.classList.contains("vise")) { host.classList.remove("vise"); borner(); appliquer(); } if (surGeste) surGeste(); }      // des qu'on touche la carte, la camera la laisse
    function zoomer(f, cx, cy) {
      const ns = Math.min(8, Math.max(1, s * f)), k = ns / s;
      tx = cx - (cx - tx) * k; ty = cy - (cy - ty) * k; s = ns; borner(); appliquer();
    }
    img.addEventListener("load", () => { s = 1; tx = ty = 0; ajuster(); });
    new ResizeObserver(ajuster).observe(vp);

    const P = new Map(); let dep = null, bouge = false, d0 = 0;
    vp.addEventListener("pointerdown", (e) => {
      aLaMain(); vp.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (P.size === 1) { bouge = false; dep = { x: e.clientX, y: e.clientY, tx, ty }; }
      else { bouge = true; const [a, b] = [...P.values()]; d0 = Math.hypot(a.x - b.x, a.y - b.y); }
    });
    vp.addEventListener("pointermove", (e) => {
      const p = P.get(e.pointerId); if (!p) return;
      p.x = e.clientX; p.y = e.clientY;
      if (P.size === 1 && dep) {
        const dx = e.clientX - dep.x, dy = e.clientY - dep.y;
        if (!bouge && Math.hypot(dx, dy) > 8) bouge = true;
        if (bouge) { tx = dep.tx + dx; ty = dep.ty + dy; borner(); appliquer(); }
      } else if (P.size === 2) {
        const [a, b] = [...P.values()], d1 = Math.hypot(a.x - b.x, a.y - b.y), r = vp.getBoundingClientRect();
        if (d0 > 0) zoomer(d1 / d0, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
        d0 = d1;
      }
    });
    function leve(e) {
      const etait = P.size; P.delete(e.pointerId);
      if (e.type === "pointerup" && etait === 1 && !bouge && onTap) {
        const r = mono.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        if (x >= 0 && x <= 1 && y >= 0 && y <= 1) onTap({ x, y });
      }
      if (P.size === 1) { const q = [...P.values()][0]; dep = { x: q.x, y: q.y, tx, ty }; bouge = true; }
    }
    vp.addEventListener("pointerup", leve); vp.addEventListener("pointercancel", leve);
    vp.addEventListener("wheel", (e) => { e.preventDefault(); aLaMain(); const r = vp.getBoundingClientRect(); zoomer(e.deltaY < 0 ? 1.25 : 0.8, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    host.querySelectorAll(".zoomb button").forEach((b) => b.addEventListener("click", () => { aLaMain(); zoomer(b.dataset.z === "+" ? 1.5 : 1 / 1.5, large() / 2, vp.clientHeight / 2); }));

    let minuteurs = [];
    /* un point sur la carte. Un joueur : son point exact, et sa photo cerclee de sa couleur (jamais son nom : trop large quand les points se touchent) ; m.gain : ses points, sous la photo */
    function pinDe(m, rv, t) {
      const tete = m.joueur ? h("div", { class: "tete", title: m.joueur.nom || "?" }, avatar(m.joueur, "pin-av"), m.gain ? h("em", {}, m.gain) : null) : null;
      return h("div", { class: "pin " + (m.type || "point") + (rv ? " rv" : ""), style: "left:" + m.x * 100 + "%;top:" + m.y * 100 + "%;--c:" + (m.couleur || "#ff4fa3") + (rv ? ";--d:" + (t || 0) + "ms" : "") }, tete ? h("b") : null, h("i"), tete || (m.etiquette ? h("span", {}, m.etiquette) : null));
    }
    /* opts.revelation : les points des joueurs tombent un par un (du plus loin au plus proche),
       puis la bonne reponse apparait et les traits se dessinent. Renvoie la duree totale (ms). */
    function marques(liste, liens, opts) {
      opts = opts || {};
      minuteurs.forEach(clearTimeout); minuteurs = [];
      pins.textContent = ""; svg.textContent = "";
      const rv = !!opts.revelation, PAS = 650, DEBUT = 500;
      const joueurs = (liste || []).filter((m) => m.type !== "cible"), cible = (liste || []).find((m) => m.type === "cible");
      const tCible = DEBUT + joueurs.length * PAS + (joueurs.length ? 250 : 0), tTraits = tCible + 450;
      const plus = (f, t) => minuteurs.push(setTimeout(f, t));
      const poser = (m, t) => pins.append(pinDe(m, rv, t));
      joueurs.forEach((m, i) => { const t = DEBUT + i * PAS; poser(m, t); if (rv && opts.son) plus(() => Son.jouer("pop"), t); });
      if (cible) { poser(cible, rv ? tCible : 0); requestAnimationFrame(caler); if (rv && opts.son) plus(() => Son.jouer("cible"), tCible); }
      for (const l of liens || []) {
        const ln = document.createElementNS("http://www.w3.org/2000/svg", "line");
        ln.setAttribute("x1", l.a.x * 100); ln.setAttribute("y1", l.a.y * 100);
        ln.setAttribute("stroke", l.couleur || "#fff");
        const fin = () => { ln.setAttribute("x2", l.b.x * 100); ln.setAttribute("y2", l.b.y * 100); };
        if (rv) {   // le trait part du joueur et file vers la bonne reponse
          ln.setAttribute("x2", l.a.x * 100); ln.setAttribute("y2", l.a.y * 100);
          plus(() => {
            const t0 = performance.now(), D = 600;
            const pas = (t) => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
              ln.setAttribute("x2", (l.a.x + (l.b.x - l.a.x) * e) * 100); ln.setAttribute("y2", (l.a.y + (l.b.y - l.a.y) * e) * 100);
              if (k < 1) requestAnimationFrame(pas); };
            requestAnimationFrame(pas);
          }, tTraits);
        } else fin();
        svg.append(ln);
      }
      return rv ? tTraits + 700 : 0;
    }
    /* revelation au rythme du maitre : on ajoute un point (avec sa chute) puis son trait vers la bonne reponse */
    function ajouterPin(m, anim, delai) {
      const pin = pinDe(m, anim, delai || 0); pins.append(pin); caler(); return pin;
    }
    function ajouterTrait(l, delai) {
      const ln = document.createElementNS("http://www.w3.org/2000/svg", "line");
      ln.setAttribute("x1", l.a.x * 100); ln.setAttribute("y1", l.a.y * 100); ln.setAttribute("x2", l.a.x * 100); ln.setAttribute("y2", l.a.y * 100);
      ln.setAttribute("stroke", l.couleur || "#fff");
      svg.append(ln);
      minuteurs.push(setTimeout(() => {
        const t0 = performance.now(), D = 650;
        const pas = (t) => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
          ln.setAttribute("x2", (l.a.x + (l.b.x - l.a.x) * e) * 100); ln.setAttribute("y2", (l.a.y + (l.b.y - l.a.y) * e) * 100);
          if (k < 1) requestAnimationFrame(pas); };
        requestAnimationFrame(pas);
      }, delai || 0));
    }
    /* la couronne du plus proche : elle tombe sur sa photo */
    function couronner(pin) {
      const t = pin && pin.querySelector(":scope > .tete"); if (!t || t.querySelector(".couronne")) return;
      const c = h("div", { class: "couronne" }); c.innerHTML = '<svg viewBox="0 0 44 32" aria-label="Le plus proche"><path d="M4 9.5 13 17 22 4l9 13 9-7.5-3.6 17.2a2 2 0 0 1-2 1.6H9.6a2 2 0 0 1-2-1.6Z"/></svg>'; t.append(c);
    }
    function vider() { minuteurs.forEach(clearTimeout); minuteurs = []; pins.textContent = ""; svg.textContent = ""; }
    return {
      image(url) { return new Promise((ok) => { img.onload = () => { s = 1; tx = ty = 0; ajuster(); ok(); }; img.src = url || ""; if (!url) ok(); }); },
      surTouche(f) { onTap = f; },
      marques, ajouterPin, ajouterTrait, vider, caler, cadre, viser, couronner, echelle: () => s, surGeste(f) { surGeste = f; },
      ratio: () => ratio,
      ajuster
    };
  }

  /* ---------- revelation d'une manche, au rythme du maitre ----------
     res.vus = { idJoueur: heure } : joueurs reveles par le maitre, dans l'ordre qu'il choisit ; leur point tombe sur la carte.
     res.cibleVue : le maitre a revele la bonne reponse ; les traits filent alors vers elle et les scores s'ajoutent.
     Avant la bonne reponse, aucun score n'est montre : il trahirait qui est le plus proche. */
  /* les points d'une manche ne comptent dans le classement affiche qu'une fois reveles */
  function totaux(res, joueurs) {
    const vus = res.vus || {}, ok = !!res.cibleVue, avant = {}, aff = {}, liste = {};
    for (const j of valeurs(joueurs)) {
      const g = (((res.details || {})[j.id] || {}).pts) || 0;
      avant[j.id] = (j.total || 0) - g; aff[j.id] = avant[j.id] + (ok && vus[j.id] ? g : 0);
      liste[j.id] = Object.assign({}, j, { total: aff[j.id] });
    }
    return { avant, aff, liste };
  }
  function Revelation(zone, classement, opts) {
    opts = opts || {};
    let etat = { idx: -1 };
    const couleurDe = (j) => COULEURS[((j || {}).couleur || 0) % COULEURS.length];
    const avecTotal = (joueurs, tot) => Object.fromEntries(valeurs(joueurs).map((j) => [j.id, Object.assign({}, j, { total: tot[j.id] })]));
    /* tout le monde est groupe : la carte reste agrandie sur le groupe. Sinon, un coup d'oeil sur les deux plus proches (ou le meilleur, s'il est presque dessus), et retour a la carte entiere.
       La couronne attend que tous les joueurs soient reveles : elle ne change jamais de tete */
    const DUREE = 1500, REGARD = 3200;
    function approcher(e, res, joueurs, delai) {
      const L = [...e.montres].filter(([, pin]) => pin).map(([id, pin]) => Object.assign({ pin }, res.details[id])).sort((a, b) => (a.d ?? 9) - (b.d ?? 9)), but = { x: res.x, y: res.y };
      clearTimeout(e.zoom); clearTimeout(e.retour); clearTimeout(e.sacre); if (!L.length) return;
      const rois = valeurs(joueurs).every((j) => e.montres.has(j.id)) && L[0].d != null ? L.filter((p) => p.d - L[0].d < 1e-9) : []; rois.forEach((p) => (p.pin.dataset.roi = 1));
      e.zoom = setTimeout(() => {
        if (etat !== e) return; const c = e.carte; let v = c.cadre([but, ...L]), revient = false;
        if (v.s < 1.5) { v = L.length > 2 ? c.cadre([but, L[0], L[1]]) : null; revient = true; if (!v || v.serre < .85) { v = c.cadre([but, L[0]]); if (v.serre < 1.7) v = null; } if (L.length < 2) v = null; }
        const bouge = v || c.echelle() > 1; if (bouge) c.viser(v, DUREE); else c.caler();
        e.sacre = setTimeout(() => { if (etat !== e || !rois.length) return; rois.forEach((p) => c.couronner(p.pin)); if (opts.son) Son.jouer("couronne"); }, bouge ? DUREE + 150 : 300);
        if (v && revient) e.retour = setTimeout(() => { if (etat === e) c.viser(null, DUREE); }, DUREE + REGARD);
      }, delai);
    }
    return {
      async maj(idx, res, joueurs, carteJ) {
        if (!res) return;
        const vus = res.vus || {}, t = totaux(res, joueurs);
        if (etat.idx !== idx) {
          const e = etat = { idx, montres: new Map(), cible: false, traits: new Set(), affiche: t.avant, carte: null };
          zone.textContent = "";
          classement.rendre(avecTotal(joueurs, t.avant), opts.moi);
          e.pret = (async () => {
            if (!carteJ) { zone.append(h("div", { class: "sans-carte" }, "Pas de carte pour ce jeu.")); return; }
            e.carte = Carte(zone, { fenetre: opts.son }); e.carte.surGeste(() => clearTimeout(e.retour)); await e.carte.image(carteJ);
          })();
        }
        const e = etat; await e.pret; if (etat !== e) return;
        const det = (id) => (res.details || {})[id] || {};
        const gain = (id) => (e.cible ? "+" + (det(id).pts || 0) : null);
        // 1. les joueurs nouvellement reveles : leur point tombe (sans score tant que la bonne reponse est cachee)
        const nouveaux = Object.entries(vus).sort((a, b) => a[1] - b[1]).map((x) => x[0]).filter((id) => !e.montres.has(id));
        nouveaux.forEach((id) => {
          const d = det(id), j = (joueurs || {})[id] || {};
          let pin = null;
          if (e.carte && d.place) pin = e.carte.ajouterPin({ x: d.x, y: d.y, couleur: couleurDe(j), type: id === opts.moi ? "moi" : "point", gain: gain(id), joueur: Object.assign({ id }, j) }, true, e.carte.echelle() > 1 ? 450 : 0);      // carte agrandie : le temps que la camera recule jusqu'a son point
          if (pin) pin.dataset.j = id;
          e.montres.set(id, pin);
          if (opts.son) Son.jouer(d.place ? "pop" : "faux");
        });
        // 2. la bonne reponse, quand le maitre la revele
        let cibleNeuve = false;
        if (res.cibleVue && !e.cible) {
          e.cible = cibleNeuve = true;
          if (e.carte && res.x != null) e.carte.ajouterPin({ x: res.x, y: res.y, couleur: "#3be37a", type: "cible", etiquette: "Bonne réponse" }, true);
          if (opts.son) Son.jouer("cible");
          for (const [id, pin] of e.montres) { const t = pin && pin.querySelector(":scope > .tete"); if (t && !t.querySelector("em")) t.append(h("em", {}, gain(id))); }   // sous les photos deja posees, les points gagnes
          if (e.carte) e.carte.caler();
        }
        // 3. un trait de chaque joueur revele vers la bonne reponse
        if (e.cible && e.carte && res.x != null) {
          let k = 0;
          for (const id of e.montres.keys()) {
            if (e.traits.has(id)) continue; e.traits.add(id);
            const d = det(id), j = (joueurs || {})[id] || {}; if (!d.place) continue;
            e.carte.ajouterTrait({ a: { x: d.x, y: d.y }, b: { x: res.x, y: res.y }, couleur: couleurDe(j) }, (cibleNeuve ? 700 : 380) + 220 * k++);
          }
        }
        // 3 bis. la camera s'approche de la bonne reponse et des points, puis la couronne tombe sur le plus proche
        if (e.cible && e.carte && res.x != null && (cibleNeuve || nouveaux.length)) approcher(e, res, joueurs, cibleNeuve ? 1500 : 0);
        // 4. le classement : seuls comptent les joueurs reveles, une fois la bonne reponse montree
        const change = valeurs(joueurs).some((j) => t.aff[j.id] !== e.affiche[j.id]);
        if (change) { classement.rendre(t.liste, opts.moi, e.affiche, { delai: cibleNeuve ? 1100 : 600, son: opts.son }); e.affiche = t.aff; }
        else classement.rendre(t.liste, opts.moi);
      }
    };
  }

  /* ---------- vignette de resultat : jaquette du jeu + vue de la map ---------- */
  function vignette(hote, jeu, niv, manche) {
    if (manche && manche.image) niv = { nom: manche.titre || "", image: manche.image };
    if (!hote) return;
    jeu = jeu || {}; niv = niv || null;
    const vue = niv && niv.image, jaq = jeu.image, cle = (vue || "") + "|" + (jaq || "");
    if (hote.dataset.cle === cle) return;   // deja affichee : sinon elle clignoterait a chaque revelation
    hote.dataset.cle = cle; hote.textContent = "";
    if (!vue && !jaq) return;
    if (vue && jaq) {
      hote.append(h("div", { class: "duo-img" },
        h("img", { class: "fond-map", src: vue, alt: niv.nom || "" }),
        h("img", { class: "jaquette", src: jaq, alt: jeu.nom || "" })));
    } else {
      hote.append(h("img", { class: "img-jeu", src: vue || jaq, alt: jeu.nom || "" }));
    }
  }

  /* ---------- chrono : disque de verre, anneau qui se vide, secondes au centre (toujours visible) ---------- */
  /* le chrono. Sur les telephones, Géo est loge dedans (geo : true) ; sur la tele, c'est lui qui vient s'y poser (geo-tele.js).
     En attendant, le chrono montre son creux et les secondes : le temps reste toujours lisible. */
  function Cube(host, o) {   // le nom est garde pour ne rien changer ailleurs
    host.classList.add("chrono-hote");
    host.innerHTML = '<div class="chrono"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="piste" cx="50" cy="50" r="42"/></svg><b></b></div>';
    const b = host.querySelector("b"), geo = o && o.geo && window.Geo ? Geo(host.querySelector(".chrono"), { dedans: true, cache: true }) : null; let tenu = false, vu = false;
    host.hidden = true;   // cache tant qu'aucune manche n'a commence
    return {
      /* attend : ms avant le depart du temps ; jusque-la le chrono reste plein, et Géo n'y verse son anneau que juste avant */
      valeur(n, part, attend) {
        if (b.textContent !== String(n)) b.textContent = n; if (!geo || host.hidden || tenu || attend > Pancarte.FUSION) return;
        geo.minuteur(part, n, !vu && !attend); if (!vu) { vu = true; geo.montrer(); host.classList.add("habite"); }
      },
      niveau(n) { if (geo) geo.couleur({ 1: "bleu", 2: "jaune", 3: "rouge" }[n] || "bleu"); },
      tenir(v) { tenu = v; },                         // la pancarte s'en occupe : un autre Géo est en route
      cacher(v) { if (host.hidden === !!v) return; host.hidden = !!v; if (v && geo) { vu = tenu = false; geo.minuteur(null, 0, true); geo.cacher(); host.classList.remove("habite"); } }
    };
  }
  /* le temps d'une manche. « debut » peut etre dans le futur (pancarte affichee) : le temps ne bouge pas encore */
  /* minuit, le soir du 31 : millisecondes avant le 1er janvier (negatif : depuis), null le reste du temps. « ?minuit=30 » dans l'adresse sert a l'essayer un autre jour */
  const essaiMinuit = +new URLSearchParams(location.search).get("minuit") || 0; let faux = 0;
  function minuit() {
    const t = FB.maintenant(), d = new Date(t), a = d.getFullYear(); if (essaiMinuit) { faux = faux || t + essaiMinuit * 1000; return faux - t; }
    if (d.getMonth() === 11 && d.getDate() === 31) { const r = new Date(a + 1, 0, 1) - d; return r <= 8 * 3600000 ? r : null; }
    if (d.getMonth() === 0 && d.getDate() === 1) { const r = new Date(a, 0, 1) - d; return r > -3600000 ? r : null; }
    return null;
  }
  const annee = () => new Date(FB.maintenant() + 20 * 86400000).getFullYear();      // celle qui arrive, ou qui vient de commencer
  /* l'heure du jeu : arretee pendant une pause, et pendant le « 3, 2, 1 » qui suit (voir pause.js) */
  const heure = (etat, maintenant) => etat.pause || Math.max(maintenant, etat.repart || 0);
  const temps = (etat, maintenant) => { maintenant = heure(etat, maintenant); const total = Math.max(1, (etat.fin || 0) - (etat.debut || 0)), r = Math.max(0, Math.min(total, (etat.fin || 0) - maintenant)); return { reste: Math.ceil(r / 1000), part: r / total, attend: Math.max(0, (etat.debut || 0) - maintenant) }; };

  /* ---------- sons (synthetises, aucun fichier) ---------- */
  const Son = (function () {
    let ctx = null, actif = true;
    try { actif = localStorage.getItem("geo_son") !== "0"; } catch {}
    const ac = () => { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); } if (ctx && ctx.state === "suspended") ctx.resume(); return ctx; };
    document.addEventListener("pointerdown", () => { if (actif) ac(); }, { passive: true });   // les navigateurs exigent un geste avant de jouer du son
    function note(f, t0, duree, type, vol, f2) {
      const c = ac(); if (!c) return;
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + (t0 || 0);
      o.type = type || "sine"; o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + duree);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + duree + 0.05);
    }
    const sons = {
      tic: () => note(1250, 0, 0.05, "square", 0.05),
      tac: () => note(1700, 0, 0.07, "square", 0.08),
      bon: () => { note(784, 0, 0.18, "sine", 0.22); note(1175, 0.11, 0.32, "sine", 0.2); },
      faux: () => { note(196, 0, 0.22, "sawtooth", 0.07, 140); note(147, 0.02, 0.25, "square", 0.04); },
      pop: () => note(520, 0, 0.12, "sine", 0.22, 980),
      cible: () => { [659, 831, 988, 1319].forEach((f, i) => note(f, i * 0.07, 0.4, "triangle", 0.16)); },
      couronne: () => { note(1047, 0, 0.14, "triangle", 0.12); note(1568, 0.09, 0.42, "triangle", 0.13); },
      monte: () => note(880, 0, 0.09, "sine", 0.1, 1320),
      fin: () => { note(392, 0, 0.5, "triangle", 0.14); note(523, 0.02, 0.5, "triangle", 0.14); note(659, 0.04, 0.6, "triangle", 0.12); }
    };
    return {
      jouer(n) { if (actif && sons[n]) try { sons[n](); } catch {} },
      actif: () => actif,
      basculer() { actif = !actif; try { localStorage.setItem("geo_son", actif ? "1" : "0"); } catch {} if (actif) ac(); return actif; }
    };
  })();

  /* ---------- musique d'ambiance : composee en direct par le navigateur (aucun fichier, aucun droit d'auteur) ---------- */
  const Musique = (function () {
    const AMBIANCES = [
      { id: "tension", nom: "Tension" }, { id: "lofi", nom: "Lo-fi" }, { id: "arcade", nom: "Arcade" },
      { id: "mystere", nom: "Mystère" }, { id: "aleatoire", nom: "Aléatoire" }, { id: "aucune", nom: "Aucune" }];
    let ctx = null, sortie = null, echo = null, bruit = null, sourdine = null, retrait = null, etouffee = false, baissee = false, minuteur = null, style = null, prochain = 0, pas = 0, intense = false, drone = [];
    let choix = "tension", vol = 0.6;
    try { choix = localStorage.getItem("geo_musique") || "tension"; vol = +(localStorage.getItem("geo_volume") ?? 0.6); } catch {}
    const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);
    function init() {
      if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      ctx = new C(); sortie = ctx.createGain(); sortie.gain.value = 0; sourdine = ctx.createBiquadFilter(); sourdine.type = "lowpass"; sourdine.frequency.value = etouffee ? 420 : 20000; retrait = ctx.createGain(); retrait.gain.value = baissee ? 0.3 : 1; sortie.connect(sourdine).connect(retrait).connect(ctx.destination);
      echo = ctx.createDelay(1); const fb = ctx.createGain(), we = ctx.createGain(); fb.gain.value = 0.32; we.gain.value = 0.28;
      echo.connect(fb).connect(echo); echo.connect(we).connect(sortie);
      bruit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return ctx;
    }
    document.addEventListener("pointerdown", () => { if (ctx && ctx.state === "suspended") ctx.resume(); }, { passive: true });
    const env = (g, t, a, v, r) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + r); };
    function ton(t, f, type, a, v, r, filtre, versEcho) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; env(g, t, a, v, r);
      let n = o; if (filtre) { const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = filtre; n.connect(lp); n = lp; }
      n.connect(g); g.connect(sortie); if (versEcho) g.connect(echo);
      o.start(t); o.stop(t + a + r + 0.05);
    }
    function souffle(t, freq, type, v, r) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = bruit; f.type = type; f.frequency.value = freq; env(g, t, 0.002, v, r);
      s.connect(f).connect(g).connect(sortie); s.start(t, Math.random() * 0.5); s.stop(t + r + 0.05);
    }
    function grosse(t, v) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.22); env(g, t, 0.003, v, 0.3); o.connect(g).connect(sortie); o.start(t); o.stop(t + 0.4); }
    const charl = (t, v) => souffle(t, 8000, "highpass", v, 0.045);
    const caisse = (t, v) => { souffle(t, 1900, "bandpass", v, 0.16); ton(t, 190, "triangle", 0.002, v * 0.5, 0.08); };
    const accord = (racine, type) => (type === "m7" ? [0, 3, 7, 10] : type === "M7" ? [0, 4, 7, 11] : type === "m" ? [0, 3, 7] : [0, 4, 7]).map((i) => racine + i);
    const GRILLE = [[57, "m7"], [53, "M7"], [48, "M7"], [55, "M"]];   // la mineur, fa, do, sol
    const PENTA = [57, 60, 62, 64, 67, 69, 72, 74, 76];
    const MOTIF = [0, 3, 5, 2, 7, 4, 6, 1];
    /* chaque ambiance joue un pas (double croche) a l'instant t */
    const STYLES = {
      tension: { bpm: 92, pas(t, p) {
        const b = p % 16, mes = Math.floor(p / 16) % 4;
        if (b === 0 || b === 3) grosse(t, b === 0 ? 0.55 : 0.32);
        if (intense && b % 2 === 0) charl(t, 0.07); else if (b === 8) charl(t, 0.06);
        if (b === 0) ton(t, mtof([45, 41, 48, 43][mes]), "sawtooth", 0.3, 0.07, 3.2, 420);
        if ([6, 11, 14].includes(b) && (p >> 4) % 2) ton(t, mtof(PENTA[MOTIF[(p + mes) % 8]] + 12), "triangle", 0.004, 0.05, 0.5, 0, true);
      } },
      lofi: { bpm: 78, pas(t, p) {
        const b = p % 16, mes = Math.floor(p / 16) % 4, [r, ty] = GRILLE[mes], sw = b % 2 ? 0.035 : 0;
        if (b === 0) accord(r, ty).forEach((n) => ton(t, mtof(n), "triangle", 0.25, 0.035, 2.6, 1400, true));
        if (b === 0 || b === 7) ton(t, mtof(r - 24), "sine", 0.01, 0.16, 0.6);
        if (b === 0 || b === 10) grosse(t, 0.42);
        if (b === 4 || b === 12) caisse(t, 0.12);
        if (b % 2 === 0 || intense) charl(t + sw, b % 4 === 2 ? 0.05 : 0.03);
      } },
      arcade: { bpm: 124, pas(t, p) {
        const b = p % 16, mes = Math.floor(p / 16) % 4, [r, ty] = GRILLE[mes], notes = accord(r, ty);
        ton(t, mtof(notes[[0, 1, 2, 3, 2, 1][b % 6] % notes.length] + 12), "square", 0.003, 0.028, 0.11, 2600);
        if (b % 2 === 0) ton(t, mtof(r - 12 + (b % 8 === 6 ? 7 : 0)), "square", 0.003, 0.05, 0.12, 900);
        if (b % 4 === 0) grosse(t, 0.4);
        if (b === 4 || b === 12) caisse(t, 0.1);
        if (intense || b % 4 === 2) charl(t, 0.04);
      } },
      mystere: { bpm: 70, pas(t, p) {
        const b = p % 16, mes = Math.floor(p / 16) % 4, [r, ty] = GRILLE[mes];
        if (b === 0) accord(r - 12, ty).forEach((n) => ton(t, mtof(n), "sine", 1.2, 0.03, 3.4, 900));
        if ([0, 5, 9, 13].includes(b) && (p * 7) % 3 !== 1) ton(t, mtof(PENTA[MOTIF[(p >> 1) % 8]] + 12), "sine", 0.004, 0.06, 1.2, 0, true);
        if (intense && b % 4 === 0) grosse(t, 0.25);
      } },
      revelation: { bpm: 60, pas(t, p) {   // battement de coeur sourd pendant la revelation
        const b = p % 16;
        if (b === 0 || b === 3) grosse(t, b === 0 ? 0.35 : 0.2);
        if (b === 0 && (p >> 4) % 2 === 0) ton(t, mtof(33), "sawtooth", 0.8, 0.05, 3.5, 260);
      } }
    };
    function boucle() {
      if (!style) return;
      const st = STYLES[style], duree = 60 / st.bpm / 4;
      while (prochain < ctx.currentTime + 0.12) { try { st.pas(prochain, pas); } catch {} prochain += duree; pas++; }
    }
    function jouer(id) {
      if (id === style) return;
      if (!init()) return;
      if (minuteur) clearInterval(minuteur);
      style = STYLES[id] ? id : null; pas = 0; prochain = ctx.currentTime + 0.05;
      const g = sortie.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(Math.max(0.0001, g.value), t);
      if (!style) { g.linearRampToValueAtTime(0, t + 0.8); return; }
      g.linearRampToValueAtTime(0.5 * vol, t + 1.2);
      minuteur = setInterval(boucle, 25); boucle();
    }
    function resoudre(c, idx) { if (c !== "aleatoire") return c; const l = ["tension", "lofi", "arcade", "mystere"]; return l[((idx || 0) * 7 + 3) % l.length]; }
    return {
      AMBIANCES,
      choix: () => choix,
      volume: () => vol,
      choisir(c) { choix = c; try { localStorage.setItem("geo_musique", c); } catch {} },
      reglerVolume(v) { vol = Math.max(0, Math.min(1, v)); try { localStorage.setItem("geo_volume", String(vol)); } catch {} if (ctx && style) sortie.gain.setTargetAtTime(0.5 * vol, ctx.currentTime, 0.1); },
      manche(idx) { jouer(resoudre(choix, idx)); },      // musique de la manche (selon le choix du maitre)
      revelation() { jouer("revelation"); },
      arreter() { jouer(null); },
      intensite(b) { intense = !!b; },
      etouffer(b) { etouffee = !!b; if (sourdine) sourdine.frequency.setTargetAtTime(b ? 420 : 20000, ctx.currentTime, b ? 0.12 : 0.25); },      // pendant la pause : on l'entend de loin, comme derriere une porte
      baisser(b) { baissee = !!b; if (retrait) retrait.gain.setTargetAtTime(b ? 0.3 : 1, ctx.currentTime, b ? 0.06 : 0.35); },      // pendant que Géo parle
      nom: (c) => (AMBIANCES.find((a) => a.id === c) || { nom: c }).nom
    };
  })();

  /* ---------- avatar : photo du joueur, ou son initiale sur sa couleur ---------- */
  function avatar(j, cls) {
    j = j || {};
    const a = h("span", { class: "avatar" + (cls ? " " + cls : ""), style: j.couleur != null ? "--c:" + COULEURS[j.couleur % COULEURS.length] : null });
    if (j.photo) a.append(h("img", { src: j.photo, alt: "" }));
    else a.textContent = (String(j.nom || "?").trim().charAt(0) || "?").toUpperCase();
    return a;
  }
  /* photo prise avec l'appareil : recadree en carre et reduite (quelques Ko) */
  async function photoDepuisFichier(f, cote) {
    cote = cote || 160;
    const url = URL.createObjectURL(f);
    try {
      const im = await charger(url), s = Math.min(im.naturalWidth, im.naturalHeight);
      const c = document.createElement("canvas"); c.width = c.height = cote;
      c.getContext("2d").drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, cote, cote);
      return c.toDataURL("image/jpeg", 0.8);
    } finally { URL.revokeObjectURL(url); }
  }

  /* petit bouton appareil photo : ouvre directement la camera frontale sur telephone */
  const ICONE_PHOTO = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg>';
  function boutonPhoto(surPhoto) {
    const champ = h("input", { type: "file", accept: "image/*", capture: "user", class: "cache-fichier", "aria-label": "Prendre ma photo" });
    champ.addEventListener("change", async () => {
      const f = champ.files && champ.files[0]; champ.value = ""; if (!f) return;
      try { surPhoto(await photoDepuisFichier(f)); } catch (e) { console.error(e); }
    });
    const b = h("label", { class: "btn-photo", title: "Prendre ma photo" }, champ);
    b.insertAdjacentHTML("beforeend", ICONE_PHOTO);
    return b;
  }

  /* ---------- classement : les lignes glissent d'une place a l'autre pendant que les scores montent ---------- */
  /* essais restants : trois logements creuses, un essai perdu s'eteint en douceur (on garde les memes elements) */
  function essais(reste, total, el) {
    el = el || h("span", { class: "essais", role: "img" });
    if (el.children.length !== total || el.childNodes.length !== total) { el.textContent = ""; for (let i = 0; i < total; i++) el.append(h("i", { class: i < reste ? "on" : "" })); }
    [...el.children].forEach((p, i) => p.classList.toggle("on", i < reste));
    el.setAttribute("aria-label", reste + " essai" + (reste > 1 ? "s" : "") + " sur " + total);
    return el;
  }
  /* badge de niveau : « Niv. 2 ×2 » */
  function badge(dif, coef, el) {
    el = el || h("span"); el.className = "badge lvl-" + dif;
    el.textContent = "Niv. " + dif + (coef > 1 ? " ×" + coef : "");
    return el;
  }
  /* barre d'etapes : un tube creux que le liquide remplit d'une etape a l'autre */
  function Etapes(host) {
    host.classList.add("etapes"); let n = 0;
    return {
      maj(etape, total, rate) {   // etape 1, 2, 3 ; total + 1 = tout est fait
        if (n !== total) { n = total; host.textContent = ""; ["Jeu", "Point", "Bonus"].slice(0, total).forEach((t, i) => host.append(h("span", { "data-t": t }, (i + 1) + ". " + t))); }
        [...host.children].forEach((s, i) => {
          const fait = i + 1 < etape && !rate;
          s.classList.toggle("is-done", fait); s.classList.toggle("is-active", i + 1 === etape || (etape > total && i + 1 === total));
          s.textContent = (fait ? "✓ " : rate && i === 0 ? "✕ " : (i + 1) + ". ") + s.dataset.t;
        });
        host.classList.toggle("is-error", !!rate);
        host.style.setProperty("--rempli", Math.min(1, etape / total));
      }
    };
  }
  /* la rainure d'un curseur se remplit jusqu'au bouton */
  function glissiere(el) {
    const maj = () => { const a = +el.min || 0, b = +el.max || 100, k = (el.value - a) / (b - a); el.style.setProperty("--v", "calc(" + (k * 100).toFixed(1) + "% + " + (13 - k * 26).toFixed(1) + "px)"); };
    el.addEventListener("input", maj); maj(); return maj;
  }

  function Classement(host) {
    host.classList.add("classement", "vide");
    const boite = h("div", { class: "cl-liste" }); host.append(boite);   // les lignes sont placees dans cette boite (le cadre garde ses marges)
    const lignes = new Map();
    let anim = null;
    function ligne(j) {
      let L = lignes.get(j.id);
      if (!L) {
        L = { el: h("div", { class: "ligne" }), nom: h("span", { class: "nom" }), bar: h("i"), pts: h("span", { class: "pts" }), cle: null };
        L.el.append(h("span", { class: "avatar av" }), L.nom, h("span", { class: "bar" }, L.bar), L.pts);
        boite.append(L.el); lignes.set(j.id, L);
      }
      const cle = (j.photo || "") + "|" + j.nom + "|" + j.couleur;
      if (L.cle !== cle) { L.cle = cle; L.el.firstChild.replaceWith(avatar(j, "av")); }
      L.nom.textContent = j.nom;
      return L;
    }
    function disposer(liste, vals, maxv, moi, H) {
      const tri = liste.slice().sort((a, b) => vals[b.id] - vals[a.id] || a.nom.localeCompare(b.nom));
      tri.forEach((j, i) => {
        const L = lignes.get(j.id), v = vals[j.id];
        L.el.style.transform = "translateY(" + i * H + "px)";
        L.el.classList.toggle("tete", i === 0 && v > 0);
        L.el.classList.toggle("moi", j.id === moi);
        L.pts.textContent = String(Math.round(v));
        L.bar.style.width = Math.max(4, (v / maxv) * 100) + "%";
      });
      boite.style.height = tri.length * H + "px";
    }
    return {
      /* depuis : { idJoueur: score de depart } -> anime jusqu'aux totaux actuels */
      rendre(joueurs, moi, depuis, opts) {
        opts = opts || {};
        const liste = valeurs(joueurs).map((j) => ({ id: j.id, nom: j.nom || "?", total: j.total || 0, couleur: j.couleur, photo: j.photo || null }));
        const ids = new Set(liste.map((j) => j.id));
        for (const [id, L] of lignes) if (!ids.has(id)) { L.el.remove(); lignes.delete(id); }
        liste.forEach(ligne);
        host.classList.toggle("vide", !liste.length);
        if (!liste.length) { boite.style.height = ""; return; }
        const premier = lignes.get(liste[0].id).el, H = (premier.offsetHeight || 22) + (parseFloat(getComputedStyle(boite).rowGap) || 4);
        const fin = {}; liste.forEach((j) => (fin[j.id] = j.total));
        const maxv = Math.max(1, ...liste.map((j) => j.total));
        if (depuis) {
          if (anim) cancelAnimationFrame(anim);
          const debut = {}; liste.forEach((j) => (debut[j.id] = Math.min(j.total, depuis[j.id] ?? j.total)));
          host.classList.add("fige"); disposer(liste, debut, maxv, moi, H); liste.forEach((j) => (lignes.get(j.id).place = true));
          void boite.offsetWidth; host.classList.remove("fige");
          const t0 = performance.now() + (opts.delai ?? 700), D = 2600;
          let ordre = null;
          const pas = (t) => {
            const k = Math.max(0, Math.min(1, (t - t0) / D)), e = 1 - Math.pow(1 - k, 3), vals = {};
            liste.forEach((j) => (vals[j.id] = debut[j.id] + (fin[j.id] - debut[j.id]) * e));
            disposer(liste, vals, maxv, moi, H);
            if (opts.son) {   // un petit son a chaque depassement
              const o = liste.slice().sort((a, b) => vals[b.id] - vals[a.id] || a.nom.localeCompare(b.nom)).map((j) => j.id).join(",");
              if (ordre && o !== ordre) Son.jouer("monte");
              ordre = o;
            }
            anim = k < 1 ? requestAnimationFrame(pas) : null;
          };
          anim = requestAnimationFrame(pas);
          return;
        }
        if (anim) return;   // une animation est en cours : on la laisse aller au bout
        const neuves = liste.some((j) => !lignes.get(j.id).place);
        if (neuves) host.classList.add("fige");   // une ligne qui apparait se pose directement a sa place
        disposer(liste, fin, maxv, moi, H);
        liste.forEach((j) => (lignes.get(j.id).place = true));
        if (neuves) { void boite.offsetWidth; host.classList.remove("fige"); }
      }
    };
  }

  /* ---------- vue resultat (carte avec reponses) ---------- */
  function marquesResultat(res, joueurs, moi) {
    const m = [], liens = [];
    if (!res) return { m, liens };
    const cible = res.x != null ? { x: res.x, y: res.y } : null;
    if (cible) m.push({ x: cible.x, y: cible.y, couleur: "#3be37a", type: "cible", etiquette: "Bonne réponse" });
    const places = valeurs(res.details).filter((d) => d.place).sort((a, b) => (b.d ?? 9) - (a.d ?? 9));   // le plus proche arrive en dernier
    for (const d of places) {
      const j = (joueurs || {})[d.id] || {};
      m.push({ x: d.x, y: d.y, couleur: COULEURS[(j.couleur || 0) % COULEURS.length], joueur: Object.assign({ id: d.id }, j), type: d.id === moi ? "moi" : "point" });
      if (cible) liens.push({ a: { x: d.x, y: d.y }, b: cible, couleur: COULEURS[(j.couleur || 0) % COULEURS.length] });
    }
    return { m, liens };
  }

  /* une page gardee en memoire (telephone, TV restee ouverte) sur une ancienne version se met a jour toute seule.
     A chaque publication : meme numero ici, dans version.json et dans les ?v= des pages. peut() : est-ce le bon moment ? */
  const VERSION = "20261230b";
  async function aJour(peut) {
    try {
      const { v } = await lireJSON("version.json"); if (!v || v === VERSION || (peut && !peut()) || sessionStorage.getItem("geo_maj") === v) return true;
      sessionStorage.setItem("geo_maj", v); await fetch(location.href, { cache: "reload" }); location.reload(); return false;
    } catch { return true; }
  }
  const suivreVersion = (peut) => { aJour(peut); document.addEventListener("visibilitychange", () => { if (!document.hidden) aJour(peut); }); };
  return { VERSION, PRENOMS, CHOIX_COULEURS, NOMS_COULEURS, suivreVersion, minuit, annee, essaiMinuit, temps, heure, totaux, essais, badge, Etapes, glissiere, TAILLES, COEFS, difficulteDe, coefDe, Revelation, Son, Musique, avatar, photoDepuisFichier, boutonPhoto, vignette, trouverJeu, trouverNiveau, propositions, ptsNiveauPour, carteDe, niveauDe, demandeNiveau, $, h, lien, nouveauCode, aleaId, COULEURS, lireJSON, valeurs, charger, BAREME, points, Pano, Carte, Cube, Classement, marquesResultat };
})();

/* ---------- boutons : un reflet unique suit le doigt ou la souris, petit rebond au toucher ---------- */
(function () {
  const CIBLES = ".btn,.liste-jeux button,.zoomb button";
  const reflet = (e) => {
    const b = e.target && e.target.closest && e.target.closest(CIBLES); if (!b) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty("--mx", (e.clientX - r.left) + "px"); b.style.setProperty("--my", (e.clientY - r.top) + "px");
  };
  document.addEventListener("pointermove", reflet, { passive: true });
  document.addEventListener("pointerdown", (e) => {
    reflet(e);
    const b = e.target && e.target.closest && e.target.closest(CIBLES); if (!b || b.disabled) return;
    b.classList.remove("hop"); void b.offsetWidth; b.classList.add("hop");
  }, { passive: true });
  document.addEventListener("animationend", (e) => { if (e.animationName === "hop") e.target.classList.remove("hop"); });
})();
