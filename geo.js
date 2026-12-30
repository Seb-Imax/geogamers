/* Géo : la mascotte de GeoGamers, un petit robot.
   Son corps vient des images de Seb (medias/robot.webp : une ligne par couleur : le robot, la boule qu'il devient en chrono, puis ses antennes et ses reacteurs). Tout le reste est
   dessine en direct sur le canvas (visages, chiffres, flammes, trainee), et chaque parametre est relie a un ressort.

   const g = Geo(document.body, { taille: 180 });
   g.aller(x, y)            se deplace (centre, en pixels de la fenetre) : il se penche, tourne la tete et pousse ses reacteurs
   g.humeur("joie")         neutre, etonne, surprise, stress, panique, joie, fete, loupe (cherche), pense
   g.couleur("jaune")       bleu, jaune, rouge
   g.dire("...", { cote })  bulle a droite, gauche, haut ou bas ; rend une promesse a la fin
   g.regarder(x, y)         un point de l'ecran ; g.regarder() : droit devant
   g.minuteur(part, n)      il devient le chrono : ses reacteurs rentrent, sa coque se referme en boule, puis les secondes s'affichent (part : temps restant, 0 a 1)
   g.minuteur(null)         il se rouvre : son visage et ses reacteurs reviennent
   g.forme("losange")       un geste : oreilles, bras, brasG, etoile, pic, socle (antennes), losange (il fait un looping)
   g.flaque(s)              il encaisse un choc ; au-dela de 0,8 s il s'eteint, puis se rallume
   g.toucher(x, y)          un doigt le touche a l'ecran : il recule, plisse les yeux, un reflet le traverse et il prend la couleur du niveau suivant
   g.cligner(), g.clin(), g.sauter(force), g.taille(px), g.cacher(), g.montrer()
   En vol, il seme une trainee de petits carres de lumiere. */
(function () {
  "use strict";
  /* ---------- son image, partagee par tous les Géo de la page ---------- */
  const version = ((document.currentScript || {}).src || "").split("?")[1], LIGNE = { bleu: 0, jaune: 1, rouge: 2 }, tailles = [];
  let essais = 0; const planche = new Image();
  const charger = () => (planche.src = "medias/robot.webp" + (version || essais ? "?" + (version || "") + (essais ? "&e=" + essais : "") : ""));
  planche.onerror = () => { if (essais++ < 8) setTimeout(charger, 1200 * essais); }; charger();
  const prete = () => planche.complete && planche.naturalWidth > 0;
  /* la planche reduite de moitie en moitie : nette meme en tout petit */
  function reduite(n) {
    if (tailles[n]) return tailles[n]; const s = n ? reduite(n - 1) : planche, k = n ? .5 : 1, c = document.createElement("canvas"); c.width = Math.round((s.naturalWidth || s.width) * k); c.height = Math.round((s.naturalHeight || s.height) * k);
    const q = c.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(s, 0, 0, c.width, c.height); return (tailles[n] = c);
  }
  /* une bouffee de fumee toute douce, dessinee une seule fois */
  let nuage = null; function brume() { if (nuage) return nuage; nuage = document.createElement("canvas"); nuage.width = nuage.height = 64; const q = nuage.getContext("2d"); for (const [x, y, k] of [[32, 32, 26], [22, 36, 17], [42, 28, 18], [36, 42, 16], [26, 24, 15]]) { const d = q.createRadialGradient(x, y, 0, x, y, k); d.addColorStop(0, "rgba(150,164,178,.5)"); d.addColorStop(1, "rgba(150,164,178,0)"); q.fillStyle = d; q.fillRect(0, 0, 64, 64); } return nuage; }
  const TAU = Math.PI * 2, mel = (a, b, k) => a + (b - a) * k, bor = (x, a, b) => Math.max(a, Math.min(b, x)), dou = (x) => { x = bor(x, 0, 1); return x * x * (3 - 2 * x); };
  const rgb = (c, a) => "rgba(" + c.map((v) => Math.round(v)).join(",") + "," + (a == null ? 1 : a) + ")";

  /* ---------- couleurs, relevees sur les images : ecran, halo, flamme (bord, pointe) ---------- */
  const PAL = {
    bleu: { ecran: [168, 250, 252], halo: [34, 196, 226], bord: [74, 196, 238], pointe: [44, 120, 196] },
    jaune: { ecran: [255, 243, 158], halo: [246, 176, 40], bord: [250, 190, 78], pointe: [206, 122, 24] },
    rouge: { ecran: [255, 184, 178], halo: [246, 50, 54], bord: [252, 86, 80], pointe: [196, 28, 32] }
  };
  /* ---------- ses mesures, en pixels de l'image d'origine, comptees depuis le centre du corps ---------- */
  const RC = 280, DEMI = 288, HAUT = -281, LARG = 576, HT = 608, E = .7;                             // rayon du corps ; cadre du corps dans la planche ; echelle de la planche
  const ANT = [{ c: -1, sx: 808, sy: 0, x: -246, y: -354, px: -165, py: -238 }, { c: 1, sx: 888, sy: 0, x: 146, y: -354, px: 166, py: -238 }];
  const REACT = [{ x: -232, y: 243, dx: -.457, dy: .889, l: 158, w: 19 }, { x: -110, y: 310, dx: -.25, dy: .968, l: 176, w: 21 }, { x: 110, y: 310, dx: .25, dy: .968, l: 176, w: 21 }, { x: 232, y: 243, dx: .457, dy: .889, l: 158, w: 19 }];
  /* ses reacteurs, cote gauche (le droit est en miroir) : collerette et tube [x, y, l, h, ligne de la planche], attache a, centre de la bouche b */
  const TUBES = [{ base: [-228, 132, 70, 90, 94], tube: [-266, 150, 100, 110, 218], a: [-196, 181], b: [-226, 237] }, { base: [-142, 200, 110, 80, 160], tube: [-150, 228, 100, 102, 298], a: [-94, 238], b: [-110, 310] }];
  /* la coque qui se referme dessus : un volet de chaque cote, un au milieu */
  const VOLET = [[-245, 79], [-240, 100], [-232.5, 124], [-220, 151], [-204, 178], [-184, 203], [-159, 227], [-131, 247], [-101, 263], [-71, 273.5], [-43, 278], [-68.3, 232], [-88.2, 189.4], [-105.7, 143.5], [-153, 127], [-203, 105]];
  const MILIEU = [[-105.7, 143.5], [-53, 150.6], [0, 153], [53, 150.6], [105.7, 143.5], [88.2, 189.4], [68.3, 232], [43, 278], [0, 281], [-43, 278]];
  /* le looping, comme dans la video de Seb : instant, rotation (degres), place (en rayons du corps), ecrasement, antennes, poussee */
  const LOOPING = [[0, 0, 0, 0, 0, 0, 1], [.1, 0, 0, .2, .13, -.4, .8], [.19, -5, -.03, -.08, -.05, .5, 1.6], [.31, -27, -.33, -.52, 0, .95, 1.7], [.42, -12, -.37, -.74, 0, .8, 1.6], [.52, 34, .1, -.78, 0, .5, 1.5], [.6, 84, .5, -.5, 0, .4, 1.5], [.67, 134, .82, -.08, 0, .4, 1.5], [.74, 186, .88, .24, 0, .45, 1.5], [.81, 240, .6, .47, 0, .55, 1.45], [.88, 297, .2, .42, 0, .6, 1.3], [.94, 340, .02, .18, 0, .4, 1.15], [1, 360, 0, 0, 0, 0, 1]];
  const DUREE = 1.95;
  /* une courbe douce qui passe par tous les points (pentes continues : aucun a-coup) */
  function looping(u) {
    let i = 1; while (i < LOOPING.length - 1 && u > LOOPING[i][0]) i++; const A = LOOPING[i - 1], B = LOOPING[i], P = LOOPING[i - 2], S = LOOPING[i + 1], h = B[0] - A[0], x = bor((u - A[0]) / h, 0, 1), x2 = x * x, x3 = x2 * x;
    return A.map((a, k) => { const b = B[k], pa = P ? (b - P[k]) / (B[0] - P[0]) : 0, pb = S ? (S[k] - a) / (S[0] - A[0]) : 0; return (2 * x3 - 3 * x2 + 1) * a + (x3 - 2 * x2 + x) * h * pa + (3 * x2 - 2 * x3) * b + (x3 - x2) * h * pb; });
  }
  const RA = 1.333, LA = .2, H = -Math.PI / 2;       // rayon et epaisseur de l'anneau du chrono

  const REPOS = { sx: 1, sy: 1, rot: 0, y: 0, aG: 0, aD: 0, flam: 1, halo: .3, tremble: 0, goutte: 0, rebond: 0, orbite: 0, eclat: 0, excl: 0, eteint: 0, z: 0 };
  const HUMEURS = {                                  // aG, aD : antennes (positif : vers l'exterieur)
    neutre: {}, etonne: { aG: -.16, aD: -.16, y: -.03 },
    surprise: { aG: -.24, aD: -.24, excl: 1, flam: 1.25, halo: .46, y: -.05 },
    stress: { aG: 1.15, aD: 1.15, flam: .55, goutte: 1 },
    panique: { aG: 1.3, aD: 1.3, flam: .5, goutte: 1, tremble: 1 },
    joie: { rot: -.09, eclat: 1, halo: .4 },
    fete: { eclat: 1, orbite: 1, rebond: 1, flam: 1.25, halo: .5 },
    dort: { rot: .13, aG: .8, aD: .8, flam: .34, halo: .16, y: .05 }, loupe: { aG: .12, aD: -.12 }, pense: { rot: -.07, aG: .3, aD: -.1 }
  };
  const VISAGE = { panique: "stress", fete: "joie" };
  /* quand on le touche : la couleur suivante, et la tete qu'il fait en l'enfilant (niveau 1 : facile ; 2 : ah ; 3 : aie) */
  const SUITE = { bleu: "jaune", jaune: "rouge", rouge: "bleu" }, MINE = { bleu: "joie", jaune: "etonne", rouge: "stress" }, PENTE = -.72;      // pente du reflet, en radians
  const RAIDE = { sx: 260, sy: 260, y: 150, rot: 120, aG: 210, aD: 210, flam: 90, halo: 40, tremble: 60, goutte: 60, rebond: 60, orbite: 50, eclat: 70, excl: 260, eteint: 120, z: 250 };
  const AMORTI = { sx: 17, sy: 17, y: 12, rot: 13, aG: 9, aD: 9, flam: 14, halo: 13, tremble: 16, goutte: 16, rebond: 16, orbite: 15, eclat: 17, excl: 17, eteint: 22, z: 14 };
  const SEG = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];      // chiffres a sept barres

window.Geo = function (hote, opts) {
  opts = opts || {};
  const p = {}, v = {}, cible = Object.assign({}, REPOS); for (const k in REPOS) { p[k] = REPOS[k]; v[k] = 0; }
  let cle = PAL[opts.couleur] ? opts.couleur : "bleu", ancienne = cle, remp = 1; const lum = {}; for (const k in PAL.bleu) lum[k] = PAL[cle][k].slice();       // la nouvelle couleur monte dans son corps (remp : 0 a 1)

  /* ---------- le chrono : m va de 0 (Géo) a 1 (l'anneau est allume) ---------- */
  let m = 0, mV = 0, fr = 1, frV = 1, num = null, bat = 0, temps = "", coup = 1.5, arrivee = null, eclair = 0, verrou = 0;
  const mue = () => dou((m - .34) / .46), flammesOff = () => dou(m / .2), plie = () => dou((m - .17) / .24), volets = () => dou((m - .32) / .24), ferme = () => dou((m - .46) / .22), SCELLE = .7;      // les flammes s'eteignent, les tubes se replient, la coque pousse, se referme ; ensuite seulement les secondes et l'anneau

  /* ---------- la trainee : une toile a part, a la taille de l'ecran ---------- */
  let sil = null, sg = null, grains = [], ruban = [], comete = [], fumees = [], chemin = 0, sale = null, onduler = Math.random() * 6;
  function semer(x0, y0, dt) {
    if (opts.dedans) return; const L = Math.hypot(px - x0, py - y0), pas = Math.max(4, T * .05);
    if (opa > .5 && L / dt > T * 1.1) for (chemin += L; chemin > pas; chemin -= pas) {
      const f = Math.random(), nx = -(py - y0) / L, ny = (px - x0) / L, a = Math.random(); onduler += .16; const ecart = Math.sin(onduler) * T * .13 + (Math.random() + Math.random() - 1) * T * .26, x = x0 + (px - x0) * f, y = y0 + (py - y0) * f;
      if (grains.length < 260) grains.push({ x: x + nx * ecart, y: y + ny * ecart, vx: vx * .05 + (Math.random() - .5) * T * .16, vy: vy * .05 + (Math.random() - .5) * T * .16,
        r: T * (.007 + a * a * .024), a: 1, d: .7 + Math.random() * .75, creux: a > .45 && Math.random() < .3, c: Math.random() < .3 ? lum.halo.slice() : lum.ecran.slice() });
      ruban.push({ x, y, nx, ny, o: onduler, a: 1 });
    }
    if (tour > .16 && opa > .5) {
      const R = .43 * T, ox = px + .19 * R, oy = py + (decal(0) * T / 2) - .08 * R, bx = px + B[2] * R, by = py + decal(0) * T / 2 + B[3] * R, rot = B[1] * Math.PI / 180;
      if (tour < .42) for (let i = 0; i < 3; i++) { const r = REACT[Math.floor(Math.random() * 4)], k = R / RC, X = (r.x + r.dx * 120) * k, Y = (r.y + r.dy * 120) * k, dx = r.dx * Math.cos(rot) - r.dy * Math.sin(rot), dy = r.dx * Math.sin(rot) + r.dy * Math.cos(rot), f = T * (.5 + Math.random() * 1.3);      // la poussee du depart
        if (grains.length < 260) grains.push({ x: bx + X * Math.cos(rot) - Y * Math.sin(rot), y: by + X * Math.sin(rot) + Y * Math.cos(rot), vx: dx * f + (Math.random() - .5) * T * .5, vy: dy * f, r: T * (.005 + Math.random() * .009), a: 1, d: .4 + Math.random() * .4, creux: false, c: lum.ecran.slice() }); }
      if (tour > .3 && tour < .95) for (let n = Math.max(1, Math.ceil(Math.abs(psi - psi0) / .05)), i = 1; i <= n; i++) {
        const a = mel(psi0, psi, i / n), c = Math.cos(a), d = Math.sin(a), L = 1.75 * R, x = ox + c * L, y = oy + d * L, e = T * (Math.random() + Math.random() - .85) * .16, h = Math.random(); comete.push({ x, y, nx: c, ny: d, a: 1, o: a * 5 });
        if (Math.random() < .95 && grains.length < 260) grains.push({ x: x + c * e, y: y + d * e, vx: c * T * .1 + (Math.random() - .5) * T * .12, vy: d * T * .1 + (Math.random() - .5) * T * .12, r: T * (.008 + h * h * .015), a: 1, d: .8 + Math.random() * .8, creux: h > .5 && Math.random() < .35, c: lum.ecran.slice() });
        if (Math.random() < .3) fumees.push({ x: ox + c * R * 1.5 + (Math.random() - .5) * T * .1, y: oy + d * R * 1.5 + (Math.random() - .5) * T * .1, r: T * (.05 + Math.random() * .05), a: 1 });
      }
    }
    if (!grains.length && !ruban.length && !comete.length && !fumees.length) { if (sil && sale) { sg.clearRect(0, 0, sil.width, sil.height); sil.style.display = "none"; sale = null; } return; }
    const q = opts.ecran ? 1 : Math.min(1.5, window.devicePixelRatio || 1), [eL, eH] = opts.ecran || [innerWidth, innerHeight], W = Math.round(eL * q), Hh = Math.round(eH * q);      // ecran : la taille de la scene, si ce n'est pas la fenetre (intro)
    if (!sil) { sil = document.createElement("canvas"); sil.className = "geo-sillage"; hote.insertBefore(sil, hC); sg = sil.getContext("2d"); }
    if (sil.width !== W || sil.height !== Hh) { sil.width = W; sil.height = Hh; sale = null; } sil.style.display = "";
    sg.setTransform(q, 0, 0, q, 0, 0); if (sale) sg.clearRect(sale[0], sale[1], sale[2] - sale[0], sale[3] - sale[1]);
    const b = [1e9, 1e9, -1e9, -1e9], sali = (x, y, e) => { b[0] = Math.min(b[0], x - e); b[1] = Math.min(b[1], y - e); b[2] = Math.max(b[2], x + e); b[3] = Math.max(b[3], y + e); };
    grains = grains.filter((o) => (o.a -= dt / o.d) > 0); ruban = ruban.filter((o) => (o.a -= dt / .85) > 0); comete = comete.filter((o) => (o.a -= dt / 1.05) > 0); fumees = fumees.filter((o) => (o.a -= dt / 1.1) > 0);
    for (const o of fumees) { const R = o.r * (2.1 - o.a * 1.1); o.y -= T * .05 * dt; sg.globalAlpha = opa * .34 * dou(o.a * 1.2) * dou((1 - o.a) * 6); sg.drawImage(brume(), o.x - R, o.y - R, R * 2, R * 2); sali(o.x, o.y, R + 1); }
    trait(sali);
    sg.lineCap = "round"; sg.strokeStyle = rgb(lum.halo); sg.lineWidth = Math.max(1, T * .008);      // trois fils de lumiere ondulent au milieu des carres
    for (let l = 0; l < 3; l++) for (let i = 1; i < ruban.length; i++) {
      const A = ruban[i - 1], B = ruban[i]; if (Math.hypot(B.x - A.x, B.y - A.y) > T * .6) continue; const eA = Math.sin(A.o + l * .5) * T * (.09 + l * .025), eB = Math.sin(B.o + l * .5) * T * (.09 + l * .025);
      sg.globalAlpha = opa * B.a * B.a * .5; sg.beginPath(); sg.moveTo(A.x + A.nx * eA, A.y + A.ny * eA); sg.lineTo(B.x + B.nx * eB, B.y + B.ny * eB); sg.stroke(); if (!l) sali(B.x, B.y, T * .2);
    }
    for (const o of grains) {
      const f = Math.exp(-dt * 2.2); o.vx *= f; o.vy = o.vy * f + T * .12 * dt; o.x += o.vx * dt; o.y += o.vy * dt; const k = dou(o.a * 1.4), R = o.r * (.55 + .45 * k); sg.fillStyle = sg.strokeStyle = rgb(o.c);
      sg.globalAlpha = opa * k * .12; sg.fillRect(o.x - R * 2.1, o.y - R * 2.1, R * 4.2, R * 4.2); sg.globalAlpha = opa * k * .16; sg.fillRect(o.x - R * 1.5, o.y - R * 1.5, R * 3, R * 3);
      sg.globalAlpha = opa * k * .95; if (o.creux && R > 2) { sg.lineWidth = Math.max(1, R * .36); sg.strokeRect(o.x - R * .82, o.y - R * .82, R * 1.64, R * 1.64); } else sg.fillRect(o.x - R, o.y - R, R * 2, R * 2);
      sali(o.x, o.y, R * 2.2 + 2);
    }
    sale = b[0] < b[2] ? b : [0, 0, eL, eH];
  }

  /* le grand trait de lumiere du looping : large en tete, effile derriere, avec deux fils fins qui s'attardent */
  function trait(sali) {
    const n = comete.length; if (n < 3) return; const bord = (k, vieux) => { const l = []; for (let i = 0; i < n; i++) { const o = comete[i], a = Math.max(0, (o.a - vieux) / (1 - vieux)), tete = Math.min(1, (n - 1 - i) / 4 + .25); l.push([o.x, o.y, o.nx, o.ny, T * .044 * k * Math.pow(a, 1.1) * (tour ? Math.sqrt(tete) : 1)]); } return l; };
    const ruban2 = (l, coul, alpha) => { sg.globalAlpha = opa * alpha; sg.fillStyle = coul; sg.beginPath(); l.forEach((q, i) => sg[i ? "lineTo" : "moveTo"](q[0] + q[2] * q[4], q[1] + q[3] * q[4])); for (let i = l.length - 1; i >= 0; i--) { const q = l[i]; sg.lineTo(q[0] - q[2] * q[4], q[1] - q[3] * q[4]); } sg.closePath(); sg.fill(); };
    for (const [k, a] of [[4.2, .07], [2.9, .1], [1.9, .2]]) ruban2(bord(k, .16), rgb(lum.halo), a); ruban2(bord(1, .16), rgb(lum.ecran), .95); ruban2(bord(.45, .3), "#fff", .9);
    sg.lineWidth = Math.max(1, T * .008); sg.lineCap = sg.lineJoin = "round"; sg.strokeStyle = rgb(lum.halo);
    for (const c of [-1, 1]) for (let i = 2; i < n; i += 2) { const A = comete[i - 2], Z = comete[i], e = (o) => c * T * (.03 + .035 * Math.sin(o.o + c)) * (1.5 - o.a * .6); sg.globalAlpha = opa * .75 * Math.min(1, Z.a * 1.6); sg.beginPath(); sg.moveTo(A.x + A.nx * e(A), A.y + A.ny * e(A)); sg.lineTo(Z.x + Z.nx * e(Z), Z.y + Z.ny * e(Z)); sg.stroke(); }
    for (const o of comete) sali(o.x, o.y, T * .17);
  }

  /* ---------- elements ---------- */
  const hC = document.createElement("div"); hC.className = opts.dedans ? "geo dedans" : "geo"; let largeur = 0, vie = 1.2; const cv = document.createElement("canvas"); hC.append(cv); hote.append(hC);
  const g = cv.getContext("2d"), toiles = [0, 1].map(() => { const c = document.createElement("canvas"); return { c, q: c.getContext("2d"), etat: "" }; }); let T = opts.taille || 160, Tv = T, px = opts.x || 0, py = opts.y || 0, vx = 0, vy = 0, cx = px, cy = py, raideur = 60, amort = 13;
  let t = Math.random() * 9, nom = "neutre", gx = 0, gy = 0, gvx = 0, gvy = 0, gcx = 0, gcy = 0, regardEcran = null, penche = 0, tourne = 0;
  let touche = null, mine = null, reflet = false, doigt = null, droit = 0; let cligne = -1, prochain = 1.6, clinT = -1, parle = 0, goutteT = 0, visage = "neutre", ouvert = 1, bouche = null, tour = 0, B = looping(0), psi = 0, psi0 = 0, feu = 0, veille = 0, geste = 1 + Math.random() * 2, comA = 0;
  let pixels = [], opa = opts.cache ? 0 : 1, opaV = opa, bulle = null, detruit = false;
  const M = opts.dedans ? 3.2 : 3.8;                 // la toile deborde : antennes, flammes, halo
  function toile() { const r = Math.min(2, window.devicePixelRatio || 1), c = Math.round(Math.max(T, Tv) * M); if (cv.dataset.c === String(c)) return; cv.dataset.c = String(c); cv.width = c * r; cv.height = c * r; cv.style.width = cv.style.height = c + "px"; cv.style.margin = -c / 2 + "px 0 0 " + -c / 2 + "px"; }
  toile();

  /* ---------- le temps qui passe ---------- */
  const vit = () => Math.hypot(vx, vy) / T;
  function maj(dt) {
    if (opts.dedans) {                                // loge dans un creux : il en prend la taille
      const l = hote.clientWidth; if (l && l !== largeur) { largeur = l; T = Tv = l * .63; }
      if (nom === "loupe") { gcx = Math.sin(t * .95) * .75 + Math.sin(t * 2.3) * .2; gcy = Math.cos(t * .7) * .5; }      // il inspecte
      else if (mV) { }
      else if (nom === "pense") { gcx = Math.sin(t * .8) > 0 ? .7 : -.7; gcy = -.75; }                                 // les yeux au ciel
      else if (opts.vie && (vie -= dt) <= 0) {        // sur l'accueil : il regarde autour de lui, et sourit parfois
        const k = Math.random(); if (nom === "joie" || k > .3) { api.humeur("neutre"); gcx = (Math.random() - .5) * 2; gcy = (Math.random() - .6) * 1.1; if (Math.random() < .3) gcx = gcy = 0; } else { gcx = gcy = 0; api.humeur("joie"); }
        vie = 1.5 + Math.random() * 2.2; }
    }
    dt = Math.min(dt, .05); if (dt <= 0) return; const n = Math.max(1, Math.ceil(dt / .004)), d = dt / n, x0 = px, y0 = py;
    gestes(dt); muer(dt);
    if (veille > 0) veille -= dt; cible.eteint = veille > 0 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      t += d; for (const k in p) { v[k] += ((cible[k] - p[k]) * RAIDE[k] - v[k] * AMORTI[k]) * d; p[k] += v[k] * d; }
      const ax = (cx - px) * raideur - vx * amort, ay = (cy - py) * raideur - vy * amort; vx += ax * d; vy += ay * d; px += vx * d; py += vy * d;
      gvx += ((gcx - gx) * 150 - gvx * 20) * d; gvy += ((gcy - gy) * 150 - gvy * 20) * d; gx += gvx * d; gy += gvy * d;
      T += (Tv - T) * (1 - Math.exp(-d * 7)); opa += (opaV - opa) * (1 - Math.exp(-d * 10)); parle += (0 - parle) * (1 - Math.exp(-d * 9));
    }
    if (Math.abs(Tv - T) < .4) { T = Tv; } toile();
    const calme = mV || opts.dedans ? 0 : 1, kp = 1 - Math.exp(-dt * 9); penche += (bor(vx / T * .062, -.36, .36) * calme - penche) * kp; tourne += (bor(vx / T * .3, -1, 1) * calme - tourne) * kp;      // il se penche et tourne la tete vers la ou il va
    v.aG += (penche > 0 ? 1 : -.4) * Math.min(6, vit()) * dt * 6 * calme; v.aD += (penche < 0 ? 1 : -.4) * Math.min(6, vit()) * dt * 6 * calme;
    remp = Math.min(1, remp + dt / (reflet ? .85 : .7)); const kc = 1 - Math.exp(-dt * (reflet ? 9 : 6)), vers = PAL[reflet && remp < .34 ? ancienne : cle]; for (const k in lum) for (let j = 0; j < 3; j++) lum[k][j] += (vers[k][j] - lum[k][j]) * kc;      // touche : visage et flammes attendent le reflet
    feu *= Math.exp(-dt * 3.4); eclair *= Math.exp(-dt * 4.5); if (tour > 0) { tour += dt / DUREE * (mV ? 2.6 : 1); if (tour >= 1) { tour = 0; antenne(4); } } B = looping(tour); psi0 = psi; psi = (155 + B[1] * .9) * Math.PI / 180;
    if (arrivee && Math.hypot(cx - px, cy - py) < T * .45) { const f = arrivee; arrivee = null; f(); }
    if (regardEcran) { const dx = regardEcran[0] - px, dy = regardEcran[1] - py, L = Math.hypot(dx, dy) || 1, f = Math.min(1, L / (T * .9)); gcx = dx / L * f; gcy = dy / L * f; }
    if (touche) {                                     // on vient de le toucher : il reste bien de face jusqu'a la fin
      const a = (touche.t += dt); gcx = gcy = 0; vie = Math.max(vie, .7); geste = Math.max(geste, .7); if (cligne >= 0) cligne = -1;
      if (!touche.parti && a > .13 && remp >= 1) { touche.parti = a; ancienne = cle; cle = SUITE[cle]; remp = 0; reflet = true; antenne(-5); elan(1.1); gerbe(); }
      if (touche.parti && !touche.vu && a > touche.parti + .46) { touche.vu = true; mine = MINE[cle]; cible.goutte = cle === "rouge" ? 1 : 0; cible.aG = cible.aD = cle === "rouge" ? .5 : cle === "jaune" ? -.16 : 0; cible.eclat = cle === "bleu" ? 1 : 0; }
      if (touche.vu && a > touche.parti + 2.1) { touche = mine = null; Object.assign(cible, REPOS, HUMEURS[nom]); }
    }
    droit += ((touche ? 1 : 0) - droit) * (1 - Math.exp(-dt * (touche ? 16 : 4))); if (doigt && (doigt.t += dt / .55) >= 1) doigt = null;
    // clignements : naturels, jamais reguliers
    if (cligne >= 0) { cligne += dt / .2; if (cligne >= 1) cligne = -1; }
    if (clinT >= 0) { clinT += dt / .7; if (clinT >= 1) clinT = -1; }
    if ((prochain -= dt) <= 0) { if (cligne < 0 && clinT < 0 && visage !== "joie" && visage !== "stress") cligne = 0; prochain = 1.8 + Math.random() * 3.2; }
    // il change de visage comme un ecran : les yeux se ferment en trait, puis se rouvrent
    const veut = mine || (tour ? "joie" : VISAGE[nom] || nom); if (visage !== veut || m > .43) { ouvert = Math.max(0, ouvert - dt / .1); if (ouvert <= 0) visage = veut; } else ouvert = Math.min(1, ouvert + dt / .16);
    goutteT += dt; comA += dt * 4.4; semer(x0, y0, dt); poussieres(dt); dessiner();
  }
  /* de temps en temps il bouge une antenne, jette un oeil, donne un coup de reacteur ou fait un looping */
  function boucler() { if (tour || mV || m > 0 || opts.dedans) return; tour = 1e-6; cligne = -1; if (visage === "joie") ouvert = .99, visage = ""; }
  function gestes(dt) {
    if ((geste -= dt) > 0) return; const tranquille = mV || nom === "loupe" || nom === "pense" || nom === "stress" || nom === "panique", k = Math.random(); geste = (tranquille ? 2.4 : 1.4) + Math.random() * 2.4; if (nom === "panique") return;
    if (k < .3) v.aG += 9; else if (k < .6) v.aD += 9; else if (k < .8 || tranquille) { v.aG += 7; v.aD += 7; } else if (k < .94 || opts.dedans || bulle || vit() > .5) api.sauter(.45); else boucler();
  }
  /* les petits carres qui tombent de ses reacteurs, et ceux qui tournent autour de lui quand il fait la fete ; en unites de son rayon */
  const orbite = (a) => { const x = Math.cos(a) * 1.4, y = Math.sin(a) * .5, i = -.36; return [x * Math.cos(i) - y * Math.sin(i), x * Math.sin(i) + y * Math.cos(i)]; };
  function poussieres(dt) {
    const C = mue(), vol = vit() > 1, s = echelle(C); if (Math.random() < dt * (p.eteint > .4 || vol || m > .05 || tour ? 0 : 2.5 + feu * 24) * (T < 70 ? .6 : 1)) {
      const r = REACT[Math.floor(Math.random() * 4)], [x, y] = [r.x + r.dx * 60, r.y + r.dy * 60]; pixels.push({ x: x * s, y: y * s + decal(C), vx: r.dx * .3 + (Math.random() - .5) * .16, vy: .34 + Math.random() * .3, r: .014 + Math.random() * .022, a: 1, d: .8 + Math.random() * .7, creux: Math.random() < .35 }); }
    if (mV && m > .56 && m < 1) for (let i = 0; i < 2; i++) { const a = H + Math.max(.0001, fr * versee()) * TAU; pixels.push({ x: Math.cos(a) * RA, y: Math.sin(a) * RA, vx: (Math.random() - .5) * .9, vy: (Math.random() - .5) * .9, r: .02 + Math.random() * .03, a: 1, d: .3 + Math.random() * .4, creux: false }); }      // la tete de l'anneau crepite
    if (p.orbite > .3) { const n = Math.random() < dt * 70 ? 2 : 1; for (let i = 0; i < n; i++) { const [x, y] = orbite(comA - Math.random() * .1); if (pixels.length < 90) pixels.push({ x: x + (Math.random() - .5) * .1, y: y + (Math.random() - .5) * .1, vx: 0, vy: .05, r: .012 + Math.random() * .03, a: 1, d: .5 + Math.random() * .5, creux: Math.random() < .25 }); } }
    pixels = pixels.filter((o) => (o.a -= dt / o.d) > 0 && ((o.x += o.vx * dt), (o.y += o.vy * dt), true));
  }
  /* le reflet secoue ses flammes : quelques gouttes de lumiere s'en detachent */
  function gerbe() { const s = echelle(0); for (const r of REACT) for (let i = 0; i < 5; i++) { const q = 70 + Math.random() * 110, k = .3 + Math.random() * .45; pixels.push({ x: (r.x + r.dx * q) * s, y: (r.y + r.dy * q) * s + decal(0), vx: r.dx * k + (Math.random() - .5) * .3, vy: r.dy * k, r: .012 + Math.random() * .02, a: 1, d: .4 + Math.random() * .5, creux: Math.random() < .25 }); } }
  /* se changer en chrono, et en revenir */
  const versee = () => dou((m - .54) / .44), echelle = (C) => mel(opts.dedans ? .93 : .86, 1.12, C) / RC, decal = (C) => mel(opts.dedans ? -.15 : -.17, .015, C);
  function muer(dt) {
    const av = m; if (mV > m) m = Math.min(1, m + dt / 1.45); else if (mV < m) m = Math.max(0, m - dt / .95);
    if (av < .06 && m >= .06 && mV) for (const r of REACT) for (let i = 0; i < 7; i++) { const q = 20 + Math.random() * 120, e = echelle(0), k = .25 + Math.random() * .5; pixels.push({ x: (r.x + r.dx * q) * e, y: (r.y + r.dy * q) * e + decal(0), vx: r.dx * k + (Math.random() - .5) * .3, vy: r.dy * k, r: .012 + Math.random() * .022, a: 1, d: .35 + Math.random() * .4, creux: false }); }      // les flammes se brisent en etincelles
    if (av < SCELLE && m >= SCELLE && mV) { verrou = 1; v.sy -= .7; v.sx += .6; v.aG += 5; v.aD += 5; }                // clac : la coque est fermee
    if (av < .54 && m >= .54 && mV) { eclair = 1; v.aG -= 4; v.aD -= 4; }                                            // ses antennes envoient le courant dans l'anneau
    if (av < .97 && m >= .97) { bat = 1; v.aG += 7; v.aD += 7; }
    if (av > SCELLE && m <= SCELLE && !mV) { verrou = .8; v.aG += 6; v.aD += 6; }
    if (av > .18 && m <= .18 && !mV) { v.aG += 7; v.aD += 7; feu = 1; v.y -= 1.2; }                                  // ses reacteurs se rallument : il repart
    verrou *= Math.exp(-dt * 5);
    fr += (frV - fr) * (1 - Math.exp(-dt * 5)); bat *= Math.exp(-dt * 5.5);
    if (m <= 0 && !mV) num = null;
    if (mV && !temps && !regardEcran && (coup -= dt) <= 0) { if (gcx || gcy) { gcx = gcy = 0; coup = 2 + Math.random() * 3; } else { gcx = -.35 - Math.random() * .5; gcy = Math.random() * .9 - .1; coup = .7 + Math.random() * .7; } }   // un coup d'oeil au jeu
  }

  /* ---------- le corps : ses images, enroulees sur un cylindre pour qu'il tourne vraiment la tete ---------- */
  const courbe = (x, a) => { const n = x / DEMI; return DEMI * (n + a * (1 - n * n)); };
  /* boule : 0 le robot, 1 la boule ; rend la toile */
  function corps(a, ech, boule) {
    const w = toiles[boule], co = w.c, cg = w.q;
    const lg = Math.max(8, Math.ceil(LARG * ech)), ht = Math.max(8, Math.ceil(HT * ech)), k = [cle, remp < 1 ? ancienne + remp.toFixed(3) : "", a.toFixed(3), lg].join(); if (k === w.etat) return co; w.etat = k;
    if (co.width !== lg || co.height !== ht) { co.width = lg; co.height = ht; } else cg.clearRect(0, 0, lg, ht); cg.imageSmoothingQuality = "high";
    let niv = 0, e = E; while (niv < 4 && e * .5 >= ech * .98) { e *= .5; niv++; } const im = reduite(niv), z = Math.pow(.5, niv), bandes = Math.abs(a) < .004 ? 1 : 24;
    const poser = (c, y0, y1) => { cg.save(); cg.beginPath(); cg.rect(0, y0, lg, y1 - y0); cg.clip();
      for (let i = 0; i < bandes; i++) { const s0 = i / bandes * LARG, s1 = (i + 1) / bandes * LARG, d0 = (courbe(s0 - DEMI, a) + DEMI) * ech, d1 = (courbe(s1 - DEMI, a) + DEMI) * ech, plus = i < bandes - 1 ? 1 : 0;      // chaque bande deborde d'un pixel : aucune couture
        cg.drawImage(im, (s0 * E + boule * 404) * z, LIGNE[c] * 428 * z, Math.min(LARG - s0, s1 - s0 + plus / ech) * E * z, HT * E * z, d0, 0, d1 - d0 + plus, HT * ech); } cg.restore(); };
    if (remp >= 1) { poser(cle, 0, ht); return co; }
    if (reflet) { poser(ancienne, 0, ht); cg.save(); biais(cg, lg, ht); cg.beginPath(); cg.rect(-ht * 2, -ht * 3, ht * 4, ht * 3 + passage(ht)); cg.setTransform(1, 0, 0, 1, 0, 0); cg.clip(); poser(cle, 0, ht); cg.restore(); return co; }      // touche : la couleur suit le reflet
    const Y = ht * (1 - dou(remp)); poser(ancienne, 0, Y); poser(cle, Y, ht);      // changement de niveau : la couleur monte
    cg.globalCompositeOperation = "source-atop"; const d = cg.createLinearGradient(0, Y - ht * .07, 0, Y + ht * .03); d.addColorStop(0, "rgba(255,255,255,0)"); d.addColorStop(.7, "rgba(255,255,255,.75)"); d.addColorStop(1, "rgba(255,255,255,0)"); cg.fillStyle = d; cg.fillRect(0, Y - ht * .07, lg, ht * .1); cg.globalCompositeOperation = "source-over"; return co;
  }
  /* le reflet : une barre de lumiere en biais, nette devant, avec un voile qui s'etire derriere ; elle passe sur tout son corps, visage compris, jamais a cote */
  const biais = (q, l, h) => { q.translate(l / 2, h * .47); q.rotate(PENTE); }, passage = (h) => mel(-.66, .72, dou(remp)) * h; let verre = null;
  function vernis(ech) {
    const passe = reflet && remp < 1; if (!passe && !doigt) return; const im = toiles[0].c, l = im.width, h = im.height; if (!verre) verre = document.createElement("canvas"); const q = verre.getContext("2d"); if (verre.width !== l || verre.height !== h) { verre.width = l; verre.height = h; } else q.clearRect(0, 0, l, h);
    if (passe) {
      const y = passage(h), e = h * .085, v = h * .34, clair = lum.ecran.map((c) => mel(c, 255, .75)); q.save(); biais(q, l, h);
      const d = q.createLinearGradient(0, y - v, 0, y); d.addColorStop(0, rgb(lum.ecran, 0)); d.addColorStop(1, rgb(lum.ecran, .5)); q.fillStyle = d; q.fillRect(-h * 2, y - v, h * 4, v);
      const b = q.createLinearGradient(0, y - e, 0, y + h * .012); b.addColorStop(0, rgb(clair, 0)); b.addColorStop(.45, rgb(clair, .8)); b.addColorStop(.88, rgb(clair, .97)); b.addColorStop(1, rgb(clair, 0)); q.fillStyle = b; q.fillRect(-h * 2, y - e, h * 4, e * 1.2); q.restore();
    }
    if (doigt) {                                      // la ou le doigt s'est pose : une petite onde sur la vitre
      const x = (doigt.x + DEMI) * ech, y = (doigt.y - HAUT) * ech, k = doigt.t, r = mel(24, 150, 1 - (1 - k) * (1 - k)) * ech, a = (1 - k) * (1 - k), d = q.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, rgb(lum.ecran, .34 * a)); d.addColorStop(.8, rgb(lum.ecran, .1 * a)); d.addColorStop(1, rgb(lum.ecran, 0)); q.fillStyle = d; q.fillRect(x - r, y - r, r * 2, r * 2);
      q.strokeStyle = rgb(lum.ecran, .8 * a); q.lineWidth = Math.max(1, 11 * ech * (1 - k * .6)); q.beginPath(); q.arc(x, y, r * .82, 0, TAU); q.stroke();
    }
    q.globalCompositeOperation = "destination-in"; q.drawImage(im, 0, 0); q.globalCompositeOperation = "source-over"; g.drawImage(verre, -DEMI, HAUT, l / ech, h / ech);
  }
  /* un trait (w) ou une forme pleine (w = 0) de neon : la lumiere deborde autour */
  function neon(w, tracer, force) {
    const A = g.globalAlpha; g.lineCap = g.lineJoin = "round"; g.strokeStyle = rgb(lum.halo); g.beginPath(); tracer();
    for (const [e, a] of [[46, .09], [28, .13], [13, .24]]) { g.globalAlpha = A * a * (force || 1); g.lineWidth = w + e; g.stroke(); }
    g.globalAlpha = A; if (w) { g.strokeStyle = rgb(lum.ecran); g.lineWidth = w; g.stroke(); } else { g.fillStyle = rgb(lum.ecran); g.fill("evenodd"); }
  }
  /* ---------- ses visages, traces sur ceux des images ---------- */
  function dessinerVisage(f, clin) {
    const n = visage, bouge = bouche ? bouche() : parle > .04 ? parle * (.45 + .55 * Math.abs(Math.sin(t * 17))) : 0, o = Math.min(dou(ouvert), 1 - f);
    const place = (x, y, f2) => { const a = tourneFace; g.save(); g.translate(courbe(x + gx * 20, a), y + gy * 15); g.scale(1 - 2 * a * x / DEMI, 1); f2(); g.restore(); };
    const oeil = (c) => place(c * (n === "stress" ? 90 : 97), n === "stress" || n === "touche" ? -24 : n === "joie" ? -34 : n === "pense" ? -36 : -28, () => {
      if (n === "dort") return neon(14, () => { g.moveTo(-34, -4); g.quadraticCurveTo(0, 24, 34, -4); });          // les paupieres closes
      if (o < .16) return neon(9, () => { g.moveTo(-34, 0); g.lineTo(34, 0); });                                  // ferme : un simple trait
      g.scale(1, o); if (clin && c > 0) return neon(14, () => { g.moveTo(-34, 6); g.quadraticCurveTo(0, -20, 34, 6); });
      if (n === "touche") return neon(15, () => { g.moveTo(c * 25, -23); g.lineTo(-c * 24, 0); g.lineTo(c * 25, 23); });      // il plisse les yeux
      if (n === "joie") neon(15, () => { g.moveTo(-37, 16); g.bezierCurveTo(-34, -32, 34, -32, 37, 16); });
      else if (n === "stress") neon(15, () => { g.moveTo(c * 30, -28); g.lineTo(-c * 30, 0); g.lineTo(c * 30, 29); });
      else if (n === "surprise") { const ox = -c * 8 + gx * 9, oy = -3 + gy * 9; neon(0, () => { g.ellipse(0, 3, 51, 57, 0, 0, TAU); g.moveTo(ox + 26, oy); g.ellipse(ox, oy, 26, 31, 0, 0, TAU); g.moveTo(ox - 2, oy - 11); g.ellipse(ox - 10, oy - 11, 8, 9, 0, 0, TAU); }); }
      else if (n === "loupe" && c > 0) neon(0, () => { g.ellipse(0, 0, 36, 49, 0, 0, TAU); g.moveTo(-6, -20); g.ellipse(-14, -20, 8, 11, 0, 0, TAU); });
      else { const [rx, ry] = n === "etonne" ? [31, 50] : n === "loupe" ? [23, 30] : n === "pense" ? [25, 36] : [27, 41]; neon(0, () => g.ellipse(0, 0, rx, ry, 0, 0, TAU)); }
    });
    oeil(-1); oeil(1); const A = g.globalAlpha; g.globalAlpha = A * dou(ouvert);
    if (n === "surprise" || n === "etonne") for (const c of [-1, 1]) place(c * 100, n === "etonne" ? -98 : -102, () => neon(9, () => { g.moveTo(c * 25, 11); g.quadraticCurveTo(c * 8, -10, -c * 24, -7); }));
    if (n === "stress") for (const c of [-1, 1]) place(c * 74, -84, () => neon(9, () => { g.moveTo(c * 19, 10); g.quadraticCurveTo(-c * 8, 9, -c * 21, -10); }));
    if (n === "joie") for (const c of [-1, 1]) place(c * 144, 17, () => { for (const k of [-15, 0, 15]) neon(5, () => { g.moveTo(k - 5, 9); g.lineTo(k + 5, -9); }); });
    if (n === "loupe") place(97, -28, () => { g.lineCap = "round"; neon(11, () => { g.moveTo(70, 0); g.arc(0, 0, 70, 0, TAU); }); neon(17, () => { g.moveTo(57, 57); g.lineTo(79, 82); }); g.globalAlpha *= .5; neon(6, () => g.arc(0, 0, 54, Math.PI * 1.08, Math.PI * 1.4)); });
    place(0, n === "stress" ? 60 : n === "surprise" ? 56 : 38, () => {
      if (n === "joie") { const h = 45 + bouge * 16; g.translate(0, -24); neon(0, () => { g.moveTo(-46, 0); g.quadraticCurveTo(0, 8, 46, 0); g.quadraticCurveTo(53, 0, 50, 10); g.bezierCurveTo(44, h, 20, h + 5, 0, h + 5); g.bezierCurveTo(-20, h + 5, -44, h, -50, 10); g.quadraticCurveTo(-53, 0, -46, 0); }); }
      else if (n === "stress") neon(12, () => { for (let i = 0; i <= 40; i++) { const u = i / 40, x = mel(-70, 70, u), y = Math.sin(u * TAU * 3.25 + t * 9) * 7.5; i ? g.lineTo(x, y) : g.moveTo(x, y); } });
      else if (n === "surprise") neon(0, () => g.ellipse(0, 0, 22 - bouge * 3, 27 + bouge * 9, 0, 0, TAU));
      else if (n === "touche") neon(12, () => { g.moveTo(-22, 0); g.quadraticCurveTo(0, 17, 22, 0); });
      else if (bouge > .07) neon(0, () => g.ellipse(0, 4, 32 - bouge * 6, 6 + bouge * 22, 0, 0, TAU));
      else if (n === "pense") for (let i = -1; i <= 1; i++) { const k = .5 + .5 * Math.sin(t * 5 - i * 1.1); g.save(); g.globalAlpha *= .35 + .65 * k; neon(0, () => g.arc(i * 30, 4, 7 + 3 * k, 0, TAU)); g.restore(); }
      else if (n === "dort") { const r = .5 + .5 * Math.sin(t * 1.9); neon(0, () => g.ellipse(0, 8, 9 + 6 * r, 7 + 9 * r, 0, 0, TAU)); }      // il respire
      else if (n === "etonne") neon(0, () => g.ellipse(0, 8, 13, 15, 0, 0, TAU));
      else neon(12, () => { g.moveTo(-36, 0); g.quadraticCurveTo(0, 11, 36, 0); });
    }); g.globalAlpha = A;
  }
  let tourneFace = 0;
  /* ---------- les secondes, en chiffres d'horloge, comme sur le gif ---------- */
  function chiffres(n, h) {
    const s = String(Math.max(0, n)), w = h * .53, e = h * .155, pas = w + h * .2, j = e * .1, a = w / 2, b = h / 2, q = e / 2, x0 = -(s.length - 1) * pas / 2 - (s[0] === "1" ? a - q : 0);      // un 1 en tete n'occupe que la droite de sa case : on recentre
    const barre = (x, y, x1, y1) => { const dx = Math.sign(x1 - x), dy = Math.sign(y1 - y), X = x + dx * j, Y = y + dy * j, X1 = x1 - dx * j, Y1 = y1 - dy * j; g.moveTo(X, Y); g.lineTo(X + dx * q + dy * q, Y + dy * q + dx * q); g.lineTo(X1 - dx * q + dy * q, Y1 - dy * q + dx * q); g.lineTo(X1, Y1); g.lineTo(X1 - dx * q - dy * q, Y1 - dy * q - dx * q); g.lineTo(X + dx * q - dy * q, Y + dy * q - dx * q); g.closePath(); };
    const P = { a: [-1, -1, 1, -1], b: [1, -1, 1, 0], c: [1, 0, 1, 1], d: [-1, 1, 1, 1], e: [-1, 0, -1, 1], f: [-1, -1, -1, 0], g: [-1, 0, 1, 0] };
    g.save(); g.transform(1, 0, -.06, 1, 0, 0); neon(0, () => { for (let i = 0; i < s.length; i++) for (const k of SEG[+s[i]]) { const c = P[k], x = x0 + i * pas; barre(x + c[0] * (a - q), c[1] * (b - q), x + c[2] * (a - q), c[3] * (b - q)); } }, .8 + bat * .6); g.restore();
  }
  /* ---------- les flammes : elles vacillent, s'allongent quand il pousse et trainent derriere lui ---------- */
  function flammes(C) {
    const pousse = Math.max(0, p.flam * (1 - bor(p.eteint, 0, 1)) + feu * .5 + Math.min(.4, vit() * .05)) * (tour ? B[6] : 1) * (1 - flammesOff()), part = mV ? flammesOff() * 95 : 0, tx = -bor(vx / T, -7, 7) * 9 * (1 - C), ty = -bor(vy / T, -7, 7) * 5 * (1 - C), hoquet = p.goutte > .3 ? .7 + .3 * Math.sin(t * 31) * Math.sin(t * 13) : 1; if (pousse < .03) return;
    REACT.forEach((r0, i) => {
      const r = part ? Object.assign({}, r0, { x: r0.x + r0.dx * part, y: r0.y + r0.dy * part }) : r0;      // en s'eteignant, elles se detachent du tube
      const L = r.l * pousse * hoquet * (.9 + .07 * Math.sin(t * 23 + i * 2.1) + .06 * Math.sin(t * 37 + i)), nx = -r.dy, ny = r.dx, X = courbe(r.x, tourneFace), bx = X + r.dx * L + tx + Math.sin(t * 19 + i * 1.7) * 4, by = r.y + r.dy * L + ty, w = r.w * Math.min(1.12, .8 + pousse * .22);
      const langue = (l, W, recule) => { const cx1 = X + r.dx * L * .34 * l + tx * .1, cy1 = r.y + r.dy * L * .34 * l + ty * .1, ex = X + (bx - X) * l, ey = r.y + (by - r.y) * l, x0 = X - r.dx * recule, y0 = r.y - r.dy * recule; g.beginPath(); g.moveTo(x0 + nx * W * .82, y0 + ny * W * .82); g.quadraticCurveTo(cx1 + nx * W * 1.5, cy1 + ny * W * 1.5, ex, ey); g.quadraticCurveTo(cx1 - nx * W * 1.5, cy1 - ny * W * 1.5, x0 - nx * W * .82, y0 - ny * W * .82); g.closePath(); };
      const A = g.globalAlpha, R0 = L * .8 + 34, h = g.createRadialGradient(X + r.dx * L * .3, r.y + r.dy * L * .3, 4, X + r.dx * L * .3, r.y + r.dy * L * .3, R0); for (const [q, a] of [[0, .36], [.3, .2], [.6, .07], [.85, .015], [1, 0]]) h.addColorStop(q, rgb(lum.bord, a)); g.fillStyle = h; g.fillRect(X + r.dx * L * .3 - R0, r.y + r.dy * L * .3 - R0, R0 * 2, R0 * 2);
      const d = g.createLinearGradient(X, r.y, bx, by); d.addColorStop(0, rgb(lum.ecran)); d.addColorStop(.3, rgb(lum.bord)); d.addColorStop(.72, rgb(lum.bord, .85)); d.addColorStop(1, rgb(lum.pointe, .1)); g.fillStyle = d; langue(1, w, 6); g.fill();
      g.globalAlpha = A * .55; g.fillStyle = rgb(lum.ecran, .55); langue(.8 + .05 * Math.sin(t * 29 + i), w * .74, 6); g.fill();                                          // une langue plus claire au milieu
      g.globalAlpha = A; const c = g.createLinearGradient(X, r.y, X + (bx - X) * .62, r.y + (by - r.y) * .62); c.addColorStop(0, "#fff"); c.addColorStop(.55, rgb(lum.ecran)); c.addColorStop(1, rgb(lum.ecran, 0)); g.fillStyle = c; langue(.62, w * .5, 6); g.fill();
      if (p.goutte > .3 && C < .5) for (let k = 0; k < 2; k++) { const u = (t * 1.6 + i * .37 + k * .5) % 1, q = L * (1 + u * .75); g.globalAlpha = A * p.goutte * (1 - u); g.fillStyle = rgb(lum.bord); g.beginPath(); g.ellipse(X + r.dx * q + (k ? 9 : -9), r.y + r.dy * q, 5 * (1 - u * .5), 9 * (1 - u * .5), 0, 0, TAU); g.fill(); }      // en panne : elles crachotent
      g.globalAlpha = A;
    });
  }
  function antennes(C) {      // touche : elles changent quand le reflet passe en haut
    let niv = 0; const ech = echelle(C) * T / 2 * (cv.width / +cv.dataset.c); let e = E; while (niv < 3 && e * .5 >= ech) { e *= .5; niv++; } const im = reduite(niv), z = Math.pow(.5, niv), lig = LIGNE[remp > (reflet ? .3 : .92) ? cle : ancienne] * 428;
    for (const a of ANT) { const X = courbe(a.px, tourneFace) - a.px; g.save(); g.translate(a.px + X, a.py); g.rotate(a.c * (bor(a.c < 0 ? p.aG : p.aD, -.6, mel(1.6, .8, C)) + (tour ? B[5] : 0))); const s = mel(1, .84, C); g.scale(s, s); g.drawImage(im, a.sx * z, (lig + a.sy) * z, 70 * z, 91 * z, a.x - a.px, a.y - a.py, 100, 130); g.restore(); }
  }
  /* ---------- la transformation : les tubes pivotent et rentrent, la coque pousse par-dessous et se referme (d'apres la video de Seb) ---------- */
  const tracer = (P, c) => { g.beginPath(); P.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x * c, y)); g.closePath(); };
  function coque() {
    const ech = echelle(mue()) * T / 2 * (cv.width / +cv.dataset.c); let niv = 0, e = E; while (niv < 3 && e * .5 >= ech) { e *= .5; niv++; } const im = reduite(niv), z = Math.pow(.5, niv), lig = LIGNE[remp > .5 ? cle : ancienne] * 428, q = plie(), pousse = volets(), clos = ferme(), noir = flammesOff();
    g.save(); g.globalAlpha *= .55 * q; g.fillStyle = "#04070d"; tracer(VOLET, 1); g.fill(); tracer(VOLET, -1); g.fill(); tracer(MILIEU, 1); g.fill(); g.restore();      // l'interieur de la coque, dans l'ombre
    for (const o of TUBES) for (const c of [-1, 1]) {
      const X = (P) => c < 0 ? P[0] : -P[0] - P[2], piece = (P) => g.drawImage(im, (c < 0 ? 808 : 888) * z, (lig + P[4]) * z, P[2] * E * z, P[3] * E * z, X(P), P[1], P[2], P[3]);
      const ax = -c * o.a[0], ay = o.a[1], dx = -c * o.b[0] - ax, dy = o.b[1] - ay, L = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) - Math.PI / 2, k = 1 - .78 * q;
      g.save(); g.translate(-ax * .17 * q, -ay * .15 * q); piece(o.base);
      g.save(); g.translate(ax, ay); g.rotate(ang); g.scale(1 - .06 * q, k); g.rotate(-ang); g.translate(-ax, -ay); piece(o.tube); g.restore();
      g.translate(ax + dx * k, ay + dy * k); g.rotate(ang); const W = 35, h = W * (.3 + .64 * q);
      if (q > .02) { g.save(); g.globalAlpha *= Math.min(1, q * 5); const d = g.createLinearGradient(-W, 0, W, 0); d.addColorStop(0, "#3c485e"); d.addColorStop(.35, "#8d9bb0"); d.addColorStop(.6, "#5d6a81"); d.addColorStop(1, "#2a3447"); g.fillStyle = d; g.beginPath(); g.ellipse(0, 0, W, h, 0, 0, TAU); g.fill(); g.restore(); }      // la bouche du tube se tourne vers nous
      g.globalAlpha *= o === TUBES[1] ? noir : Math.min(1, q * 5); g.fillStyle = "#070b12"; g.beginPath(); g.ellipse(0, 0, W * .8, h * .8, 0, 0, TAU); g.fill(); g.restore();
    }
    if (pousse < .01) return; const boule = () => g.drawImage(im, 404 * z, lig * z, LARG * E * z, HT * E * z, -DEMI, HAUT, LARG, HT), ouvre = (1 - clos) * .36;
    const volet = (P, c) => { g.save(); tracer(P, c); g.save(); g.clip(); boule(); if (clos < 1) { g.fillStyle = "rgba(4,8,14," + .3 * (1 - clos) + ")"; g.fill(); } g.restore(); if (clos < .98) { g.lineJoin = "round"; g.strokeStyle = "rgba(6,10,16," + .85 * (1 - clos) + ")"; g.lineWidth = 7; g.stroke(); g.strokeStyle = "rgba(150,168,192," + .55 * (1 - clos) + ")"; g.lineWidth = 2; g.stroke(); } g.restore(); };
    g.save(); g.translate(0, 281); g.scale(mel(.7, 1, pousse), pousse); g.translate(0, -281); volet(MILIEU, 1); g.restore();
    for (const c of [-1, 1]) { g.save(); g.translate(c * (54 + 9 * (1 - clos)), 276 + 9 * (1 - clos)); g.rotate(c * ouvre); g.scale(mel(.2, 1, pousse), mel(.1, 1, pousse)); g.translate(-c * 54, -276); volet(VOLET, -c); g.restore(); }
  }
  /* la lumiere court dans les rainures quand la coque se verrouille */
  function rainures(k) { g.save(); g.globalAlpha *= k; neon(4, () => { for (const c of [-1, 1]) { g.moveTo(c * 243, 80); g.quadraticCurveTo(c * 165, 128, c * 105.7, 143.5); g.moveTo(c * 105.7, 143.5); g.quadraticCurveTo(c * 82, 214, c * 43, 274); } g.moveTo(-105.7, 143.5); g.quadraticCurveTo(0, 161, 105.7, 143.5); }); g.restore(); }
  /* ---------- l'anneau du chrono : un tube de lumiere, avec un carre au bout ---------- */
  function anneau() {
    if (m <= .02) return; const pose = versee(), tourA = Math.max(.0001, bor(fr, 0, 1) * pose) * TAU, a1 = H + tourA, A = opa; g.save(); g.lineCap = "round";
    if (eclair > .04) { g.strokeStyle = rgb(lum.ecran); for (const c of [-1, 1]) { g.globalAlpha = A * eclair; g.lineWidth = .035; g.beginPath(); g.moveTo(c * .72, -1.05); for (let i = 1; i < 5; i++) g.lineTo(mel(c * .72, 0, i / 5) + (Math.random() - .5) * .16, mel(-1.05, -RA, i / 5) + (Math.random() - .5) * .16); g.lineTo(0, -RA); g.stroke(); } }      // le courant part de ses antennes
    if (pose > .001) {
      const urgent = temps === "panique" ? .5 + .5 * Math.sin(t * 12) : 0; g.strokeStyle = rgb(lum.halo);
      for (const [w, a] of [[.5, .08], [.36, .14], [LA, 1]]) { g.globalAlpha = A * a * (a < 1 ? 1 + bat + urgent : 1); g.lineWidth = w; g.beginPath(); g.arc(0, 0, RA, H, a1); g.stroke(); }
      g.globalAlpha = A * .95; g.strokeStyle = rgb(lum.ecran); g.lineWidth = LA * .34; g.beginPath(); g.arc(0, 0, RA, H, a1); g.stroke();
      const x = Math.cos(a1) * RA, y = Math.sin(a1) * RA, c = LA * (.62 + .22 * bat); g.translate(x, y); g.rotate(a1 + t * (m < 1 ? 5 : .5)); g.globalAlpha = A * .3; g.fillStyle = rgb(lum.ecran); g.fillRect(-c * 1.5, -c * 1.5, c * 3, c * 3); g.globalAlpha = A; g.fillStyle = "#fff"; g.fillRect(-c * .85, -c * .85, c * 1.7, c * 1.7);
    }
    g.restore(); g.globalAlpha = A;
  }
  function etoile(x, y, r) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = i % 2 ? r * .26 : r; g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q * 1.15); } g.closePath(); g.fill(); }
  const carres = () => { for (const o of pixels) { const k = dou(o.a * 1.6), r = o.r * (.6 + .4 * k); g.fillStyle = g.strokeStyle = rgb(lum.ecran); g.globalAlpha = opa * k * .16; g.fillRect(o.x - r * 1.9, o.y - r * 1.9, r * 3.8, r * 3.8); g.globalAlpha = opa * k * .92; if (o.creux && r * T > 3) { g.lineWidth = r * .4; g.strokeRect(o.x - r * .8, o.y - r * .8, r * 1.6, r * 1.6); } else g.fillRect(o.x - r, o.y - r, r * 2, r * 2); } g.globalAlpha = opa; };

  function dessiner() {
    const c = +cv.dataset.c, r = cv.width / c, u = T / 2; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, c, c); const lo = tour ? .43 * T * (1 - mue()) : 0; hC.style.transform = "translate3d(" + (px + B[2] * lo).toFixed(2) + "px," + (py + B[3] * lo).toFixed(2) + "px,0)";
    if (opa < .01) return; g.globalAlpha = opa; g.translate(c / 2, c / 2); g.scale(u, u);
    const C = mue(), s = echelle(C), et = bor(p.eteint, 0, 1), ok = prete(), hal = bor(p.halo, 0, 1) * (1 - et) * mel(1, .5, C) * .8;
    { const y = decal(C) - .12, d = g.createRadialGradient(0, y, .5, 0, y, 1.45); for (const [q, a] of [[0, 1], [.2, .72], [.45, .34], [.7, .11], [.88, .025], [1, 0]]) d.addColorStop(q, rgb(lum.halo, hal * a)); g.fillStyle = d; g.beginPath(); g.arc(0, y, 1.45, 0, TAU); g.fill(); }
    const tr = bor(p.tremble, 0, 1.2) * .02, bo = bor(p.rebond, 0, 1), flotte = Math.sin(t * 2.1) * mel(.032, .008, C) * (1 - et), saute = bo * Math.sin(t * 5.6) * .07;
    tourneFace = bor(gx * .85 + tourne, -1, 1) * .2 * mel(1, .6, C); const rot = (p.rot * mel(1, .2, C) + Math.sin(t * 1.3) * .018 * (1 - C)) * (1 - droit) + penche + bo * Math.sin(t * 2.8) * .13 + (tour ? B[1] * Math.PI / 180 : 0) + et * .12;
    const pose = () => { g.translate(Math.sin(t * 61) * tr, p.y + decal(C) + flotte + saute + et * .16 + Math.cos(t * 53) * tr * .5); g.rotate(rot); const rec = 1 - bor(p.z, -.12, .3); g.scale(rec * p.sx * s * (1 + (tour ? B[4] * .7 : 0)), rec * p.sy * s * (1 - (tour ? B[4] : 0))); };
    carres(); g.save(); pose(); flammes(C); g.restore(); anneau();
    g.save(); pose(); if (ok) antennes(C);
    if (ok) {
      const ech = s * u * r, poser = (b) => { const im = corps(tourneFace, ech, b); g.drawImage(im, -DEMI, HAUT, im.width / ech, im.height / ech); };
      if (m < .1) poser(0); if (m > 0) { g.save(); g.globalAlpha *= Math.min(1, m / .1); poser(1); if (m < SCELLE) coque(); g.restore(); } if (verrou > .03) rainures(Math.min(1, verrou));
    }
    else { g.fillStyle = "#39414f"; g.beginPath(); g.arc(0, 0, RC, 0, TAU); g.fill(); g.fillStyle = "#0b1420"; g.beginPath(); g.roundRect(-188, -150, 376, 258, 90); g.fill(); }      // l'image arrive : le chrono reste lisible
    // l'ecran : son visage, ou les secondes ; jamais les deux
    const f = cligne >= 0 ? Math.sin(cligne * Math.PI) : 0, chr = num != null ? dou((m - .57) / .2) : 0; g.save(); g.translate(0, -22); g.globalAlpha = opa * (1 - et);
    if (chr <= 0) { g.save(); g.translate(0, 22); dessinerVisage(f, clinT > .08 && clinT < .92); g.restore(); }
    else { const z = mel(.12, 1, chr) * (1 + .1 * bat); g.save(); g.globalAlpha *= Math.min(1, chr * 3); g.translate(courbe(gx * 14, tourneFace), gy * 8); g.scale(z * (1 - Math.abs(tourneFace) * .3), z); chiffres(num, (String(num).length > 2 ? 150 : 188) * (opts.dedans ? 1.09 : 1)); g.restore(); }
    g.restore();
    if (ok && m < .1) vernis(s * u * r);
    if (et > .03 && et < .97) { g.globalAlpha = opa * Math.sin(et * Math.PI); neon(7, () => { const w = 150 * (1 - et); g.moveTo(-w, -22); g.lineTo(w, -22); }); g.globalAlpha = opa; }      // il s'eteint et se rallume comme une vieille tele
    if (p.goutte > .05 && C < .6) { const q = (goutteT % 1.7) / 1.7, a = bor(p.goutte, 0, 1) * Math.min(1, q * 6, (1 - q) * 5) * (1 - C); g.save(); g.globalAlpha = opa * a * (1 - et); g.translate(153, mel(-86, -20, dou(q))); neon(7, () => { g.moveTo(0, -30); g.bezierCurveTo(6, -14, 15, -4, 15, 10); g.arc(0, 10, 15, 0, Math.PI); g.bezierCurveTo(-15, -4, -6, -14, 0, -30); }); g.restore(); }
    if (p.excl > .03 && C < .4 && !tour) { const q = bor(p.excl, 0, 1.2); g.save(); g.globalAlpha = opa * Math.min(1, q); g.translate(96, -292); g.rotate(.22); g.scale(q, q); neon(0, () => { g.moveTo(-10, -72); g.lineTo(11, -72); g.lineTo(6, -16); g.lineTo(-5, -16); g.closePath(); g.moveTo(9, 7); g.arc(0, 7, 9, 0, TAU); }); g.restore(); }
    if (p.eclat > .03 && C < .9 && !tour) { g.fillStyle = rgb(lum.ecran); [[-300, -160, 24, 0], [224, -196, 30, 1.7], [262, -148, 16, 3.1], [-306, 136, 18, 4.2], [252, 128, 16, 5.3]].forEach(([x, y, q, f0]) => { const b = Math.max(0, Math.sin(t * 3.1 + f0)); g.globalAlpha = opa * bor(p.eclat, 0, 1) * (.25 + .75 * b) * (1 - C); etoile(x, y, q * (.55 + .5 * b)); }); g.globalAlpha = opa; }
    g.restore();
    // traits de tremblement
    if (p.tremble > .05 && C < .5) { g.strokeStyle = rgb(lum.ecran, .8); g.lineWidth = .026; g.lineCap = g.lineJoin = "round"; g.globalAlpha = opa * bor(p.tremble, 0, 1); const q = Math.floor(t * 14) % 2 ? 1 : -1;
      for (const [a0, a2] of [[2.8, 3.3], [-.16, .34]]) { g.beginPath(); for (let i = 0; i <= 20; i++) { const a = mel(a0, a2, i / 20), w = 1.16 + Math.sin(i * .92) * .026 * q; g[i ? "lineTo" : "moveTo"](Math.cos(a) * w, Math.sin(a) * w - .1); } g.stroke(); } }
    g.globalAlpha = 1; placerBulle();
  }

  /* ---------- la bulle ---------- */
  const support = opts.dedans ? document.body : hote;      // loge dans un creux, sa bulle s'affiche a cote du creux
  function placerBulle() {
    if (!bulle) return; if (opts.dedans) { const z = hote.getBoundingClientRect(); if (!z.width) return taire(); bulle.el.style.transform = "translate(" + (bulle.cote === "gauche" ? z.left - 2 : z.right + 2).toFixed(1) + "px," + (z.top + z.height / 2).toFixed(1) + "px)"; return; }
    const c = bulle.cote, e = T * .5 * mel(c === "haut" || c === "bas" ? 1.02 : 1.18, 1.52, mue()); if (c === "sous") bulle.el.style.setProperty("--r", (T * .74).toFixed(1) + "px");
    bulle.el.style.transform = "translate(" + (px + (c === "droite" ? e : c === "gauche" ? -e : 0)).toFixed(1) + "px," + (py + (c === "haut" ? -e : c === "bas" || c === "sous" ? e : 0)).toFixed(1) + "px)";
  }
  function taire() { if (!bulle) return; const b = bulle; bulle = null; b.el.classList.add("sort"); setTimeout(() => b.el.remove(), 320); b.fin(); }
  const espaces = (x) => x.replace(/ ([!?;:»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");          // « ! » et « ? » ne passent jamais seuls a la ligne
  const police = (o) => (o.police || bor(Tv * .125, window.innerWidth < 900 ? 15 : 21, 46)).toFixed(1) + "px";
  /* la phrase tient-elle dans la place prevue ? */
  function tient(texte, o) {
    const el = document.createElement("div"), b = document.createElement("div"); el.className = "geo-bulle " + (o.cote || "droite"); el.style.visibility = "hidden"; b.style.fontSize = police(o); if (o.max) b.style.maxWidth = Math.round(o.max) + "px"; el.append(b);
    espaces(texte).split(" ").forEach((m) => { const s = document.createElement("span"); s.textContent = m; b.append(s, " "); }); support.append(el);
    const ok = !(o.max && [...b.children].some((s) => s.offsetLeft + s.offsetWidth > b.clientWidth)) && !(o.haut && b.offsetHeight > o.haut); el.remove(); return ok;
  }
  /* trop longue pour la place : on garde le plus de mots possible et on finit par « … » (au moins 40 % de la phrase, sinon null) */
  function couper(texte, o) {
    const l = texte.split(" "); for (let n = l.length - 1; n >= Math.max(3, l.length * .4); n--) { if (/^[!?;:»]+$/.test(l[n - 1]) || l[n - 1] === "«" || /[.!?…]$/.test(l[n - 2])) continue; const t = l.slice(0, n).join(" ").replace(/[\s.,;:!?…]+$/, "") + "…"; if (tient(t, o)) return t; }
    return null;
  }
  function dire(texte, o) {
    o = o || {}; taire(); if ((o.max || o.haut) && !tient(texte, o)) texte = couper(texte, o) || texte; texte = espaces(texte);
    return new Promise((fin) => {
      const el = document.createElement("div"), b = document.createElement("div"); el.className = "geo-bulle " + (o.cote || "droite"); b.setAttribute("role", "status"); b.style.fontSize = police(o); el.append(b); if (o.max) b.style.maxWidth = Math.round(o.max) + "px";
      const mots = texte.split(" "); mots.forEach((m, i) => { const s = document.createElement("span"); s.textContent = m; s.style.animationDelay = 160 + i * 95 + "ms"; b.append(s, i < mots.length - 1 ? " " : ""); });
      support.append(el);
      if ((o.max && [...b.children].some((s) => s.offsetLeft + s.offsetWidth > b.clientWidth)) || (o.haut && b.offsetHeight > o.haut)) { el.remove(); fin(false); return; }   // pas la place : il se tait plutot que de cacher le jeu
      const moi = bulle = { el, cote: o.cote || "droite", fin }; bouche = o.bouche || null; placerBulle();
      mots.forEach((m, i) => setTimeout(() => { if (bulle === moi) parle = 1; }, 160 + i * 95));
      setTimeout(() => { if (bulle === moi) taire(); }, o.duree || 1300 + mots.length * 95 + texte.length * 42);
    });
  }

  const elan = (f) => { feu = Math.max(feu, f); }, antenne = (f) => { v.aG += f; v.aD += f; };
  const api = {
    el: hC, maj,
    humeur(h) { if (h === nom || !HUMEURS[h]) return api; const fort = h === "surprise" || h === "fete" || h === "panique", k = mV ? .4 : 1; Object.assign(cible, REPOS, HUMEURS[nom = h]); if (fort) { v.y -= 1.6 * k; antenne(-7); elan(.8 * k); } else antenne(3); return api; },
    couleur(c) { if (c === cle || !PAL[c]) return api; ancienne = cle; cle = c; reflet = false; if (opa < .2) { remp = 1; for (const k in lum) lum[k] = PAL[c][k].slice(); } else { remp = 0; antenne(-8); elan(1); v.y -= .9; } return api; },
    aller(x, y, o) { o = o || {}; cx = x; cy = y; raideur = o.raideur || 60; amort = o.amorti || 13; if (o.arrivee !== undefined) arrivee = o.arrivee; if (o.elan) { vx += o.elan[0]; vy += o.elan[1]; elan(1); } if (o.direct) { px = x; py = y; vx = vy = 0; } return api; },
    regarder(x, y) { regardEcran = x == null ? null : [x, y]; if (!regardEcran) gcx = gcy = 0; return api; },
    toucher(x, y) {
      if (mV || m > 0) return api; const s = echelle(0) * T / 2, z = cv.getBoundingClientRect(), dx = x == null ? 0 : (x - z.left - z.width / 2) / s, dy = x == null ? -20 : (y - z.top - z.height / 2) / s - decal(0) / echelle(0), l = Math.hypot(dx, dy), k = l > 190 ? 190 / l : 1;
      doigt = { x: dx * k, y: dy * k, t: 0 }; v.z += 3.6; v.sy -= .5; v.sx += .35; antenne(8); visage = "touche"; ouvert = 1; mine = "touche"; clinT = cligne = -1; touche = { t: 0 }; return api;
    },
    cligner() { cligne = 0; return api; }, clin() { clinT = 0; return api; },
    forme(n) { if (n === "losange") boucler(); else if (n === "bras") v.aD += 12; else if (n === "brasG") v.aG += 12; else { antenne(n === "socle" ? 10 : -10); if (n === "etoile" || n === "pic") elan(1); } geste = Math.max(geste, 1.2); return api; },
    flaque(d) { if (d >= .8) veille = d; else { v.y += 2.4; antenne(11); elan(1.2); } geste = Math.max(geste, (d || .5) + 1); return api; }, onde(f) { antenne((f || 2) * 2); return api; },
    sauter(f) { v.y -= 2.6 * (f || 1); antenne(6 * (f || 1)); elan(.9 * (f || 1)); return api; },
    ecraser(f) { f = f || 1; v.y += 1.6 * f; v.sy -= 1.1 * f; v.sx += .9 * f; antenne(9 * f); return api; },
    taille(n) { Tv = n; return api; }, cacher() { opaV = 0; taire(); return api; }, montrer() { opaV = 1; return api; },
    minuteur(f, n, direct) {
      if (f == null) { mV = 0; if (direct) { m = 0; num = null; ouvert = 1; } if (temps) { temps = ""; api.humeur("neutre"); } return api; }
      frV = bor(f, 0, 1); if (!mV) { mV = 1; if (m <= 0) fr = frV; gcx = gcy = 0; coup = 2.4; } if (direct) { m = 1; fr = frV; ouvert = 0; }
      if (n !== num) { num = n; if (n > 0 && n <= 10) { bat = 1; antenne(3); } }
      const h = n > 10 ? "" : n > 5 ? "stress" : n > 0 ? "panique" : "fini"; if (h !== temps) { if (temps || h) api.humeur(h === "stress" || h === "panique" ? h : "neutre"); temps = h; }
      return api;
    },
    presse: () => !!temps, enChrono: () => mV === 1,
    dire, taire, tient, couper, enTrainDeParler: () => !!bulle, position: () => [px, py],
    detruire() { detruit = true; taire(); hC.remove(); if (sil) sil.remove(); }
  };
  if (!opts.manuel) { let av = performance.now(); const b = (n) => { if (detruit) return; if (opts.dedans && !hC.isConnected) { detruit = true; return; } if ((!window.GEO_FIGE || opts.toujours) && hC.getClientRects().length) maj((n - av) / 1000); av = n; requestAnimationFrame(b); }; requestAnimationFrame(b); }
  return api;
};
})();
/* Géo dans son creux : accueil, salle d'attente, tuiles de la tele. <div class="logis" data-geo="neutre"></div> suffit dans une page. */
window.GeoLogis = function (humeur, couleur, el) {
  const d = el || document.createElement("div"); d.className = "logis"; d.setAttribute("aria-hidden", "true");
  d.geo = Geo(d, { dedans: true, couleur: couleur || "bleu", vie: humeur === "neutre" }).humeur(humeur || "neutre");
  if (d.dataset.touche != null) {                     // salon et salle d'attente : on peut le toucher
    d.removeAttribute("aria-hidden"); d.setAttribute("role", "button"); d.setAttribute("aria-label", "Toucher Géo"); d.tabIndex = 0;
    d.addEventListener("pointerdown", (e) => { if (e.isPrimary && !e.button) d.geo.toucher(e.clientX, e.clientY); }); d.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); d.geo.toucher(); } });
  }
  return d;
};
document.querySelectorAll(".logis[data-geo]").forEach((e) => GeoLogis(e.dataset.geo, "bleu", e));
