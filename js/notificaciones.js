/* TurnoYa · notificaciones push web + Service Worker
   Registra sw.js en orígenes seguros (HTTPS o localhost) y envía notificaciones reales del navegador
   cuando el turno está próximo o es llamado. */
TY.notificaciones = (function () {
  var CLAVE = "ty-notif-on";
  var regSW = null;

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
      return { ok: ok, estado: perm };
    }).catch(function () {
      return { ok: false, estado: estado() };
    });
  }

  function desactivar() {
    try { localStorage.setItem(CLAVE, "0"); } catch (e) { /* noop */ }
  }

  function enviar(titulo, cuerpo, tag) {
    if (!activas()) return false;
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

  document.addEventListener("DOMContentLoaded", registrarSW);

  return {
    soportado: soportado,
    estado: estado,
    activas: activas,
    activar: activar,
    desactivar: desactivar,
    enviar: enviar,
    probar: probar
  };
})();
