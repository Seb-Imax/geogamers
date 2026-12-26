/* Couche de synchronisation : parle a la Realtime Database en REST + flux SSE.
   Aucune librairie externe, aucun compte a creer pour les joueurs. */
window.FB = (function () {
  const DEFAUT = "https://geogamers-14f36-default-rtdb.europe-west1.firebasedatabase.app";
  const base = (new URLSearchParams(location.search).get("db") || DEFAUT).replace(/\/+$/, "");
  let ecart = 0;                      // ms entre l'horloge du telephone et celle du serveur

  const url = (p) => base + "/" + String(p).replace(/^\/+/, "") + ".json";

  async function req(methode, p, corps) {
    const o = { method: methode };
    if (corps !== undefined) {
      o.headers = { "Content-Type": "application/json" };
      o.body = JSON.stringify(corps);
    }
    const r = await fetch(url(p), o);
    if (!r.ok) throw new Error(methode + " " + p + " → " + r.status);
    return r.json();
  }

  const lire    = (p)    => req("GET", p);
  const ecrire  = (p, v) => req("PUT", p, v);
  const fusion  = (p, v) => req("PATCH", p, v);
  const ajouter = (p, v) => req("POST", p, v);
  const effacer = (p)    => req("DELETE", p);

  /* --- horloge partagee -------------------------------------------------- */
  const HORODATAGE = { ".sv": "timestamp" };

  /* « parties/_horloge » et pas « _horloge » : les regles de la base (regles-firebase.json) n'autorisent l'ecriture que sous « parties ».
     Trois mesures, on garde la plus rapide (la plus juste). En cas d'echec, on garde le dernier reglage connu. */
  async function reglerHorloge() {
    let mieux = Infinity;
    for (let n = 0; n < 3; n++) {
      const cle = "parties/_horloge/" + Math.random().toString(36).slice(2, 10);
      try {
        const avant = Date.now(); await ecrire(cle, HORODATAGE);
        const apres = Date.now(), serveur = await lire(cle);
        if (typeof serveur === "number" && apres - avant < mieux) { mieux = apres - avant; ecart = serveur - (avant + apres) / 2; }
        effacer(cle).catch(() => {});
      } catch (e) { console.warn("horloge", e); }
    }
    return ecart;
  }
  /* telephone deverrouille, onglet rouvert : on se remet a l'heure */
  let dernierReglage = 0;
  document.addEventListener("visibilitychange", () => { if (document.hidden || Date.now() - dernierReglage < 60000) return; dernierReglage = Date.now(); reglerHorloge(); });
  const maintenant = () => Date.now() + ecart;

  /* --- ecoute en direct -------------------------------------------------- */
  function poser(objet, chemin, valeur) {
    const cles = chemin.split("/").filter(Boolean);
    if (!cles.length) return valeur;
    let racine = (objet && typeof objet === "object") ? objet : {};
    let cur = racine;
    for (let i = 0; i < cles.length - 1; i++) {
      if (!cur[cles[i]] || typeof cur[cles[i]] !== "object") cur[cles[i]] = {};
      cur = cur[cles[i]];
    }
    const k = cles[cles.length - 1];
    if (valeur === null) delete cur[k]; else cur[k] = valeur;
    return racine;
  }

  /** ecoute(chemin, rappel, options) : rappel(valeurComplete) a chaque changement.
      options.ignorer : sous-branches a ne pas suivre (ex. ["vues"], le flux tres frequent des cameras des joueurs).
      Renvoie une fonction pour arreter l'ecoute. */
  function ecoute(chemin, rappel, options) {
    const ignorer = new Set((options && options.ignorer) || []);
    const ignore = (p) => { const k = String(p).split("/").filter(Boolean)[0]; return k != null && ignorer.has(k); };
    let miroir = null, vivant = true, source = null;
    const ouvrir = () => {
      if (!vivant) return;
      source = new EventSource(url(chemin));
      const appliquer = (e, fusionner) => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (!m) return;
        if (ignorer.size) {
          if (m.path !== "/" && ignore(m.path)) return;
          if (m.path === "/" && m.data && typeof m.data === "object") { m.data = Object.assign({}, m.data); ignorer.forEach((k) => delete m.data[k]); }
        }
        if (fusionner && m.path === "/" && m.data && typeof m.data === "object") {
          for (const [k, v] of Object.entries(m.data)) miroir = poser(miroir, "/" + k, v);
        } else if (fusionner) {
          for (const [k, v] of Object.entries(m.data || {})) miroir = poser(miroir, m.path + "/" + k, v);
        } else {
          miroir = (m.path === "/") ? m.data : poser(miroir, m.path, m.data);
        }
        try { rappel(miroir); } catch (err) { console.error(err); }
      };
      source.addEventListener("put", (e) => appliquer(e, false));
      source.addEventListener("patch", (e) => appliquer(e, true));
      source.onerror = () => { /* EventSource se reconnecte seul */ };
    };
    ouvrir();
    return () => { vivant = false; if (source) source.close(); };
  }

  return { base, lire, ecrire, fusion, ajouter, effacer, ecoute, reglerHorloge, maintenant, HORODATAGE };
})();
