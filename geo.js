/* Géo : la mascotte de GeoGamers.
   Une goutte dessinee en direct (canvas 2D) : tout est un parametre relie a un ressort, donc
   chaque expression se fond dans la suivante, meme si on la change en plein mouvement.

   const g = Geo(document.body, { taille: 180 });
   g.aller(x, y)            se deplace (centre, en pixels de la fenetre), s'etire avec la vitesse
   g.humeur("joie")         neutre, etonne, surprise, stress, panique, joie, fete, loupe (cherche), pense
   g.couleur("jaune")       bleu, jaune, rouge, ou une couleur "#rrggbb"
   g.dire("...", { cote })  bulle a droite, gauche, haut ou bas ; rend une promesse a la fin
   g.regarder(x, y)         un point de l'ecran ; g.regarder() : droit devant
   g.cligner(), g.clin(), g.sauter(force), g.taille(px), g.cacher(), g.montrer() */
window.Geo = function (hote, opts) {
  "use strict";
  opts = opts || {};
  const TAU = Math.PI * 2, N = 40;
  const mel = (a, b, k) => a + (b - a) * k, bor = (x, a, b) => Math.max(a, Math.min(b, x)), dou = (x) => { x = bor(x, 0, 1); return x * x * (3 - 2 * x); };

  /* ---------- la silhouette : deux formes molles superposees, en 40 rayons chacune ---------- */
  const DEVANT = [[95, 310], [150, 180], [270, 90], [415, 50], [560, 80], [690, 150], [760, 260], [777, 340], [760, 420], [728, 487], [640, 590], [520, 665], [400, 700], [280, 640], [170, 520], [105, 400]];
  const DERRIERE = [[95, 300], [62, 400], [62, 460], [90, 560], [160, 640], [270, 690], [400, 705], [530, 695], [640, 640], [705, 560], [728, 487], [690, 330], [560, 200], [400, 160], [240, 190]];
  function rayons(pts) {
    const P = pts.map(([x, y]) => [(x - 418) / 360, (y - 380) / 360]), R = [];
    for (let i = 0; i < N; i++) {
      const a = i / N * TAU, dx = Math.cos(a), dy = Math.sin(a); let r = 0;
      for (let k = 0; k < P.length; k++) {
        const [x1, y1] = P[k], [x2, y2] = P[(k + 1) % P.length], ex = x2 - x1, ey = y2 - y1, d = dx * ey - dy * ex; if (Math.abs(d) < 1e-9) continue;
        const t = (x1 * ey - y1 * ex) / d, u = (x1 * dy - y1 * dx) / d; if (t > 0 && u >= -1e-6 && u <= 1.000001) r = Math.max(r, t);
      } R.push(r || 0.5);
    }
    for (let p = 0; p < 2; p++) { const c = R.slice(); for (let i = 0; i < N; i++) R[i] = (c[(i + N - 1) % N] + 2 * c[i] + c[(i + 1) % N]) / 4; }
    return R;
  }
  const fAvant = rayons(DEVANT), fArriere = rayons(DERRIERE);
  const dome = Array.from({ length: N }, (_, i) => { const a = i / N * TAU, c = Math.abs(Math.cos(a)), s = Math.sin(a), bas = s > 0, n = bas ? 2.9 : 2.1, ry = bas ? 0.74 : 0.86; return Math.pow(Math.pow(c / 0.98, n) + Math.pow(Math.abs(s) / ry, n), -1 / n); });
  const rond = Array.from({ length: N }, () => 0.9);

  /* ---------- couleurs ---------- */
  const PAL = {
    bleu: { av: ["#17bdea", "#12cdbd", "#17b6f6"], ar: ["#18bdf0", "#16c4d8", "#1aa9ff"], halo: "#22b8f0" },
    jaune: { av: ["#ffcb3a", "#ffb600", "#ff9f05"], ar: ["#ffbf05", "#ffb000", "#ff8f00"], halo: "#ffb01f" },
    rouge: { av: ["#ff4a5e", "#ff2540", "#ff3162"], ar: ["#ff3048", "#ff2a48", "#ff5a68"], halo: "#ff3a55" }
  };
  const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), rgb = (c, a) => "rgba(" + c.map((v) => Math.round(v)).join(",") + "," + (a == null ? 1 : a) + ")";
  const vers = (c, v, k) => c.map((x) => mel(x, v, k));
  function palette(c) {
    if (PAL[c]) return { av: PAL[c].av.map(hex), ar: PAL[c].ar.map(hex), halo: hex(PAL[c].halo) };
    const b = hex(c); return { av: [vers(b, 255, .2), b, vers(b, 0, .1)], ar: [vers(b, 0, .05), b, vers(b, 0, .2)], halo: b };
  }
  let coul = palette(opts.couleur || "bleu"), coulVise = coul;

  /* ---------- parametres sur ressorts ---------- */
  const REPOS = { sx: 1, sy: 1, rot: 0, y: 0, dome: 0, rond: 0, ecart: .336, oy: -.2, rx: .168, ry: .243,
    ph: -1.2, pp: 0, pc: 0, pb: 1.2, pbc: 0,          // paupieres : haut, pente, courbe ; bas, courbe
    blanc: 0, pliss: 0, bouche: 0, sourire: 0, bras: 0, halo: .16, sueur: 0, tremble: 0, comete: 0, rebond: 0, loupe: 0 };
  const HUMEURS = {
    neutre: {},
    etonne: { sx: .96, sy: 1.06, ry: .26, rx: .176, oy: -.23 },
    surprise: { sx: .88, sy: 1.2, blanc: 1, oy: -.3, ecart: .3, rx: .17, ry: .19, rond: .35, halo: .34 },
    stress: { rot: .17, rx: .166, ry: .215, ph: -.42, pp: .42, pc: .1, oy: -.14 },
    panique: { sx: 1.04, sy: .94, dome: 1, rx: .175, ry: .215, ph: -.5, pp: .46, pc: .06, pb: .52, pbc: -.1, oy: -.12, sueur: 1, tremble: 1, halo: .2 },
    joie: { rot: -.17, rx: .225, ry: .2, pb: .16, pbc: -.36, oy: -.17, halo: .2 },
    fete: { rond: 1, rot: -.05, pliss: 1, bouche: 1, sourire: 1, bras: 1, comete: 1, oy: -.27, ecart: .34, rebond: 1, halo: .3 },
    loupe: { loupe: 1, oy: -.2, ecart: .325, halo: .2 },
    pense: { rot: -.09, oy: -.23, ry: .225 }
  };
  const p = {}, v = {}, cible = Object.assign({}, REPOS);
  for (const k in REPOS) { p[k] = REPOS[k]; v[k] = 0; }
  const RAIDE = { sx: 190, sy: 190, y: 170, rot: 130, dome: 120, rond: 130, blanc: 150, pliss: 260, bouche: 210, bras: 170, halo: 40, comete: 60, loupe: 95, sueur: 50, tremble: 60, rebond: 60, sourire: 200 };
  const AMORTI = { sx: 13, sy: 13, y: 15, rot: 14, dome: 16, rond: 16, bras: 13, bouche: 17, pliss: 30, halo: 13, comete: 16, loupe: 14, sueur: 14, tremble: 16, rebond: 16, sourire: 26, blanc: 21 };

  /* ---------- elements ---------- */
  const hC = document.createElement("div"); hC.className = opts.dedans ? "geo dedans" : "geo"; let largeur = 0, vie = 1.2; const cv = document.createElement("canvas"); hC.append(cv); hote.append(hC);
  const g = cv.getContext("2d"); let T = opts.taille || 160, Tv = T, px = opts.x || 0, py = opts.y || 0, vx = 0, vy = 0, cx = px, cy = py, raideur = 60, amort = 13;
  let t = 0, nom = "neutre", gx = 0, gy = 0, gvx = 0, gvy = 0, gcx = 0, gcy = 0, regardEcran = null;
  let cligne = -1, prochain = 1.6, clinT = -1, parle = 0, larmeT = 0, comA = 0, traine = [], etoiles = [], gouttes = [], opa = opts.cache ? 0 : 1, opaV = opa, bulle = null, detruit = false;
  const M = 3.2;                                     // la toile deborde : bras, comete, halo
  function toile() { const r = Math.min(2, window.devicePixelRatio || 1), c = Math.round(Math.max(T, Tv) * M); if (cv.dataset.c === String(c)) return; cv.dataset.c = String(c); cv.width = c * r; cv.height = c * r; cv.style.width = cv.style.height = c + "px"; cv.style.margin = -c / 2 + "px 0 0 " + -c / 2 + "px"; }
  toile();

  /* ---------- le temps qui passe ---------- */
  function ressort(k, dt) { const K = RAIDE[k] || 230, A = AMORTI[k] || 25; v[k] += ((cible[k] - p[k]) * K - v[k] * A) * dt; p[k] += v[k] * dt; }
  function maj(dt) {
    if (opts.dedans) {                                // loge dans un creux : il en prend la taille
      const l = hote.clientWidth; if (l && l !== largeur) { largeur = l; T = Tv = l * .63; }
      if (nom === "loupe") { gcx = Math.sin(t * .95) * .75 + Math.sin(t * 2.3) * .2; gcy = Math.cos(t * .7) * .5; }      // il inspecte
      else if (nom === "pense") { gcx = Math.sin(t * .8) > 0 ? .7 : -.7; gcy = -.75; }                                 // les yeux au ciel
      else if (opts.vie && (vie -= dt) <= 0) {        // sur l'accueil : il regarde autour de lui, et sourit parfois
        const k = Math.random(); if (nom === "joie" || k > .3) { api.humeur("neutre"); gcx = (Math.random() - .5) * 2; gcy = (Math.random() - .6) * 1.1; if (Math.random() < .3) gcx = gcy = 0; } else { gcx = gcy = 0; api.humeur("joie"); }
        vie = 1.5 + Math.random() * 2.2; }
    }
    dt = Math.min(dt, .05); const n = Math.max(1, Math.ceil(dt / .004)), d = dt / n;
    for (let i = 0; i < n; i++) {
      t += d; for (const k in p) ressort(k, d);
      vx += ((cx - px) * raideur - vx * amort) * d; vy += ((cy - py) * raideur - vy * amort) * d; px += vx * d; py += vy * d;
      gvx += ((gcx - gx) * 150 - gvx * 20) * d; gvy += ((gcy - gy) * 150 - gvy * 20) * d; gx += gvx * d; gy += gvy * d;
      T += (Tv - T) * (1 - Math.exp(-d * 7)); opa += (opaV - opa) * (1 - Math.exp(-d * 10)); parle += (0 - parle) * (1 - Math.exp(-d * 9));
    }
    if (Math.abs(Tv - T) < .4) { T = Tv; } toile();
    const kc = 1 - Math.exp(-dt * 6); for (const z of ["av", "ar"]) coul[z] = coul[z].map((c, i) => c.map((x, j) => mel(x, coulVise[z][i][j], kc))); coul.halo = coul.halo.map((x, j) => mel(x, coulVise.halo[j], kc));
    if (regardEcran) { const dx = regardEcran[0] - px, dy = regardEcran[1] - py, L = Math.hypot(dx, dy) || 1, f = Math.min(1, L / (T * .9)); gcx = dx / L * f; gcy = dy / L * f; }
    // clignements : naturels, jamais reguliers
    if (cligne >= 0) { cligne += dt / .2; if (cligne >= 1) cligne = -1; }
    if (clinT >= 0) { clinT += dt / .62; if (clinT >= 1) clinT = -1; }
    if ((prochain -= dt) <= 0) { if (cligne < 0 && clinT < 0 && p.pliss < .3) cligne = 0; prochain = 1.8 + Math.random() * 3.2; }
    larmeT += dt;
    // gouttelettes laissees derriere quand il file
    const vit = Math.hypot(vx, vy); if (vit > T * 3.2 && Math.random() < dt * 34) gouttes.push({ x: px + (Math.random() - .5) * T * .3, y: py + (Math.random() - .5) * T * .3, vx: vx * .16, vy: vy * .16, r: T * (.03 + Math.random() * .05), a: 1 });
    gouttes = gouttes.filter((o) => (o.a -= dt * 2.4) > 0); gouttes.forEach((o) => { o.x += o.vx * dt; o.y += o.vy * dt + 40 * dt; });
    // comete et etoiles de la fete
    comA += dt * 5.6;
    if (p.comete > .25) { traine.unshift(orbite(comA)); if (Math.random() < dt * 26) { const o = orbite(comA - .12); etoiles.push({ x: o.x + (Math.random() - .5) * .16, y: o.y + (Math.random() - .5) * .16, r: .03 + Math.random() * .06, a: 1, d: .7 + Math.random() * .7, c: Math.random() < .35, p: Math.random() * 6 }); } }
    while (traine.length > 26 * (60 * dt > 1.5 ? .5 : 1) || (p.comete <= .25 && traine.length)) traine.pop();
    etoiles = etoiles.filter((e) => (e.a -= dt / e.d) > 0);
    dessiner();
  }
  const orbite = (a) => { const x = Math.cos(a) * 1.42, y = Math.sin(a) * .62, i = -.42; return { x: x * Math.cos(i) - y * Math.sin(i), y: x * Math.sin(i) + y * Math.cos(i), dv: Math.sin(a) > -.1 }; };

  /* ---------- dessin ---------- */
  function contour(R, amp, ph) {
    const P = []; for (let i = 0; i < N; i++) { const a = i / N * TAU, r = R[i] * (1 + amp * (Math.sin(a * 2 + t * 1.1 + ph) + .7 * Math.sin(a * 3 - t * 1.5 + ph * 2))); P.push([Math.cos(a) * r, Math.sin(a) * r]); }
    g.beginPath(); for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % N], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; i ? g.quadraticCurveTo(a[0], a[1], m[0], m[1]) : g.moveTo((P[N - 1][0] + a[0]) / 2, (P[N - 1][1] + a[1]) / 2) || g.quadraticCurveTo(a[0], a[1], m[0], m[1]); } g.closePath();
  }
  function degrade(c, a) { const x = Math.cos(a), y = Math.sin(a), d = g.createLinearGradient(-x, -y, x, y); d.addColorStop(.08, rgb(c[0])); d.addColorStop(.5, rgb(c[1])); d.addColorStop(.94, rgb(c[2])); return d; }
  const ENCRE = "#0a1520";
  function oeil(cote, ferme) {
    const pl = dou((p.pliss - .35) / .45), f = Math.max(ferme, 1 - Math.abs(p.pliss - .35) / .18, 0), rx = p.rx, ry = p.ry;
    g.save(); g.translate(cote * p.ecart + gx * .11, p.oy + gy * .1);
    if (p.pliss > .35) {                              // yeux plisses de joie : > <
      const w = .17, hh = .105 * pl; g.strokeStyle = ENCRE; g.lineWidth = .058; g.lineCap = g.lineJoin = "round";
      g.beginPath(); g.moveTo(cote * w, -hh); g.lineTo(-cote * w * .75, 0); g.lineTo(cote * w * .9, hh); g.stroke(); g.restore(); return;
    }
    const bl = bor(p.blanc, 0, 1.1); g.scale(1, mel(1, bor(p.sx / p.sy, .6, 1.2), bor(bl, 0, 1)));   // les grands yeux restent bien ronds
    if (bl > .02) { g.fillStyle = "#fff"; g.beginPath(); g.ellipse(cote * .035, 0, .275 * mel(.55, 1, bl), .275 * mel(.55, 1, bl) * (1 - Math.min(1, f) * .96), 0, 0, TAU); g.fill(); }
    const dx = bl * (-cote * .075 + gx * .05), dy = bl * gy * .05, pts = [], e = .02;
    for (let i = 0; i < 44; i++) {
      const a = i / 44 * TAU, x = Math.cos(a) * (rx - e), u = Math.cos(a), haut = (p.ph + p.pp * u * cote + p.pc * (1 - u * u)) * ry, bas = (p.pb + p.pbc * (1 - u * u)) * ry;
      let y = Math.sin(a) * (ry - e); y = Math.min(Math.max(y, haut + e), Math.max(bas - e, haut + e)); y = mel(y, .02 + bl * .0, bor(f, 0, 1) * .97); pts.push([x + dx, y + dy]);
    }
    g.fillStyle = g.strokeStyle = ENCRE; g.lineWidth = e * 2.4; g.lineJoin = "round"; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); g.stroke();
    if (f < .55) { g.save(); g.clip(); const hy = Math.max(-ry * .46, p.ph * ry + ry * .44 + p.pp * ry * .1); g.fillStyle = "#fff"; g.globalAlpha = 1 - f / .55; g.beginPath(); g.ellipse(-rx * .26 + dx, hy + dy, .047, .056, .15, 0, TAU); g.fill(); g.restore(); }
    g.restore();
  }
  /* la loupe : elle agrandit l'oeil droit, et une petite main la tient */
  function loupe(f) {
    const L = bor(p.loupe, 0, 1.06); if (L < .02) return;
    const CX = .376, CY = -.21, main = [.79, .47];
    g.save(); g.globalAlpha = opa * bor(L * 2.2, 0, 1);
    g.translate((1 - L) * .5 + Math.sin(t * 1.7) * .022 + gx * .035, (1 - L) * 1.2 + Math.cos(t * 1.35) * .018 + gy * .03);
    g.translate(main[0], main[1]); g.rotate((1 - L) * .8 + Math.sin(t * 1.1) * .035); g.translate(-main[0], -main[1]);
    g.save(); g.translate(CX, CY); g.rotate(1.126);   // le manche part vers la main
    let d = g.createLinearGradient(0, -.05, 0, .05); d.addColorStop(0, "#9fb0c3"); d.addColorStop(1, "#64768b"); g.fillStyle = d; g.fillRect(.42, -.04, .14, .08);
    g.fillStyle = "#16202c"; g.beginPath(); g.roundRect(.53, -.075, .55, .15, .038); g.fill(); g.strokeStyle = "#46546a"; g.lineWidth = .012; g.stroke(); g.fillStyle = "#2c3848"; g.beginPath(); g.roundRect(.56, -.062, .5, .04, .02); g.fill(); g.restore();
    g.save(); g.beginPath(); g.arc(CX, CY, .4, 0, TAU); g.fillStyle = degrade(coul.av, -.72 + Math.sin(t * .5) * .3); g.fill(); g.clip();
    const ox = CX - .016 + gx * .07, oy = CY + gy * .06, ry = .3 * (1 - bor(f, 0, 1) * .93); g.fillStyle = "#1a2836"; g.beginPath(); g.ellipse(ox, oy + bor(f, 0, 1) * .03, .21, ry, 0, 0, TAU); g.fill();
    if (f < .5) { g.fillStyle = "rgba(255,255,255," + (.95 * (1 - f * 2)).toFixed(2) + ")"; g.beginPath(); g.ellipse(ox - .062, oy - .13, .055, .067, .1, 0, TAU); g.fill(); }
    g.save(); g.translate(CX - .1, CY - .185); g.rotate(-.32); d = g.createLinearGradient(0, -.14, 0, .14); d.addColorStop(0, "rgba(255,255,255,.52)"); d.addColorStop(1, "rgba(255,255,255,.04)"); g.fillStyle = d; g.beginPath(); g.ellipse(0, 0, .205, .135, 0, 0, TAU); g.fill(); g.restore();
    g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = .03; g.lineCap = "round"; g.beginPath(); g.arc(CX, CY, .325, .12, 1.5); g.stroke(); g.restore();
    g.lineWidth = .078; g.strokeStyle = "#16202c"; g.beginPath(); g.arc(CX, CY, .409, 0, TAU); g.stroke();
    g.lineWidth = .013; g.strokeStyle = "#3d495c"; g.beginPath(); g.arc(CX, CY, .444, 0, TAU); g.stroke(); g.strokeStyle = "#313c4e"; g.beginPath(); g.arc(CX, CY, .374, 0, TAU); g.stroke();
    g.fillStyle = "rgba(0,28,44,.2)"; g.beginPath(); g.ellipse(main[0] - .05, main[1] + .035, .165, .19, .25, 0, TAU); g.fill();
    g.save(); g.translate(main[0], main[1]); d = g.createLinearGradient(-.1, -.16, .1, .17); d.addColorStop(0, rgb(coul.av[2])); d.addColorStop(1, rgb(coul.av[1])); g.fillStyle = d; g.beginPath(); g.ellipse(0, 0, .163, .186, .25, 0, TAU); g.fill(); g.restore();
    g.restore();
  }
  function etoile(x, y, r) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = i % 2 ? r * .3 : r; g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
  function comete(devant) {
    if (p.comete < .05 || traine.length < 2) return; g.lineCap = "round";
    g.lineJoin = "round"; g.strokeStyle = "#dffaff";
    for (let c = 1; c <= 9; c++) {                    // neuf traits superposes, de plus en plus courts et larges : une queue lisse
      const n = Math.max(2, Math.round(traine.length * (1 - (c - 1) / 9))); g.lineWidth = .014 + c * .0085; g.globalAlpha = opa * bor(p.comete, 0, 1) * .2;
      g.beginPath(); for (let i = 0, dedans = false; i < n; i++) { const q = traine[i]; if (q.dv !== devant) { dedans = false; continue; } dedans ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); dedans = true; } g.stroke();
    }
    const o = traine[0]; if (o.dv === devant) { const d = g.createRadialGradient(o.x, o.y, 0, o.x, o.y, .19); d.addColorStop(0, "rgba(255,252,235,1)"); d.addColorStop(.3, "rgba(220,250,255,.75)"); d.addColorStop(1, "rgba(160,235,255,0)"); g.globalAlpha = opa * bor(p.comete, 0, 1); g.fillStyle = d; g.beginPath(); g.arc(o.x, o.y, .19, 0, TAU); g.fill(); }
    g.globalAlpha = opa;
  }
  function dessiner() {
    const c = +cv.dataset.c, r = cv.width / c, u = T / 2; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, c, c); hC.style.transform = "translate3d(" + px.toFixed(2) + "px," + py.toFixed(2) + "px,0)";
    if (opa < .01) return; g.globalAlpha = opa;
    gouttes.forEach((o) => { g.fillStyle = rgb(coul.av[1], o.a); g.beginPath(); g.arc(c / 2 + o.x - px, c / 2 + o.y - py, o.r * o.a, 0, TAU); g.fill(); });
    g.translate(c / 2, c / 2); g.scale(u, u);
    const hal = bor(p.halo, 0, 1); { const d = g.createRadialGradient(0, .1, .3, 0, .1, 1.62); d.addColorStop(0, rgb(coul.halo, hal)); d.addColorStop(.45, rgb(coul.halo, hal * .5)); d.addColorStop(1, rgb(coul.halo, 0)); g.fillStyle = d; g.beginPath(); g.arc(0, .1, 1.62, 0, TAU); g.fill(); }
    comete(false);
    g.save();
    const tr = bor(p.tremble, 0, 1.2) * .022, bo = bor(p.rebond, 0, 1), phase = Math.sin(t * 7.4), saut = bo * Math.abs(phase) * -.3, ecrase = bo * (1 - Math.min(1, Math.abs(phase) * 2.6)) * .16;
    const souffle = Math.sin(t * 2.1) * .012, par = parle * .06;
    g.translate(Math.sin(t * 61) * tr, p.y + saut + Math.cos(t * 53) * tr * .5);
    // etirement dans le sens du mouvement
    const vit = Math.hypot(vx, vy) / T, et = bor(vit * .045, 0, .42), an = Math.atan2(vy, vx); g.rotate(an); g.scale(1 + et, 1 - et * .62); g.rotate(-an);
    const bas = .86; g.translate(0, bas); g.scale(p.sx - souffle + ecrase * .9 - par * .5, p.sy + souffle - ecrase + par); g.translate(0, -bas);
    g.save(); g.rotate(p.rot * .55 + bo * Math.sin(t * 3.7) * .1);
    const D = bor(p.dome, 0, 1.1), O = bor(p.rond, 0, 1.1), Rav = fAvant.map((x, i) => mel(mel(x, dome[i], D), rond[i], O)), Rar = fArriere.map((x, i) => mel(mel(x, dome[i] * .985, D), rond[i] * .98, O));
    // petits bras
    if (p.bras > .03) for (const s of [-1, 1]) { g.save(); g.translate(s * (.74 + .16 * p.bras), .02 - .06 * Math.sin(t * 14.8 + s)); g.rotate(s * (-.55 + Math.sin(t * 14.8 + s) * .28)); g.fillStyle = rgb(s < 0 ? coul.av[0] : coul.av[2]); g.beginPath(); g.ellipse(s * .06, 0, .25 * p.bras, .15, 0, 0, TAU); g.fill(); g.restore(); }
    contour(Rar, .014, 2.1); g.fillStyle = degrade(coul.ar, .25 + Math.sin(t * .6) * .25); g.fill();
    contour(Rav, .014, 0); g.fillStyle = degrade(coul.av, -.72 + Math.sin(t * .5) * .3); g.fill();
    g.restore();
    // le visage
    g.save(); g.rotate(p.rot + bo * Math.sin(t * 3.7) * .1); g.translate(gx * .03, 0);
    const f = cligne >= 0 ? Math.sin(cligne * Math.PI) : 0, w = clinT >= 0 ? dou(Math.sin(clinT * Math.PI) * 1.7) : 0; oeil(-1, f); if (p.loupe < .93) oeil(1, Math.max(f, w)); loupe(f);
    if (p.bouche > .04) { const b = bor(p.bouche, 0, 1.1), W = .2 * mel(.6, 1, b), H = .27 * b * (1 - .22 * Math.abs(phase)); g.save(); g.translate(gx * .1, .1 + gy * .08); g.beginPath(); g.moveTo(-W, 0); g.quadraticCurveTo(0, .05, W, 0); g.bezierCurveTo(W * .96, H, W * .4, H * 1.12, 0, H * 1.12); g.bezierCurveTo(-W * .4, H * 1.12, -W * .96, H, -W, 0); g.closePath(); g.fillStyle = g.strokeStyle = ENCRE; g.lineWidth = .05; g.lineJoin = "round"; g.stroke(); g.fill(); g.clip(); g.fillStyle = "#3d6f97"; g.beginPath(); g.ellipse(.02, H * 1.06, W * .62, H * .42, 0, 0, TAU); g.fill(); g.restore(); }
    g.restore();
    // la goutte de sueur glisse sur la tempe
    if (p.sueur > .05) { const k = (larmeT % 1.7) / 1.7, y = -.5 + dou(k) * .5, a = bor(p.sueur, 0, 1) * Math.min(1, k * 6, (1 - k) * 5); g.save(); g.translate(.66 + dou(k) * .06, y); g.globalAlpha = opa * a; g.fillStyle = "rgba(222,250,255,.82)"; g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = .02; g.beginPath(); g.moveTo(0, -.2); g.bezierCurveTo(.05, -.08, .12, -.01, .12, .08); g.arc(0, .08, .12, 0, Math.PI); g.bezierCurveTo(-.12, -.01, -.05, -.08, 0, -.2); g.fill(); g.stroke(); g.restore(); }
    g.restore();
    // traits de tremblement
    if (p.tremble > .05) { g.strokeStyle = rgb(vers(coul.halo, 255, .45), .8); g.lineWidth = .026; g.lineCap = "round"; g.lineJoin = "round"; g.globalAlpha = opa * bor(p.tremble, 0, 1); const s = Math.floor(t * 14) % 2 ? 1 : -1;
      for (const [a0, a1] of [[-2.65, -2.15], [-.98, -.5], [2.55, 3.0], [.14, .58]]) { g.beginPath(); for (let i = 0; i <= 24; i++) { const a = mel(a0, a1, i / 24), q = 1.17 + Math.sin(i * .92) * .026 * s; g[i ? "lineTo" : "moveTo"](Math.cos(a) * q * 1.02, Math.sin(a) * q * .9 + .04); } g.stroke(); } g.globalAlpha = opa; }
    comete(true);
    etoiles.forEach((e) => { g.globalAlpha = opa * Math.min(1, e.a * 1.6) * (.65 + .35 * Math.sin(t * 16 + e.p)); g.fillStyle = e.c ? "#fff3cf" : "#e6fbff"; e.r > .055 ? etoile(e.x, e.y, e.r * 1.35) : (g.beginPath(), g.arc(e.x, e.y, e.r * .42, 0, TAU), g.fill()); });
    g.globalAlpha = 1; placerBulle();
  }

  /* ---------- la bulle ---------- */
  function placerBulle() {
    if (!bulle) return; const c = bulle.cote, e = T * .5 * (c === "haut" || c === "bas" ? 1.02 : 1.18);
    bulle.el.style.transform = "translate(" + (px + (c === "droite" ? e : c === "gauche" ? -e : 0)).toFixed(1) + "px," + (py + (c === "haut" ? -e : c === "bas" ? e : 0)).toFixed(1) + "px)";
  }
  function taire() { if (!bulle) return; const b = bulle; bulle = null; b.el.classList.add("sort"); setTimeout(() => b.el.remove(), 320); b.fin(); }
  function dire(texte, o) {
    o = o || {}; taire();
    return new Promise((fin) => {
      const el = document.createElement("div"), b = document.createElement("div"); el.className = "geo-bulle " + (o.cote || "droite"); b.setAttribute("role", "status"); b.style.fontSize = bor(Tv * .125, window.innerWidth < 900 ? 15 : 21, 46).toFixed(1) + "px"; el.append(b); if (o.max) b.style.maxWidth = Math.round(o.max) + "px";
      const mots = texte.split(" "); mots.forEach((m, i) => { const s = document.createElement("span"); s.textContent = m; s.style.animationDelay = 160 + i * 95 + "ms"; b.append(s, i < mots.length - 1 ? " " : ""); });
      hote.append(el);
      if ((o.max && b.scrollWidth > b.clientWidth + 1) || (o.haut && b.offsetHeight > o.haut)) { el.remove(); fin(false); return; }   // pas la place : il se tait plutot que de cacher le jeu
      const moi = bulle = { el, cote: o.cote || "droite", fin }; placerBulle();
      mots.forEach((m, i) => setTimeout(() => { if (bulle === moi) parle = 1; }, 160 + i * 95));
      setTimeout(() => { if (bulle === moi) taire(); }, o.duree || 1300 + mots.length * 95 + texte.length * 42);
    });
  }

  const api = {
    el: hC, maj,
    humeur(h) { if (h === nom || !HUMEURS[h]) return api; const fort = h === "surprise" || h === "fete" || h === "panique"; Object.assign(cible, REPOS, HUMEURS[nom = h]); if (cligne < 0) cligne = 0; if (fort) { v.sy -= 5.5; v.sx += 4.6; } else { v.sy += 1.6; v.sx -= 1.3; } return api; },
    couleur(c) { coulVise = palette(c); v.sy -= 3; v.sx += 2.6; return api; },
    aller(x, y, o) { o = o || {}; cx = x; cy = y; raideur = o.raideur || 60; amort = o.amorti || 13; if (o.direct) { px = x; py = y; vx = vy = 0; } return api; },
    regarder(x, y) { regardEcran = x == null ? null : [x, y]; if (!regardEcran) gcx = gcy = 0; return api; },
    cligner() { cligne = 0; return api; }, clin() { clinT = 0; return api; },
    sauter(f) { v.y -= 5 * (f || 1); v.sy += 3 * (f || 1); v.sx -= 2.4 * (f || 1); return api; },
    ecraser(f) { v.sy -= 7 * (f || 1); v.sx += 6 * (f || 1); return api; },
    taille(n) { Tv = n; return api; }, cacher() { opaV = 0; taire(); return api; }, montrer() { opaV = 1; return api; },
    dire, taire, position: () => [px, py],
    detruire() { detruit = true; taire(); hC.remove(); }
  };
  if (!opts.manuel) { let av = performance.now(); const b = (n) => { if (detruit) return; if (opts.dedans && !hC.isConnected) { detruit = true; return; } if (hC.getClientRects().length) maj((n - av) / 1000); av = n; requestAnimationFrame(b); }; requestAnimationFrame(b); }
  return api;
};
/* Géo dans son creux : accueil, salle d'attente, tuiles de la tele. <div class="logis" data-geo="neutre"></div> suffit dans une page. */
window.GeoLogis = function (humeur, couleur, el) {
  const d = el || document.createElement("div"); d.className = "logis"; d.setAttribute("aria-hidden", "true");
  d.geo = Geo(d, { dedans: true, couleur: couleur || "bleu", vie: humeur === "neutre" }).humeur(humeur || "neutre"); return d;
};
document.querySelectorAll(".logis[data-geo]").forEach((e) => GeoLogis(e.dataset.geo, "bleu", e));
