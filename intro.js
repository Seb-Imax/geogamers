/* GeoGamers : intro animee (environ 40 s), jouee sur l'ecran du maitre avant la partie.
   - s'adapte aux joueurs connectes (photo, pseudo, couleur) et aux manches choisies
   - tout est cale sur une musique trap / phonk generee en direct (Web Audio, aucun fichier)
   - style de l'interface du jeu : graphite, verre depoli, blanc, couleurs des joueurs */
window.GEO_Intro = (function () {
  "use strict";
  const BPM = 90, B = 60 / BPM, FIN = 60;            // FIN en temps (beats)

  /* =====================================================================
     MUSIQUE : composee a l'avance, note par note, sur l'horloge audio.
     compose(ctx, sortie, t0) marche aussi hors ligne (OfflineAudioContext).
     ===================================================================== */
  function compose(ctx, dest, t0) {
    const S = B / 4;                                  // une double-croche
    const at = (beat) => t0 + beat * B;
    const bruit = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    { const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
    const maitre = ctx.createGain(), lim = ctx.createDynamicsCompressor(); maitre.gain.value = 0.42; lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.1; comp.connect(maitre).connect(lim).connect(dest);
    const musique = ctx.createBiquadFilter(); musique.type = "lowpass"; musique.frequency.value = 20000; musique.Q.value = 0.8; musique.connect(comp);
    const rev = ctx.createConvolver(); { const n = ctx.sampleRate * 2.2, ir = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); } rev.buffer = ir; }
    const revG = ctx.createGain(); revG.gain.value = 0.32; rev.connect(revG).connect(comp);
    const courbe = new Float32Array(1024); for (let i = 0; i < 1024; i++) courbe[i] = Math.tanh((i / 512 - 1) * 3.2);
    const env = (g, t, a, v, r) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + r); };
    const src = (t, d, sortie) => { const n = ctx.createBufferSource(); n.buffer = bruit; n.connect(sortie); n.start(t, Math.random()); n.stop(t + d); return n; };

    function kick(t, v) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      env(g, t, 0.002, 0.95 * (v || 1), 0.32); o.connect(g).connect(musique); o.start(t); o.stop(t + 0.4);
      const f = ctx.createBiquadFilter(), gc = ctx.createGain(); f.type = "highpass"; f.frequency.value = 3000; env(gc, t, 0.001, 0.25, 0.015); f.connect(gc).connect(musique); src(t, 0.03, f); }
    function snare(t, v) { v = v || 1;
      const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = "bandpass"; f.frequency.value = 2200; f.Q.value = 0.7; env(g, t, 0.001, 0.7 * v, 0.17); f.connect(g); g.connect(musique); g.connect(rev); src(t, 0.25, f);
      const o = ctx.createOscillator(), go = ctx.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(170, t + 0.08); env(go, t, 0.001, 0.4 * v, 0.09); o.connect(go).connect(musique); o.start(t); o.stop(t + 0.15);
      const cl = ctx.createBiquadFilter(), gcl = ctx.createGain(); cl.type = "highpass"; cl.frequency.value = 1200; env(gcl, t + 0.008, 0.001, 0.35 * v, 0.06); cl.connect(gcl).connect(musique); src(t + 0.008, 0.1, cl); }
    function hat(t, v, ouvert) { const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = "highpass"; f.frequency.value = 8200; env(g, t, 0.001, 0.22 * (v || 1), ouvert ? 0.22 : 0.035); f.connect(g).connect(musique); src(t, ouvert ? 0.3 : 0.06, f); }
    function bass(t, f1, dur, f2) {                  // 808 saturee qui glisse vers la note suivante
      const o = ctx.createOscillator(), pre = ctx.createGain(), ws = ctx.createWaveShaper(), g = ctx.createGain(); ws.curve = courbe; o.type = "sine"; o.frequency.setValueAtTime(f1, t);
      if (f2) { o.frequency.setValueAtTime(f1, t + dur * 0.62); o.frequency.exponentialRampToValueAtTime(f2, t + dur * 0.92); }
      pre.gain.value = 1.6; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.01); g.gain.setValueAtTime(0.45, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(pre).connect(ws).connect(g).connect(musique); o.start(t); o.stop(t + dur + 0.05); }
    function cloche(t, f, v) {                       // lead facon phonk (cloche metallique)
      const bp = ctx.createBiquadFilter(), g = ctx.createGain(); bp.type = "bandpass"; bp.frequency.value = f * 2.1; bp.Q.value = 1.4;
      [1, 1.4836].forEach((m) => { const o = ctx.createOscillator(); o.type = "square"; o.frequency.value = f * m; o.connect(bp); o.start(t); o.stop(t + 0.4); });
      env(g, t, 0.002, 0.2 * (v || 1), 0.26); bp.connect(g); g.connect(musique); g.connect(rev); }
    function nappe(t, notes, dur, v, coupure) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = "lowpass"; f.frequency.setValueAtTime(coupure || 1400, t); f.Q.value = 2;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07 * (v || 1), t + 0.25); g.gain.setValueAtTime(0.07 * (v || 1), t + dur - 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      notes.forEach((n) => [-6, 6].forEach((dt) => { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = n; o.detune.value = dt; o.connect(f); o.start(t); o.stop(t + dur + 0.05); }));
      f.connect(g); g.connect(musique); g.connect(rev); }
    function impact(t, v) { v = v || 1; const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(30, t + 1.1);
      env(g, t, 0.003, 0.9 * v, 1.3); o.connect(g).connect(comp); o.start(t); o.stop(t + 1.5);
      const f = ctx.createBiquadFilter(), gn = ctx.createGain(); f.type = "highpass"; f.frequency.value = 4000; env(gn, t, 0.002, 0.28 * v, 1.6); f.connect(gn); gn.connect(comp); gn.connect(rev); src(t, 1.8, f); }
    function souffle(t, dur, v) { const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = "bandpass"; f.Q.value = 2.5;
      f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(7000, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25 * (v || 1), t + dur * 0.92); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.04);
      f.connect(g).connect(comp); const n = ctx.createBufferSource(); n.buffer = bruit; n.loop = true; n.connect(f); n.start(t); n.stop(t + dur + 0.1); }
    const swoosh = (t) => souffle(t - 0.18, 0.2, 0.7);
    function bip(t, f, v) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "square"; o.frequency.value = f; env(g, t, 0.002, 0.09 * (v || 1), 0.12); o.connect(g).connect(comp); o.start(t); o.stop(t + 0.2); }
    function tic(t) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "square"; o.frequency.value = 2400; env(g, t, 0.001, 0.07, 0.02); o.connect(g).connect(comp); o.start(t); o.stop(t + 0.05); }

    // harmonie en fa mineur : Fm - Db - Eb - Cm
    const RAC = [87.31, 69.3, 77.78, 65.41], ACC = [[174.6, 207.7, 261.6], [138.6, 174.6, 207.7], [155.6, 196, 233.1], [130.8, 155.6, 196]];
    const F5 = 698.5, Ab5 = 830.6, Bb5 = 932.3, C6 = 1046.5, Db6 = 1108.7, Eb6 = 1244.5, G5 = 784;
    const RIFF = [[0, F5], [3, Ab5], [6, C6], [8, Db6], [10, C6], [11, Ab5], [14, G5]];
    const RIFF2 = [[0, F5], [3, Ab5], [6, C6], [8, Eb6], [10, Db6], [11, C6], [13, Bb5], [14, Ab5]];
    const KICK = [0, 7, 10], KICK2 = [0, 3, 7, 10, 14];
    function mesure(m, o) {
      const t = at(m * 4), hm = Math.floor(m) % 4, k = o.kick2 ? KICK2 : KICK;
      if (o.nappe) nappe(t, ACC[hm], 4 * B, o.nappe, o.coupure);
      if (o.bass) k.forEach((s, i) => { const fin = (k[i + 1] != null ? k[i + 1] : 16) - s; bass(t + s * S, RAC[hm], fin * S, i === k.length - 1 ? RAC[(hm + 1) % 4] : null); });
      if (o.kick) k.forEach((s) => kick(t + s * S));
      if (o.snare) [4, 12].forEach((s) => snare(t + s * S));
      if (o.hats) for (let s = 0; s < 16; s++) {
        const roll = o.roll && s >= 12;
        if (o.doubles || roll) { hat(t + s * S, s % 2 ? 0.5 : 0.9); hat(t + s * S + S / 2, 0.45); if (roll && s >= 14) { hat(t + s * S + S / 4, 0.4); hat(t + s * S + 3 * S / 4, 0.4); } }
        else if (s % 2 === 0 || o.hats > 1) hat(t + s * S, s % 4 === 0 ? 1 : 0.6, s === 14 && Math.floor(m) % 2);
      }
      if (o.riff) (Math.floor(m) % 2 ? RIFF2 : RIFF).forEach(([s, f]) => cloche(t + s * S, f, o.riff));
    }

    // ---- la partition ----
    mesure(0, { nappe: 1, coupure: 700, riff: 0.6 });                          // intro filtree
    mesure(1, { nappe: 1, coupure: 1400, riff: 0.8, hats: 1 });
    for (let s = 0; s < 16; s++) snare(at(6) + s * S / 2, 0.25 + s * 0.04);     // roulement de caisse
    souffle(at(4), 4 * B, 1);
    cloche(at(2), C6, 1); souffle(at(2) - 0.25, 0.28, 0.8);                    // les lettres eclatent
    impact(at(8), 1.2);                                                         // DROP
    mesure(2, { kick: 1, snare: 1, hats: 2, bass: 1, riff: 1, nappe: 0.6 });
    mesure(3, { kick: 1, snare: 1, hats: 2, bass: 1, riff: 1, nappe: 0.6, roll: 1 });
    mesure(4, { kick: 1, snare: 1, doubles: 1, hats: 1, bass: 1, kick2: 1, nappe: 0.5 });   // maps en double vitesse
    for (let i = 0; i < 6; i++) { swoosh(at(16 + i * 0.5)); tic(at(16 + i * 0.5)); }
    impact(at(19), 0.8);
    mesure(5, { kick: 1, snare: 1, hats: 2, bass: 1, riff: 0.8, nappe: 0.6 });  // joueurs
    mesure(6, { kick: 1, snare: 1, hats: 2, bass: 1, riff: 0.8, nappe: 0.6, roll: 1 });
    for (let m = 7; m < 12; m++) mesure(m, { kick: 1, snare: 1, hats: 2, bass: 1, riff: m % 2 ? 0.9 : 0.7, nappe: 0.5, roll: m === 11, kick2: m === 10 });  // regles
    [28, 32, 38, 44].forEach((b) => impact(at(b), 0.6));
    mesure(12, { kick: 1, snare: 1, hats: 1, bass: 1, nappe: 0.6 });            // le temps est compte
    musique.frequency.setValueAtTime(20000, at(49)); musique.frequency.exponentialRampToValueAtTime(500, at(51));
    for (let s = 0; s < 12; s++) tic(at(51.25) + s * S * (s > 7 ? 0.5 : 1));
    souffle(at(51), 3 * B, 1);
    mesure(13, { snare: 1, hats: 1, doubles: 1, bass: 1 });
    musique.frequency.setValueAtTime(500, at(53.6)); musique.frequency.exponentialRampToValueAtTime(20000, at(54));
    impact(at(54), 1);
    mesure(13.5, { kick: 1, snare: 1, hats: 2, bass: 1, riff: 1, nappe: 0.6 }); // final
    [56, 57, 58].forEach((b, i) => { impact(at(b), 0.55 + i * 0.15); bip(at(b), 660 + i * 110, 1); });
    souffle(at(56), 3 * B, 1.1);
    impact(at(59), 1.5); bip(at(59), 1320, 1.2); nappe(at(59), ACC[0].concat([349.2]), 2.6 * B, 1.6, 2600); cloche(at(59), F5, 1.2); cloche(at(59) + S * 3, C6, 1);
  }

  /* =====================================================================
     IMAGE
     ===================================================================== */
  const h = (tag, at, ...enf) => { const e = document.createElement(tag); for (const k in at || {}) if (at[k] != null) e.setAttribute(k, at[k]); enf.flat().forEach((c) => c != null && e.append(c)); return e; };
  const RESSORT = "cubic-bezier(.34,1.56,.64,1)", SORTIE = "cubic-bezier(.2,.9,.25,1)", ENTREE = "cubic-bezier(.6,0,.8,.3)";
  const anim = (el, im, ms, ease, delai) => el.animate(im, { duration: ms, easing: ease || SORTIE, fill: "both", delay: delai || 0 });
  const entre = (el, ms) => anim(el, [{ opacity: 0, transform: "scale(1.6)", filter: "blur(14px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], ms || 420, RESSORT);
  const sort = (el, ms) => { const a = anim(el, [{ opacity: 1, transform: "none", filter: "blur(0px)" }, { opacity: 0, transform: "scale(.8)", filter: "blur(10px)" }], ms || 260, ENTREE); a.onfinish = () => el.remove(); };

  async function jouer(opts) {
    opts = opts || {};
    const joueurs = (opts.joueurs || []).slice(0, 8), images = (opts.images || []).slice(0, 6), COUL = (window.GEO && GEO.COULEURS) || ["#fff"];
    const coul = (j, i) => COUL[((j && j.couleur != null) ? j.couleur : i) % COUL.length];
    const nbManches = opts.manches || 0;

    /* ----- la scene, toujours remplie ----- */
    const scene = h("div", { class: "iv" });
    const grille = h("canvas", { class: "iv-grille" });
    const bandeau = (t) => h("span", {}, Array(8).fill(t).join(" · ") + " · ");
    const defile1 = h("div", { class: "iv-defile haut" }, bandeau("GEOGAMERS"));
    const defile2 = h("div", { class: "iv-defile bas" }, bandeau("OÙ ÊTES-VOUS ?"));
    const tc = h("b", {}, "00:00:00"), coord = h("b", {}, "X 0.000 · Y 0.000"), eq = h("i", { class: "iv-eq" }, h("u"), h("u"), h("u"), h("u"), h("u"));
    const section = h("b", {}, "INTRO");
    scene.append(grille, defile1, defile2,
      h("div", { class: "iv-coin hg" }, h("span", {}, "GEOGAMERS"), h("span", {}, "// ", section)),
      h("div", { class: "iv-coin hd" }, h("span", {}, "TC"), tc),
      h("div", { class: "iv-coin bg" }, h("span", {}, "POS"), coord),
      h("div", { class: "iv-coin bd" }, eq, h("span", {}, BPM + " BPM")),
      h("i", { class: "iv-viseur hg" }), h("i", { class: "iv-viseur hd" }), h("i", { class: "iv-viseur bg" }), h("i", { class: "iv-viseur bd" }));
    const plateau = h("div", { class: "iv-plateau" }), balai = h("div", { class: "iv-balai" }), passer = h("button", { class: "btn petit iv-passer" }, "Passer");
    scene.append(plateau, balai, passer);
    document.body.append(scene);
    anim(scene, [{ opacity: 0 }, { opacity: 1 }], 400);

    /* ----- grille de points : fond vivant qui pulse sur le kick ----- */
    const g = grille.getContext("2d"); let pulse = 0, pulseCible = 0, vague = 0;
    function tailler() { const r = Math.min(2, devicePixelRatio || 1); grille.width = innerWidth * r; grille.height = innerHeight * r; g.setTransform(r, 0, 0, r, 0, 0); }
    tailler(); addEventListener("resize", tailler);
    function dessinerGrille(t) {
      const W = innerWidth, H = innerHeight, pas = Math.max(28, Math.min(W, H) / 16); g.clearRect(0, 0, W, H);
      pulse += (pulseCible - pulse) * 0.3; pulseCible *= 0.86;
      const R = Math.hypot(W / 2, H / 2);
      for (let y = pas / 2; y < H; y += pas) for (let x = pas / 2; x < W; x += pas) {
        const d = Math.hypot(x - W / 2, y - H / 2) / R, onde = Math.sin(d * 12 - t * 3.2 - vague) * 0.5 + 0.5;
        const a = (0.07 + onde * 0.14 + pulse * (1 - d) * 0.45) * (1 - d * 0.5);
        g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; g.beginPath(); g.arc(x, y, 1 + onde * 1.3 + pulse * 1.6 * (1 - d), 0, 6.283); g.fill();
      }
    }

    /* ----- les images sont chargees avant de demarrer (sinon elles arrivent en retard) ----- */
    await Promise.race([Promise.all(images.map((u) => new Promise((r) => { const im = new Image(); im.onload = im.onerror = r; im.src = u; }))), new Promise((r) => setTimeout(r, 2500))]);

    /* ----- son ----- */
    const C = window.AudioContext || window.webkitAudioContext; let ctx = null, sortie = null, t0 = 0;
    try { if (C && !opts.muet) { ctx = new C(); if (ctx.state === "suspended") await ctx.resume(); } } catch { ctx = null; }
    const vol = (() => { try { const v = localStorage.getItem("geo_volume"); return v == null ? 0.8 : +v / 100; } catch { return 0.8; } })();
    if (ctx) { sortie = ctx.createGain(); sortie.gain.value = vol; sortie.connect(ctx.destination); t0 = ctx.currentTime + 0.15; compose(ctx, sortie, t0); }
    const p0 = performance.now() + 150;
    const horloge = () => (ctx ? ctx.currentTime - t0 : (performance.now() - p0) / 1000) / B;
    if (opts.surDebut) opts.surDebut(p0);

    /* ----- fin / passer ----- */
    let fini = false, raf = 0;
    const terminer = () => {
      if (fini) return; fini = true; cancelAnimationFrame(raf); removeEventListener("resize", tailler); document.removeEventListener("keydown", touche);
      if (ctx) { try { sortie.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2); setTimeout(() => ctx.close(), 900); } catch {} }
      anim(scene, [{ opacity: 1 }, { opacity: 0 }], 600).onfinish = () => scene.remove();
      opts.fin && opts.fin();
    };
    const touche = (e) => { if (e.key === "Escape") terminer(); };
    passer.onclick = terminer; document.addEventListener("keydown", touche);

    /* ----- outils de mise en scene ----- */
    const vider = () => [...plateau.children].forEach((e) => sort(e, 150));
    const poser = (el) => (plateau.append(el), el);
    const secouer = (f) => { f = f || 1; anim(plateau, [{ transform: `translate(${-10 * f}px,${6 * f}px)` }, { transform: `translate(${8 * f}px,${-5 * f}px)` }, { transform: "translate(-3px,2px)" }, { transform: "none" }], 320, "linear"); };
    const flash = (o) => { const f = h("i", { class: "iv-flash" }); scene.append(f); f.animate([{ opacity: o || 0.8 }, { opacity: 0 }], { duration: 700, easing: "ease-out", fill: "forwards" }).onfinish = () => f.remove(); };
    const balayer = (c) => { balai.style.setProperty("--c", c || "rgba(255,255,255,.2)"); anim(balai, [{ transform: "translateX(-130%) skewX(-18deg)" }, { transform: "translateX(240%) skewX(-18deg)" }], 520, "cubic-bezier(.7,0,.3,1)"); };
    const pastille = (txt) => h("div", { class: "iv-pastille" }, txt);
    const mot = (txt, cls) => h("div", { class: "iv-mot " + (cls || "") }, txt);
    const typer = (el, txt, ms) => new Promise((r) => { let i = 0; el.textContent = ""; const pas = ms / Math.max(1, txt.length); const f = () => { if (fini) return r(); el.textContent = txt.slice(0, ++i); if (i < txt.length) setTimeout(f, pas); else r(); }; f(); });
    const compteur = (el, de, a2, ms, pre) => { const d0 = performance.now(); const f = (n) => { if (fini) return; const k = Math.min(1, (n - d0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = (pre || "") + Math.round(de + (a2 - de) * e); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
    const chap = (t) => (section.textContent = t);
    const ms = (beats) => beats * B * 1000;

    /* =====================================================================
       LE SCENARIO, cale sur les temps de la musique
       ===================================================================== */
    const T = []; const a = (beat, fn) => T.push([beat, fn]);
    const lettres = "GEOGAMERS".split(""); let logo, pin;

    // 0 : un pin tombe et rebondit au centre
    a(0, () => { chap("INTRO"); pin = poser(h("div", { class: "iv-pin" }, h("span", {}, h("i"))));
      anim(pin, [{ transform: "translateY(-70vh) scale(.6)", opacity: 0 }, { transform: "translateY(0) scale(1)", opacity: 1, offset: .7 }, { transform: "translateY(-6vh)", offset: .85 }, { transform: "none", opacity: 1 }], ms(1.5), "cubic-bezier(.5,0,.75,0)"); });
    a(1.1, () => { for (let k = 0; k < 3; k++) { const o = poser(h("i", { class: "iv-onde" })); anim(o, [{ transform: "scale(.2)", opacity: .9 }, { transform: "scale(7)", opacity: 0 }], 1300, SORTIE, k * 170).onfinish = () => o.remove(); } pulseCible = 1.2; });
    // 2 : le pin eclate en lettres de verre, qui se rassemblent jusqu'au drop
    a(2, () => { sort(pin, 120); pulseCible = 1.5; logo = poser(h("div", { class: "iv-logo" }));
      lettres.forEach((l, i) => { const s = h("span", {}, l); logo.append(s);
        const dx = (Math.random() * 2 - 1) * 70, dy = (Math.random() * 2 - 1) * 60, r = (Math.random() * 2 - 1) * 260;
        anim(s, [{ transform: "scale(.1)", opacity: 0 }, { transform: `translate(${dx}vw,${dy}vh) rotate(${r}deg) scale(1.3)`, opacity: 1, offset: .22 },
          { transform: `translate(${dx * .45}vw,${dy * .45}vh) rotate(${r * .4}deg) scale(1)`, opacity: 1, offset: .6 }, { transform: "none", opacity: 1 }], ms(6), "cubic-bezier(.3,.7,.2,1)", i * 25); }); });
    // 8 : DROP
    a(8, () => { chap("GEOGAMERS"); logo.classList.add("pose"); flash(.9); secouer(1.8); balayer(); pulseCible = 2.2; vague += 2;
      anim(logo, [{ transform: "scale(1.3)" }, { transform: "none" }], 500, RESSORT);
      const tag = poser(h("div", { class: "iv-tag" })); setTimeout(() => typer(tag, "LE JEU OÙ CHAQUE MÈTRE COMPTE", 800), 250); });
    a(11.6, () => vider());
    // 12 : les mots claquent sur chaque temps
    const MOTS = [joueurs.length ? `${joueurs.length} JOUEUR${joueurs.length > 1 ? "S" : ""}` : "DES JOUEURS", nbManches ? `${nbManches} MANCHE${nbManches > 1 ? "S" : ""}` : "DES MANCHES", "1 SEUL", "GAGNANT."];
    MOTS.forEach((m, i) => a(12 + i, () => { chap("LE DÉFI"); vider(); const e = poser(mot(m, i % 2 ? "contour" : "")); entre(e, 300); secouer(i === 3 ? 1.5 : .6); pulseCible = 1.4; if (i === 3) flash(.5); }));
    // 16 : les maps defilent (2 s, tres flou, tres vite)
    a(16, () => { chap("OÙ ÊTES-VOUS ?"); vider(); const q = poser(mot("OÙ ÊTES-VOUS ?", "contour geant devant")); entre(q, 300); setTimeout(() => sort(q), ms(3) - 100); });
    images.forEach((srcImg, i) => a(16 + i * 0.5, () => {
      const im = h("div", { class: "iv-map", style: `background-image:url("${srcImg}")` }); plateau.prepend(im);
      anim(im, [{ transform: `scale(1.4) rotate(${i % 2 ? -4 : 4}deg)`, opacity: 0 }, { transform: "scale(1.1)", opacity: 1, offset: .2 }, { transform: "scale(1)", opacity: 1 }], ms(.5) + 120, "linear");
      setTimeout(() => im.remove(), ms(.5) + 160);
      const v = poser(h("div", { class: "iv-cible" }, h("i"), h("b", {}, `${(Math.random() * 90).toFixed(3)}° N  ${(Math.random() * 180).toFixed(3)}° E`)));
      v.style.left = 18 + Math.random() * 64 + "%"; v.style.top = 22 + Math.random() * 56 + "%"; entre(v, 160); setTimeout(() => v.remove(), ms(.5));
      pulseCible = 1; flash(.12);
    }));
    // 19 : les joueurs entrent en scene
    a(19, () => { chap("CE SOIR"); vider(); balayer(); flash(.4);
      poser(h("div", { class: "iv-label" }, "CE SOIR")); const r = poser(h("div", { class: "iv-joueurs", id: "iv-joueurs" })); r.style.setProperty("--n", Math.max(1, joueurs.length)); });
    const pasJ = joueurs.length ? Math.min(1.5, 6 / joueurs.length) : 0;
    joueurs.forEach((j, i) => a(20 + i * pasJ, () => {
      const r = plateau.querySelector("#iv-joueurs"); if (!r) return;
      const c = h("div", { class: "iv-joueur", style: `--c:${coul(j, i)}` }, h("span", { class: "iv-num" }, "J" + (i + 1)), window.GEO ? GEO.avatar(j, "iv-av") : h("span"), h("b", {}, j.nom || "?"));
      r.append(c); anim(c, [{ transform: "translateY(-45vh) scale(1.4) rotate(-6deg)", opacity: 0 }, { transform: "translateY(0) scale(1.05) rotate(1deg)", opacity: 1, offset: .7 }, { transform: "none", opacity: 1 }], 380, "cubic-bezier(.5,0,.3,1)");
      const f = h("div", { class: "iv-fantome", style: `color:${coul(j, i)}` }, (j.nom || "?").toUpperCase()); plateau.prepend(f);
      anim(f, [{ opacity: 0, transform: "scale(1.3)" }, { opacity: .22, transform: "scale(1)", offset: .15 }, { opacity: 0, transform: "scale(.96)" }], ms(pasJ) + 300, "linear").onfinish = () => f.remove();
      secouer(1); pulseCible = 1.7; scene.style.setProperty("--accent", coul(j, i));
    }));
    if (!joueurs.length) a(20, () => { const r = plateau.querySelector("#iv-joueurs"); if (r) r.append(h("div", { class: "iv-mot petit" }, "Connectez-vous !")); });
    a(26, () => { vider(); scene.style.removeProperty("--accent"); const e = poser(mot("UN SEUL")); entre(e, 300); secouer(.8); });
    a(27, () => { vider(); const e = poser(h("div", { class: "iv-mot" }, "SERA SACRÉ ", h("span", { class: "iv-couronne" }, "👑"))); entre(e, 300); flash(.4); secouer(1.2); });

    // 28 : regle 1, les 3 essais
    a(28, () => { chap("RÈGLE 1"); vider(); balayer();
      const bloc = poser(h("div", { class: "iv-bloc" }, pastille("RÈGLE 1"), h("div", { class: "iv-mot" }, "3 ESSAIS"), h("div", { class: "iv-sous" }, "pour trouver le jeu"), h("div", { class: "iv-points3" }, h("i"), h("i"), h("i"))));
      entre(bloc, 400); });
    [29, 29.5, 30].forEach((b, k) => a(b, () => { const p = plateau.querySelectorAll(".iv-points3 i")[k]; if (p) { p.classList.add("on"); anim(p, [{ transform: "scale(2.2)" }, { transform: "none" }], 300, RESSORT); } pulseCible = 1; }));
    a(31, () => { const e = plateau.querySelector(".iv-bloc"); if (!e) return; const p = h("div", { class: "iv-mot rouge" }, "PAS UN DE PLUS."); e.append(p); entre(p, 300); secouer(1.2); flash(.3); });

    // 32 : regle 2, les raccourcis
    a(32, () => { chap("RÈGLE 2"); vider(); balayer();
      const bloc = poser(h("div", { class: "iv-bloc" }, pastille("RÈGLE 2"), h("div", { class: "iv-titre" }, "Les différents raccourcis de nom sont acceptés"),
        h("div", { class: "iv-saisie", id: "iv-s1" }, h("span", {}, ""), h("i", { class: "iv-curseur" })), h("div", { class: "iv-saisie", id: "iv-s2" }, h("span", {}, ""), h("i", { class: "iv-curseur" }))));
      [...bloc.children].forEach((e, i) => anim(e, [{ opacity: 0, transform: "translateY(30px)" }, { opacity: 1, transform: "none" }], 360, RESSORT, i * 80)); });
    const raccourci = (id, long, court, b) => {
      a(b, () => { const s = plateau.querySelector(id + " span"); if (s) typer(s, long, ms(.85)); });
      a(b + 1.25, () => { const box = plateau.querySelector(id); if (!box) return; const s = box.querySelector("span");
        anim(s, [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0, filter: "blur(8px)" }], 160, ENTREE).onfinish = () => {
          s.textContent = ""; s.append(h("s", {}, long), h("em", {}, " ➜ "), h("b", {}, court), " ✅"); anim(s, [{ opacity: 0, transform: "scale(1.25)", filter: "blur(0px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], 300, RESSORT); };
        box.classList.add("ok"); pulseCible = 1.2; secouer(.5); });
    };
    raccourci("#iv-s1", "Black Ops 2", "BO2", 33);
    raccourci("#iv-s2", "Assassin's Creed Origins", "AC Origins", 35.25);

    // 38 : regle 3, les points
    a(38, () => { chap("RÈGLE 3"); vider(); balayer(); poser(h("div", { class: "iv-bloc large" }, pastille("RÈGLE 3 · LES POINTS"), h("div", { class: "iv-cartes", id: "iv-cartes" }))); });
    [["🎮", "Jeu trouvé", "", 100], ["📍", "Point placé sur la map", "jusqu'à ", 100], ["🗺️", "Nom de map deviné", "bonus jusqu'à ", 50]].forEach(([ico, txt, pre, n], i) => a(38.75 + i * 1.5, () => {
      const box = plateau.querySelector("#iv-cartes"); if (!box) return; const nb = h("b", {}, "+0");
      const c = h("div", { class: "iv-carte" }, h("span", { class: "iv-ico" }, ico), h("span", { class: "iv-ctxt" }, txt), h("span", { class: "iv-cpts" }, pre ? h("small", {}, pre) : null, nb, h("small", {}, " pts")));
      box.append(c); anim(c, [{ opacity: 0, transform: "translateX(45vw) rotate(5deg)" }, { opacity: 1, transform: "translateX(-1vw)", offset: .75 }, { opacity: 1, transform: "none" }], 420, "cubic-bezier(.2,.8,.3,1)");
      compteur(nb, 0, n, 600, "+"); secouer(.5); pulseCible = 1.3;
    }));

    // 44 : les niveaux
    a(44, () => { chap("NIVEAUX"); vider(); balayer("rgba(233,207,138,.28)");
      poser(h("div", { class: "iv-bloc" }, h("div", { class: "iv-titre" }, "Les manches de niveau 2 et 3 rapportent"), h("div", { class: "iv-niveaux", id: "iv-niv" }))); });
    [["2", "×2", "or", "le double"], ["3", "×3", "rouge", "le triple"]].forEach(([n, x, cls, m2], i) => a(45 + i * 1.5, () => {
      const box = plateau.querySelector("#iv-niv"); if (!box) return;
      const c = h("div", { class: "iv-niv " + cls }, h("span", {}, "NIVEAU " + n), h("b", {}, x), h("small", {}, m2 + " des points"));
      box.append(c); entre(c, 380); secouer(1.1 + i * .4); flash(.25 + i * .15); pulseCible = 1.8;
    }));

    // 48 : le temps est compte
    a(48, () => { chap("CHRONO"); vider(); const t = poser(h("div", { class: "iv-titre phrase" }));
      "La manche se termine quand toutes vos réponses sont validées…".split(" ").forEach((w, i) => { const s = h("span", {}, w + " "); t.append(s); anim(s, [{ opacity: 0, transform: "translateY(24px)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], 280, RESSORT, i * ms(.25)); }); });
    a(50.5, () => { vider(); const e = poser(mot("MAIS ATTENTION")); entre(e, 260); secouer(1); flash(.3); });
    a(51.25, () => { vider();
      const R = 46, circ = 2 * Math.PI * R, nb = h("b", {}, "10"), ch = poser(h("div", { class: "iv-chrono" }));
      ch.innerHTML = `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${R}" class="rail"/><circle cx="50" cy="50" r="${R}" class="arc" stroke-dasharray="${circ}" stroke-dashoffset="0"/></svg>`;
      ch.append(nb); poser(h("div", { class: "iv-sous bas" }, "LE TEMPS EST COMPTÉ !")); entre(ch, 300);
      const arc = ch.querySelector(".arc"), d0 = performance.now(), dur = ms(2.35);
      const f = (n) => { if (fini) return; const k = Math.min(1, (n - d0) / dur); arc.style.strokeDashoffset = circ * k; nb.textContent = Math.max(0, Math.ceil(10 * (1 - k))); ch.classList.toggle("urgent", k > .6); if (k < 1) requestAnimationFrame(f); else { flash(.5); secouer(1.4); } }; requestAnimationFrame(f); });

    // 54 : final
    a(54, () => { chap("GO"); vider(); balayer(); const e = poser(h("div", { class: "iv-mot" }, "QUE LE MEILLEUR", h("br"), "GAGNE.")); entre(e, 380); pulseCible = 2; });
    ["3", "2", "1"].forEach((k, i) => a(56 + i, () => { vider(); const e = poser(h("div", { class: "iv-compte" }, k));
      anim(e, [{ transform: "scale(2.6)", opacity: 0, filter: "blur(16px)" }, { transform: "scale(1)", opacity: 1, filter: "blur(0px)", offset: .35 }, { transform: "scale(.92)", opacity: 1 }], ms(1), "cubic-bezier(.2,.9,.25,1)"); secouer(.8 + i * .4); pulseCible = 1.5 + i * .3; }));
    a(59, () => { vider(); flash(1); secouer(2); balayer(); pulseCible = 3; vague += 3;
      const l = poser(h("div", { class: "iv-logo pose final" })); lettres.forEach((c) => l.append(h("span", {}, c))); entre(l, 500);
      const p = poser(h("div", { class: "iv-tag" }, "PRÊTS ?")); anim(p, [{ opacity: 0, transform: "translateY(20px)" }, { opacity: 1, transform: "none" }], 400, RESSORT, 350); });
    a(FIN + 1.5, terminer);

    /* ----- boucle ----- */
    T.sort((x, y) => x[0] - y[0]); let prochain = 0, posX = -1;
    function boucle() {
      if (fini) return;
      const bt = horloge(), sec = bt * B;
      while (prochain < T.length && T[prochain][0] <= bt) { try { T[prochain][1](); } catch (e) { console.error(e); } prochain++; }
      if (fini) return;
      dessinerGrille(Math.max(0, sec));
      if (bt >= 0) { const s = Math.floor(sec), fr = Math.floor((sec % 1) * 30); tc.textContent = `00:${String(s).padStart(2, "0")}:${String(fr).padStart(2, "0")}`; }
      if (Math.floor(bt * 2) !== posX) { posX = Math.floor(bt * 2); coord.textContent = `X ${Math.random().toFixed(3)} · Y ${Math.random().toFixed(3)}`; [...eq.children].forEach((u) => (u.style.height = 20 + Math.random() * 80 + "%")); }
      raf = requestAnimationFrame(boucle);
    }
    raf = requestAnimationFrame(boucle);
  }

  /* rendu hors ligne de la musique (pour un apercu video) */
  async function exporterMusique(sr) {
    sr = sr || 44100; const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ctx = new O(2, Math.ceil(sr * ((FIN + 2) * B + 0.5)), sr); compose(ctx, ctx.destination, 0.15);
    const buf = await ctx.startRendering(), n = buf.length, L = buf.getChannelData(0), R = buf.getChannelData(1);
    const out = new DataView(new ArrayBuffer(44 + n * 4)); const w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
    w(0, "RIFF"); out.setUint32(4, 36 + n * 4, true); w(8, "WAVEfmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true); out.setUint32(24, sr, true); out.setUint32(28, sr * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); w(36, "data"); out.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) { out.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); out.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
    return new Blob([out], { type: "audio/wav" });
  }
  return { jouer, exporterMusique, duree: (FIN + 1.5) * B };
})();
