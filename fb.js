/* Huertas OS: inicio de sesión y conexión con el mismo proyecto de Firebase que Huertas Films.
   Regla de oro: los trabajos (data/users/{uid}/hf/jobs) y los ajustes de Huertas Films (data/users/{uid}/hf)
   solo se LEEN. Única excepción: «Pasar a trabajo» CREA un trabajo nuevo (nunca modifica ni borra uno existente). Lo propio de Huertas OS se guarda aparte, en data/users/{uid}/os y su colección ideas. */
(function () {
  "use strict";
  var SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
  var ready = null;

  function load(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = function () { rej(new Error("No se pudo cargar " + src)); };
      document.head.appendChild(s);
    });
  }

  function authError(e) {
    var c = (e && e.code) || "";
    if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return "Correo o contraseña incorrectos.";
    if (/invalid-email/.test(c)) return "Ese correo no es válido.";
    if (/too-many-requests/.test(c)) return "Demasiados intentos. Espera unos minutos y vuelve a probar.";
    if (/network/.test(c)) return "Sin conexión. Conéctate a internet para entrar la primera vez.";
    if (/unauthorized-domain/.test(c)) return "Esta dirección no está autorizada en Firebase (Authentication → Configuración → Dominios autorizados).";
    return "No se pudo entrar (" + (c || "error desconocido") + ").";
  }

  function askLogin(auth) {
    return new Promise(function (res) {
      var g = document.createElement("div"); g.id = "gate";
      g.innerHTML = '<form class="gcard" id="g-f"><div class="glogo">H<span>OS</span></div><h1>Entrar en Huertas OS</h1><p>Con el mismo correo y contraseña que usas en Huertas Films.</p>' +
        '<label>Correo<input id="g-m" type="email" autocomplete="username" autocapitalize="off" required></label>' +
        '<label>Contraseña<input id="g-p" type="password" autocomplete="current-password" required></label>' +
        '<p class="gerr" id="g-e"></p><button class="btn pri" type="submit">Entrar</button>' +
        '<button class="glink" type="button" id="g-r">He olvidado mi contraseña</button></form>';
      document.body.appendChild(g);
      var err = g.querySelector("#g-e");
      g.querySelector("#g-f").addEventListener("submit", function (e) {
        e.preventDefault(); err.textContent = "";
        var b = g.querySelector(".btn"); b.disabled = true; b.textContent = "Entrando…";
        auth.signInWithEmailAndPassword(g.querySelector("#g-m").value.trim(), g.querySelector("#g-p").value)
          .then(function (r) { g.remove(); res(r.user); })
          .catch(function (x) { err.textContent = authError(x); b.disabled = false; b.textContent = "Entrar"; });
      });
      g.querySelector("#g-r").addEventListener("click", function () {
        var m = g.querySelector("#g-m").value.trim();
        if (!m) { err.textContent = "Escribe primero tu correo."; return; }
        auth.sendPasswordResetEmail(m).then(function () { err.textContent = "Te he enviado un correo para cambiar la contraseña."; }, function (x) { err.textContent = authError(x); });
      });
    });
  }

  async function start() {
    var c = window.HF_FIREBASE_CONFIG;
    await load(SDK + "firebase-app-compat.js");
    await load(SDK + "firebase-auth-compat.js");
    await load(SDK + "firebase-firestore-compat.js");
    firebase.initializeApp(c);
    var db = firebase.firestore();
    try { db.settings({ ignoreUndefinedProperties: true, merge: true }); } catch (e) {}
    try { await db.enablePersistence({ synchronizeTabs: true }); } catch (e) {}
    var auth = firebase.auth();
    try { await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL); } catch (e) {}
    var user = await new Promise(function (r) { var u = auth.onAuthStateChanged(function (x) { u(); r(x); }); });
    if (!user) user = await askLogin(auth);
    var root = "data/users/" + user.uid;
    return {
      uid: user.uid, email: user.email || "",
      hf: db.doc(root + "/hf"),                 /* solo lectura */
      jobs: db.collection(root + "/hf/jobs"),   /* lectura; solo se CREAN trabajos nuevos desde una idea, nunca se tocan los existentes */
      os: db.doc(root + "/os"),                 /* de Huertas OS */
      ideas: db.collection(root + "/os/ideas"), /* de Huertas OS */
      refs: db.collection(root + "/os/refs"),   /* tablero de cada idea: miniaturas */
      refd: db.collection(root + "/os/refd"),   /* tablero de cada idea: imagen grande */
      ytsnap: db.collection(root + "/os/ytsnap"), /* foto semanal de las visitas de YouTube */
      props: db.collection(root + "/os/props"),   /* propuestas de la productora (IA) */
      signOut: function () { return auth.signOut(); }
    };
  }

  window.osBackend = function () { if (!ready) ready = start(); return ready; };

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
})();
