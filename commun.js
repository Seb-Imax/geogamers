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
  const BAREME = { precision: 100, vitesse: 0, jeu: 100, niveau: 50 };   // jeu trouve 100, placement jusqu'a 100, nom de la carte : bonus 50 (25 avec les propositions)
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

    let minuteurs = [];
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
      const poser = (m, t) => {
        const lab = m.etiquette ? h("span", {}, m.joueur ? avatar(m.joueur, "pin-av") : null, m.etiquette) : null;
        const pin = h("div", { class: "pin " + (m.type || "point") + (rv ? " rv" : ""), style: "left:" + m.x * 100 + "%;top:" + m.y * 100 + "%;--c:" + (m.couleur || "#ff4fa3") + (rv ? ";--d:" + t + "ms" : "") }, h("i"), lab);
        pins.append(pin);
      };
      joueurs.forEach((m, i) => { const t = DEBUT + i * PAS; poser(m, t); if (rv && opts.son) plus(() => Son.jouer("pop"), t); });
      if (cible) { poser(cible, rv ? tCible : 0); if (rv && opts.son) plus(() => Son.jouer("cible"), tCible); }
      for (const l of liens || []) {
        const ln = document.createElementNS("http://www.w3.org/2000/svg", "line");
        ln.setAttribute("x1", l.a.x * 100); ln.setAttribute("y1", l.a.y * 100);
        ln.setAttribute("stroke", l.couleur || "#fff"); ln.setAttribute("stroke-width", "2");
        ln.setAttribute("stroke-dasharray", "6 5"); ln.setAttribute("vector-effect", "non-scaling-stroke");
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

  /* ---------- chrono : disque de verre, anneau qui se vide, secondes au centre (toujours visible) ---------- */
  function Cube(host) {   // le nom est garde pour ne rien changer ailleurs
    host.classList.add("chrono-hote");
    host.innerHTML = '<div class="chrono"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="piste" cx="50" cy="50" r="44"/><circle class="anneau" cx="50" cy="50" r="44" pathLength="100"/></svg><b></b></div>';
    const b = host.querySelector("b"), anneau = host.querySelector(".anneau");
    host.hidden = true;   // cache tant qu'aucune manche n'a commence
    let dernier = null;
    return {
      valeur(n, total) {
        const frac = total > 0 ? Math.max(0, Math.min(1, n / total)) : 1;
        anneau.style.strokeDashoffset = String(100 - frac * 100);
        if (n === dernier) return; dernier = n;
        b.textContent = n;
        const urgent = typeof n === "number" && n <= 10;
        host.classList.toggle("urgent", urgent);
        if (urgent && n > 0) { host.classList.remove("bat"); void host.offsetWidth; host.classList.add("bat"); }
      },
      cacher(v) { host.hidden = !!v; }
    };
  }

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
      monte: () => note(880, 0, 0.09, "sine", 0.1, 1320),
      fin: () => { note(392, 0, 0.5, "triangle", 0.14); note(523, 0.02, 0.5, "triangle", 0.14); note(659, 0.04, 0.6, "triangle", 0.12); }
    };
    return {
      jouer(n) { if (actif && sons[n]) try { sons[n](); } catch {} },
      actif: () => actif,
      basculer() { actif = !actif; try { localStorage.setItem("geo_son", actif ? "1" : "0"); } catch {} if (actif) ac(); return actif; }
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
        const premier = lignes.get(liste[0].id).el, H = (premier.offsetHeight || 20) + 4;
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
  function marquesResultat(res, joueurs, moi, avecNoms) {
    const m = [], liens = [];
    if (!res) return { m, liens };
    const cible = res.x != null ? { x: res.x, y: res.y } : null;
    if (cible) m.push({ x: cible.x, y: cible.y, couleur: "#3be37a", type: "cible", etiquette: "Bonne réponse" });
    const places = valeurs(res.details).filter((d) => d.place).sort((a, b) => (b.d ?? 9) - (a.d ?? 9));   // le plus proche arrive en dernier
    for (const d of places) {
      const j = (joueurs || {})[d.id] || {};
      m.push({ x: d.x, y: d.y, couleur: COULEURS[(j.couleur || 0) % COULEURS.length], etiquette: avecNoms || d.id === moi ? (j.nom || "?") : null, joueur: Object.assign({ id: d.id }, j), type: d.id === moi ? "moi" : "point" });
      if (cible) liens.push({ a: { x: d.x, y: d.y }, b: cible, couleur: COULEURS[(j.couleur || 0) % COULEURS.length] });
    }
    return { m, liens };
  }

  return { Son, avatar, photoDepuisFichier, boutonPhoto, vignette, trouverJeu, trouverNiveau, propositions, ptsNiveauPour, carteDe, niveauDe, demandeNiveau, $, h, lien, nouveauCode, aleaId, COULEURS, lireJSON, valeurs, charger, BAREME, points, Pano, Carte, Cube, Classement, marquesResultat };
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
