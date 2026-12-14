/* TurnoYa · notificaciones + Service Worker
   Registra sw.js en orígenes seguros (HTTPS o localhost).
   - Con servidor: suscripción Web Push; el aviso llega aunque la página esté cerrada.
   - Sin servidor: aviso del navegador mientras la página siga abierta. */
TY.notificaciones = (function () {
  var CLAVE = "ty-notif-on";
  var regSW = null;
  var suscrito = false;

  function origenSeguro() {
    return location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
  }

  function registrarSW() {
    if (!("serviceWorker" in navigator) || !origenSeguro()) return;
    navigator.serviceWorker.register("./sw.js").then(function (r) {
      regSW = r;
    }).catch(function () { /* silenciar si no hay SW */ });
  }

  function soportado() { return "Notification" in window; }
  function estado() { return soportado() ? Notification.permission : "unsupported"; }
  function activas() {
    try { return estado() === "granted" && localStorage.getItem(CLAVE) === "1"; }
    catch (e) { return false; }
  }

  function activar() {
    if (!soportado()) return Promise.resolve({ ok: false, estado: "unsupported" });
    return Notification.requestPermission().then(function (perm) {
      var ok = perm === "granted";
      try { localStorage.setItem(CLAVE, ok ? "1" : "0"); } catch (e) { /* noop */ }
      if (ok) sincronizar();
      return { ok: ok, estado: perm };
    }).catch(function () {
      return { ok: false, estado: estado() };
    });
  }

  function desactivar() {
    try { localStorage.setItem(CLAVE, "0"); } catch (e) { /* noop */ }
    if (!suscrito) return;
    suscrito = false;
    navigator.serviceWorker.ready.then(function (r) { return r.pushManager.getSubscription(); })
      .then(function (s) { if (s) return s.unsubscribe(); }).catch(function () { /* noop */ });
  }

  function bytes(base64url) {
    var s = atob(base64url.replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(s, function (c) { return c.charCodeAt(0); });
  }
  // Registra en el servidor este navegador y sus turnos. Se repite al pedir un turno nuevo.
  function sincronizar() {
    var S = TY.store;
    if (!S || !S.remoto || !activas() || !("serviceWorker" in navigator) || !("PushManager" in window) || !origenSeguro()) {
      return Promise.resolve(false);
    }
    return Promise.all([navigator.serviceWorker.ready, S.pedir("api/push/clave")]).then(function (v) {
      return v[0].pushManager.getSubscription().then(function (s) {
        return s || v[0].pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(v[1].clave) });
      });
    }).then(function (s) {
      var turnos = S.misTurnos().map(function (m) { return { entidad: m.entidad, codigo: m.codigo }; });
      return S.pedir("api/push/suscribir", { suscripcion: s.toJSON(), turnos: turnos, lang: TY.i18n ? TY.i18n.lang() : "es" });
    }).then(function (r) {
      suscrito = !!(r && r.ok);
      return suscrito;
    }).catch(function () { suscrito = false; return false; });
  }

  function enviar(titulo, cuerpo, tag) {
    // Con push activo el aviso lo manda el servidor: así no llega dos veces
    if (!activas() || (suscrito && tag !== "turnoya-prueba")) return false;
    var opts = {
      body: cuerpo,
      icon: "img/icon-192.png",
      badge: "img/icon-192.png",
      tag: tag || "turnoya-aviso",
      renotify: true
    };
    if (regSW && regSW.showNotification) {
      regSW.showNotification(titulo, opts).catch(function () {
        try { new Notification(titulo, opts); } catch (e) { /* noop */ }
      });
      return true;
    }
    try {
      new Notification(titulo, opts);
      return true;
    } catch (e) {
      return false;
    }
  }

  function probar() {
    var t = TY.i18n ? TY.i18n.t : function (k) { return k; };
    return enviar(t("notif_test_title"), t("notif_test_body"), "turnoya-prueba");
  }

  document.addEventListener("DOMContentLoaded", function () {
    registrarSW();
    if (TY.store && TY.store.remoto) TY.store.listo(sincronizar);
  });

  return {
    soportado: soportado,
    estado: estado,
    activas: activas,
    activar: activar,
    sincronizar: sincronizar,
    desactivar: desactivar,
    enviar: enviar,
    probar: probar
  };
})();
