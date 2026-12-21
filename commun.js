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
  const COULEURS = ["#ff4fa3", "#4fd1ff", "#ffd24f", "#7dff6b", "#b48cff", "#ff8a4f", "#4fffd0", "#ff6b6b"];

  const lireJSON = async (u) => { const r = await fetch(u, { cache: "no-cache" }); if (!r.ok) throw new Error(u + " " + r.status); return r.json(); };
  const valeurs = (o) => Object.entries(o || {}).map(([id, v]) => Object.assign({ id }, v));

  function charger(url) {
    return new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error("image " + url)); i.src = url; });
  }

  /* un jeu peut avoir plusieurs "niveaux" (cartes) : ex. Call of Duty -> Nuketown, Cargo...
     chaque niveau a son nom, sa mini-carte et son echelle */
  const niveauDe = (jeu, manche) => ((jeu || {}).niveaux || []).find((n) => manche && n.id === manche.niveau) || null;
  /* carte et echelle effectives d'une manche (ne servent que si le jeu repondu est le bon) */
  const carteDe = (jeu, manche) => {
    jeu = jeu || {};
    if (!manche || manche.jeu !== jeu.id) return { carte: jeu.carte, echelle: jeu.echelle };
    const niv = niveauDe(jeu, manche);
    return { carte: manche.carte !== undefined ? manche.carte : ((niv && niv.carte) || jeu.carte), echelle: manche.echelle || (niv && niv.echelle) || jeu.echelle };
  };
  /* cette manche demande-t-elle aussi le nom de la carte ? (choix du maitre dans la salle d'attente) */
  const demandeNiveau = (cfg, manche) => !!manche && !!manche.niveau && !!((cfg || {}).niveaux || {})[manche.id];

  /* ---------- le joueur ECRIT le nom du jeu : reconnaissance tolerante ---------- */
  const net = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['\u2019`]/g, "").replace(/[^a-z0-9]+/g, "");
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

  /** trouverJeu(texte, jeux) -> { id } | { famille: true } (ex. "call of duty" seul : titre a preciser) | { id: null } */
  function trouverJeu(texte, jeux) {
    const t = net(texte); if (!t) return { id: null };
    for (const j of jeux) if ((j.famille || []).some((f) => net(f) === t)) return { famille: true, id: null };
    let best = null;
    for (const j of jeux) for (const a of [j.nom].concat(j.alias || [])) {
      const n = net(a); if (!n || chiffres(n) !== chiffres(t)) continue;
      const d = lev(t, n);
      if (d <= tolerance(n.length) && (!best || d < best.d)) best = { id: j.id, d };
    }
    return { id: best ? best.id : null };
  }

  /* ---------- score ---------- */
  const BAREME = { precision: 1000, vitesse: 0, jeu: 300, niveau: 300 };   // vitesse: 0 = pas de bonus de rapidite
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
  function Pano(canvas) {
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

    let yaw = 0, pitch = 0, fov = 0.9, pret = false;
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
      pret = true; yaw = 0; pitch = 0; fov = 0.9; dessiner();
    }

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
      dessiner();
    });
    const fin = (e) => { pts.delete(e.pointerId); };
    canvas.addEventListener("pointerup", fin); canvas.addEventListener("pointercancel", fin);
    canvas.addEventListener("wheel", (e) => { e.preventDefault(); fov = Math.max(0.3, Math.min(1.6, fov * (1 + e.deltaY * 0.001))); dessiner(); }, { passive: false });
    new ResizeObserver(dessiner).observe(canvas);

    return { charger: chargerImage, dessiner };
  }

  /* ---------- carte interactive ---------- */
  function Carte(host) {
    host.classList.add("carte");
    host.innerHTML = '<div class="vp"><div class="mono"><img draggable="false" alt=""><svg class="liens" viewBox="0 0 100 100" preserveAspectRatio="none"></svg><div class="pins"></div></div></div>' +
      '<div class="zoomb"><button type="button" data-z="+" aria-label="Zoom avant">+</button><button type="button" data-z="-" aria-label="Zoom arriere">−</button></div>';
    const vp = $(".vp", host), mono = $(".mono", host), img = $("img", host), svg = $(".liens", host), pins = $(".pins", host);
    let W = 0, H = 0, s = 1, tx = 0, ty = 0, onTap = null, ratio = 1;

    function appliquer() { mono.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + s + ")"; mono.style.setProperty("--inv", 1 / s); }
    function borner() {
      const vw = vp.clientWidth, vh = vp.clientHeight, sw = W * s, sh = H * s;
      tx = sw <= vw ? (vw - sw) / 2 : Math.min(0, Math.max(vw - sw, tx));
      ty = sh <= vh ? (vh - sh) / 2 : Math.min(0, Math.max(vh - sh, ty));
    }
    function ajuster() {
      const vw = vp.clientWidth, vh = vp.clientHeight;
      if (!img.naturalWidth || !vw || !vh) return;
      const b = Math.min(vw / img.naturalWidth, vh / img.naturalHeight);
      W = img.naturalWidth * b; H = img.naturalHeight * b; ratio = img.naturalHeight / img.naturalWidth;
      mono.style.width = W + "px"; mono.style.height = H + "px"; borner(); appliquer();
    }
    function zoomer(f, cx, cy) {
      const ns = Math.min(8, Math.max(1, s * f)), k = ns / s;
      tx = cx - (cx - tx) * k; ty = cy - (cy - ty) * k; s = ns; borner(); appliquer();
    }
    img.addEventListener("load", () => { s = 1; tx = ty = 0; ajuster(); });
    new ResizeObserver(ajuster).observe(vp);

    const P = new Map(); let dep = null, bouge = false, d0 = 0;
    vp.addEventListener("pointerdown", (e) => {
      vp.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY });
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
    vp.addEventListener("wheel", (e) => { e.preventDefault(); const r = vp.getBoundingClientRect(); zoomer(e.deltaY < 0 ? 1.25 : 0.8, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    host.querySelectorAll(".zoomb button").forEach((b) => b.addEventListener("click", () => zoomer(b.dataset.z === "+" ? 1.5 : 1 / 1.5, vp.clientWidth / 2, vp.clientHeight / 2)));

    function marques(liste, liens) {
      pins.textContent = "";
      for (const m of liste || []) {
        const pin = h("div", { class: "pin " + (m.type || "point"), style: "left:" + m.x * 100 + "%;top:" + m.y * 100 + "%;--c:" + (m.couleur || "#ff4fa3") },
          h("i"), m.etiquette ? h("span", {}, m.etiquette) : null);
        pins.append(pin);
      }
      svg.textContent = "";
      for (const l of liens || []) {
        const ln = document.createElementNS("http://www.w3.org/2000/svg", "line");
        ln.setAttribute("x1", l.a.x * 100); ln.setAttribute("y1", l.a.y * 100);
        ln.setAttribute("x2", l.b.x * 100); ln.setAttribute("y2", l.b.y * 100);
        ln.setAttribute("stroke", l.couleur || "#fff"); ln.setAttribute("stroke-width", "2");
        ln.setAttribute("stroke-dasharray", "6 5"); ln.setAttribute("vector-effect", "non-scaling-stroke");
        svg.append(ln);
      }
    }
    return {
      image(url) { return new Promise((ok) => { img.onload = () => { s = 1; tx = ty = 0; ajuster(); ok(); }; img.src = url || ""; if (!url) ok(); }); },
      surTouche(f) { onTap = f; },
      marques,
      ratio: () => ratio,
      ajuster
    };
  }

  /* ---------- vignette de resultat : jaquette du jeu + vue de la map ---------- */
  function vignette(hote, jeu, niv, manche) {
    if (manche && manche.image) niv = { nom: manche.titre || "", image: manche.image };
    if (!hote) return;
    hote.textContent = "";
    jeu = jeu || {}; niv = niv || null;
    const vue = niv && niv.image, jaq = jeu.image;
    if (!vue && !jaq) return;
    if (vue && jaq) {
      hote.append(h("div", { class: "duo-img" },
        h("img", { class: "fond-map", src: vue, alt: niv.nom || "" }),
        h("img", { class: "jaquette", src: jaq, alt: jeu.nom || "" })));
    } else {
      hote.append(h("img", { class: "img-jeu", src: vue || jaq, alt: jeu.nom || "" }));
    }
  }

  /* ---------- timer cube ---------- */
  function Cube(host) {
    host.classList.add("cube-hote");
    const c = h("div", { class: "cube" });
    const faces = ["rotateY(0deg)", "rotateY(90deg)", "rotateY(180deg)", "rotateY(-90deg)", "rotateX(90deg)", "rotateX(-90deg)"].map((t) => {
      const f = h("b", { style: "transform:" + t + " translateZ(var(--demi))" }); c.append(f); return f;
    });
    host.textContent = ""; host.append(c); host.hidden = true;   // cache tant qu'aucune manche n'a commence
    let dernier = null;
    return {
      valeur(n) { if (n === dernier) return; dernier = n; faces.forEach((f) => (f.textContent = n)); host.classList.toggle("urgent", typeof n === "number" && n <= 10); },
      cacher(v) { host.hidden = !!v; }
    };
  }

  /* ---------- classement ---------- */
  function Classement(host) {
    host.classList.add("classement");
    return {
      rendre(joueurs, moi) {
        const l = valeurs(joueurs).map((j) => ({ id: j.id, nom: j.nom || "?", total: j.total || 0, couleur: j.couleur }))
          .sort((a, b) => b.total - a.total || a.nom.localeCompare(b.nom));
        const max = Math.max(1, ...l.map((j) => j.total));
        host.textContent = "";
        l.forEach((j, i) => {
          const barre = h("i", { style: "width:" + Math.max(6, (j.total / max) * 100) + "%" });
          host.append(h("div", { class: "ligne" + (i === 0 && j.total > 0 ? " tete" : "") + (j.id === moi ? " moi" : ""), style: "--o:" + Math.max(0.45, 1 - i * 0.12) },
            h("span", { class: "nom" }, j.nom), h("span", { class: "bar" }, barre), h("span", { class: "pts" }, String(j.total))));
        });
      }
    };
  }

  /* ---------- vue resultat (carte avec reponses) ---------- */
  function marquesResultat(res, joueurs, moi, avecNoms) {
    const m = [], liens = [];
    if (!res) return { m, liens };
    const cible = res.x != null ? { x: res.x, y: res.y } : null;
    if (cible) m.push({ x: cible.x, y: cible.y, couleur: "#3be37a", type: "cible", etiquette: "Bonne réponse" });
    for (const d of valeurs(res.details)) {
      if (!d.place) continue;
      const j = (joueurs || {})[d.id] || {};
      m.push({ x: d.x, y: d.y, couleur: COULEURS[(j.couleur || 0) % COULEURS.length], etiquette: avecNoms || d.id === moi ? (j.nom || "?") : null, type: d.id === moi ? "moi" : "point" });
      if (cible) liens.push({ a: { x: d.x, y: d.y }, b: cible, couleur: COULEURS[(j.couleur || 0) % COULEURS.length] });
    }
    return { m, liens };
  }

  return { vignette, trouverJeu, trouverNiveau, propositions, ptsNiveauPour, carteDe, niveauDe, demandeNiveau, $, h, lien, nouveauCode, aleaId, COULEURS, lireJSON, valeurs, charger, BAREME, points, Pano, Carte, Cube, Classement, marquesResultat };
})();

/* ---------- effet « verre liquide » : le reflet suit le doigt ou la souris, petit rebond au toucher ---------- */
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
