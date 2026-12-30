/* Le fond anime des menus : des capsules de verre qui glissent lentement, eclairees par des lumieres qui passent derriere elles.
   Un seul canvas WebGL, pose dans « .fond » (derriere la page). Il ne dessine que ce qu'il faut : 30 images par seconde, rien du tout quand il est cache.
   GEO_Fond.force(0 a 1) : 0 l'eteint (vue 360 en plein ecran), 1 pleine lumiere. GEO_Fond.pause(element) le pose dans le menu pause, par-dessus l'image floue ; pause(null) le remet derriere la page.
   GEO_Fond.niveau(1, 2, 3) : bleu, dore, rouge, comme Géo. Pendant la pause il redevient bleu, comme tous les menus. */
window.GEO_Fond = (function () {
  const hote = document.querySelector(".fond"), rien = { force() {}, pause() {}, niveau() {} }; if (!hote) return rien;
  const cv = document.createElement("canvas"), gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" }); if (!gl) return rien;
  cv.className = "capsules"; cv.setAttribute("aria-hidden", "true"); hote.append(cv);
  const VS = `attribute vec2 a;attribute vec4 b;attribute vec4 c;uniform vec2 e;uniform vec3 l[5];uniform float R;varying vec2 p;varying vec4 q;varying vec4 r;varying float m;
    void main(){p=a;q=b;r=c;m=0.;for(int i=0;i<5;i++){vec2 v=l[i].xy-b.xy;v.y-=clamp(v.y,-b.w,b.w);float z=l[i].z/(1.+dot(v,v)/(R*R*.3));m+=z*z;}gl_Position=vec4(a.x/e.x*2.-1.,1.-a.y/e.y*2.,0.,1.);}`;
  /* q : centre, demi-largeur, demi-hauteur ; r : eclat, teinte, bouts fondus, graine */
  const FS = `precision highp float;varying vec2 p;varying vec4 q;varying vec4 r;varying float m;uniform vec3 l[5];uniform float R,F,x,K;uniform vec3 A[4],B[4];
    float h(vec2 v){return fract(sin(dot(v,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec2 o=p-q.xy;float t=q.w-q.z;vec2 k=vec2(o.x,o.y-clamp(o.y,-t,t));float g=length(k),d=g-q.z;vec2 n=k/max(g,.001);
      float f=0.;for(int i=0;i<5;i++){vec2 v=l[i].xy-p;float s=dot(v,v),z=l[i].z/(1.+s/(R*R));f+=z*z*(.5+.5*dot(n,v)/sqrt(s+R*R*.12));}
      float bord=exp(-d*d/(x*x)),dans=d<0.?exp(d/(q.z*.44)):0.,halo=d>0.?exp(-d/(q.z*.2)):0.;
      f=f*.75+f*m*1.1;
      float v=bord*(.23+.12*m+1.15*f)+dans*(.1+.12*m+.6*f)+halo*(.05*m+.34*f*f);
      v*=r.x*mix(1.,smoothstep(1.,.3,abs(o.y)/q.w),r.z);
      float j=smoothstep(0.,1.,K*2.-r.w/90.);      // d'une couleur a l'autre, chaque capsule change a son tour
      vec3 c=mix(mix(A[0],B[0],j),mix(A[1],B[1],j),smoothstep(0.,.8,r.y*.65+v*.7));c=mix(c,mix(A[2],B[2],j),smoothstep(.72,1.,r.y)*.6);
      c=c*v+mix(A[3],B[3],j)*v*v*.36;
      gl_FragColor=vec4(max(vec3(0.),c*F+(h(gl_FragCoord.xy+r.w)-.5)/255.*step(.002,v)),0.);
    }`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.remove(); return rien; }
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0);
  const NF = 10; [["a", 2, 0], ["b", 4, 2], ["c", 4, 6]].forEach(([n, k, o]) => { const i = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, NF * 4, o * 4); });
  const U = Object.fromEntries(["e", "l", "R", "F", "x", "K", "A", "B"].map((n) => [n, gl.getUniformLocation(pr, n)]));

  /* par niveau : la teinte sombre, la teinte vive, sa variante, l'eclat */
  const COULEURS = { 1: [.03, .20, .86, .07, .62, .98, .10, .80, .86, .55, .88, 1], 2: [.50, .20, .01, .92, .60, .12, .98, .76, .30, 1, .92, .66], 3: [.52, .02, .07, .94, .20, .19, .98, .38, .26, 1, .78, .70] };
  let voulu = 1, deC = 1, versC = 1, passe = 1;
  let W = 0, H = 0, hm = 0, u = 60, L = [], tab = null, niveau = 0, T = 7 + 300 * Math.random();      // T : l'heure du fond, en secondes
  const DEF = [1, .75, .55], hasard = Math.random, entre = (a, b) => a + (b - a) * hasard(), calme = matchMedia("(prefers-reduced-motion: reduce)");
  /* une capsule nait, glisse et s'eteint, puis renait ailleurs : le dessin n'est jamais deux fois le meme */
  function naitre(c, debut) {
    const long = hasard() < .16; c.r = u * (long ? entre(.18, .5) : entre(.4, .56)); c.hy = long ? entre(3, 6.5) * u : c.r + entre(.25, 2.3) * u; c.f = long ? 1 : 0;
    const col = Math.max(1, Math.round(W / (u * .5))); c.x = (Math.floor(hasard() * (col + 1)) + entre(-.12, .12)) * (W / col); c.y = entre(-.08, 1.08) * H;      // alignees sur des colonnes, comme des rails
    c.v = (hasard() < .5 ? -1 : 1) * entre(.08, .34) * u; c.t = entre(0, 1); c.e = entre(.55, 1.1) * (long ? .7 : 1); c.vie = entre(11, 22); c.ne = T - (debut ? hasard() * c.vie : 0); c.g = hasard() * 90; return c;
  }
  function tailler() {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return false; const d = Math.min(devicePixelRatio || 1, 1.5) * DEF[Math.min(niveau, 2)], pw = Math.round(w * d), ph = Math.round(h * d);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; gl.viewport(0, 0, pw, ph); }
    if (Math.abs(w - W) > 1 || h > hm * 1.15) { W = w; H = hm = h; u = Math.max(50, Math.min(108, Math.min(W, H) * .13)); const n = Math.max(24, Math.min(120, Math.round(W * H / (u * u) / 1.75))); L = Array.from({ length: n }, () => naitre({}, true)); tab = new Float32Array(n * 6 * NF); }
    H = h; gl.uniform2f(U.e, W, H); gl.uniform1f(U.x, Math.max(.95, .9 / d)); return true;
  }
  const doux = (k) => k * k * (3 - 2 * k);
  function dessiner(dt, eclat) {
    if (!tailler()) return; T += dt; const bouge = calme.matches ? 0 : 1; let i = 0;
    for (const c of L) {
      let a = (T - c.ne) / c.vie; if (a >= 1) { naitre(c); a = 0; } c.y += c.v * dt * bouge * (.55 + .45 * Math.sin(T * .5 + c.g)); const e = c.e * doux(Math.min(1, a / .22)) * doux(Math.min(1, (1 - a) / .22)), m = c.r * .8 + 4, x0 = c.x - c.r - m, x1 = c.x + c.r + m, y0 = c.y - c.hy - m, y1 = c.y + c.hy + m;
      for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y0], [x0, y1], [x1, y1]]) { tab[i++] = x; tab[i++] = y; tab[i++] = c.x; tab[i++] = c.y; tab[i++] = c.r; tab[i++] = c.hy; tab[i++] = e; tab[i++] = c.t; tab[i++] = c.f; tab[i++] = c.g; }
    }
    /* cinq lumieres se promenent derriere, chacune a son rythme */
    const t = T * (calme.matches ? .25 : 1), lum = [[.23, .31, 0, .19], [.17, .27, 2.1, .23], [.29, .21, 4.2, .16], [.13, .19, 5.5, .29], [.19, .24, 1.1, .21]].flatMap(([a, b, p, c], i) => [W * ((i + .5) / 5 + .26 * Math.sin(t * a + p)), H * (.5 + .5 * Math.sin(t * b + p * 1.7)), .72 + .4 * Math.sin(t * c * 3 + p)]);
    gl.uniform3fv(U.l, lum); gl.uniform1f(U.R, u * 2.7); gl.uniform1f(U.F, eclat);
    const n = enPause ? 1 : voulu; if (passe >= 1 && n !== versC) { deC = versC; versC = n; passe = 0; } passe = Math.min(1, passe + dt / 1.3); gl.uniform3fv(U.A, COULEURS[deC]); gl.uniform3fv(U.B, COULEURS[versC]); gl.uniform1f(U.K, passe); gl.clear(gl.COLOR_BUFFER_BIT); gl.bufferData(gl.ARRAY_BUFFER, tab, gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, L.length * 6);
  }

  let but = .56, eclat = 0, regle = false, ref = 0, avant = 0, vu = 0, lent = 0, nb = 0, perdu = false, enPause = 0;
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); perdu = true; cv.remove(); });      // le degrade du fond reste
  function image(t) {
    if (perdu) return; requestAnimationFrame(image); const pas = t - vu; vu = t; if (document.hidden || (window.GEO_Intro && GEO_Intro.enCours())) { avant = t; return; }
    const vise = enPause || but; if (eclat < .004 && !vise) { if (!cv.hidden) cv.hidden = true; avant = t; return; } if (cv.hidden) cv.hidden = false;
    /* appareil trop lent : moins de points. Si ca n'accelere rien (ecran bride a 30 images, autre page gourmande), on revient a la belle image ; s'il rame encore, moins d'images */
    if (!regle && pas < 900) { lent += pas; if (++nb >= 60 || (lent > 1800 && nb > 5)) { const m = lent / nb; lent = nb = 0; if (!niveau) { if (m > 27) { niveau = 2; ref = m; } } else { if (m > ref * .85) niveau = m > 45 ? 3 : 0; regle = true; } } }
    const dt = t - avant; if (dt < (niveau > 2 ? 62 : 30)) return; avant = t; const s = Math.min(.1, dt / 1000); if (eclat < .01) { deC = versC = enPause ? 1 : voulu; passe = 1; }      // il etait eteint : il se rallume directement dans la bonne couleur
    eclat += (vise - eclat) * Math.min(1, s * 3.2); dessiner(s, eclat);
  }
  /* il laisse d'abord la page se charger, puis se leve doucement */
  const partir = () => setTimeout(() => { avant = vu = performance.now(); requestAnimationFrame(image); }, 350); if (document.readyState === "complete") partir(); else addEventListener("load", partir);
  return { force(v) { but = v; }, niveau(n) { voulu = COULEURS[n] ? n : 1; }, pause(e) { enPause = e ? .42 : 0; if (perdu) return; if (e && !but) eclat = 0; (e || hote).prepend(cv); if (!e && !but) { eclat = 0; cv.hidden = true; } }, etat: () => ({ couleur: versC, passe, niveau, n: L.length, eclat, w: cv.width, h: cv.height }) };
})();
