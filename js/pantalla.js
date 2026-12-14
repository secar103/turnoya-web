/* TurnoYa · pantalla de sala de espera (pantalla.html)
   Solo lectura. Muestra el último turno llamado en grande, historial, próximas citas,
   código de sala y síntesis de voz localizada (es-CO / en-US). */
(function () {
  var Q = TY.queue, A = TY.agenda, U = TY.ui, S = TY.store;
  var entId = null, visto = {}, sonido = false, audio = null, avisoTimer = null, permisoSala = false;

  function $(id) { return document.getElementById(id); }
  function t(k, v) { return TY.i18n ? TY.i18n.t(k, v) : k; }

  // ---------- Sonido ----------
  function campanada() {
    if (!audio) return;
    [[880, 0], [660, 0.28]].forEach(function (n) {
      var o = audio.createOscillator(), g = audio.createGain(), tm = audio.currentTime + n[1];
      o.type = "sine"; o.frequency.value = n[0];
      g.gain.setValueAtTime(0.0001, tm); g.gain.exponentialRampToValueAtTime(0.4, tm + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, tm + 0.5);
      o.connect(g); g.connect(audio.destination); o.start(tm); o.stop(tm + 0.55);
    });
  }
  function decir(texto) {
    if (!("speechSynthesis" in window)) return;
    var v = new SpeechSynthesisUtterance(texto);
    v.lang = TY.i18n ? TY.i18n.vozLang() : "es-CO";
    v.rate = 0.92;
    speechSynthesis.cancel();
    speechSynthesis.speak(v);
  }
  function anunciar(u) {
    var lang = TY.i18n ? TY.i18n.lang() : "es";
    var texto = (lang === "en" ? "Ticket " : "Turno ") + u.codigo.charAt(0) + " " + parseInt(u.codigo.slice(1), 10) + ", " + (lang === "en" ? "desk " : "módulo ") + u.modulo;
    U.avisar(texto, 0, true);
    if (!sonido) return;
    campanada();
    setTimeout(function () { decir(texto); }, 900);
  }

  // ---------- Dibujo ----------
  function dibujar() {
    var est = S.estado(), now = Date.now();
    if (!entId || !TY.entidad(entId)) entId = TY.ENTIDADES[0].id;
    var ent = TY.entidad(entId), fila = est.entidades[entId];
    var eNom = TY.i18n ? TY.i18n.entNombre(ent) : ent.nombre;
    var eSede = TY.i18n ? TY.i18n.entSede(ent) : ent.sede;

    $("sala-codigo").textContent = S.codigoSala(now, 0);
    $("sala-login").hidden = !S.remoto || S.codigoSala(now, 0) !== "••••";
    if (S.remoto && S.sesion() && !permisoSala) { permisoSala = true; S.pedir("api/sala", {}); }
    U.poner($("sala-titulo"), U.siglaHtml(ent) + "<div><h1>" + U.esc(eNom) + (ent.ciudad ? " · " + U.esc(ent.ciudad) : "") + "</h1><p>" + U.esc(eSede) + "</p></div>");
    var sel = $("sala-entidad");
    U.poner(sel, TY.ENTIDADES.map(function (e) {
      var lbl = (TY.i18n ? TY.i18n.entNombre(e) : e.nombre) + (e.ciudad ? " · " + e.ciudad : "");
      return '<option value="' + e.id + '">' + U.esc(lbl) + "</option>";
    }).join(""));
    sel.value = entId;

    var u = fila.ultimoLlamado, tr = u && fila.turnos[u.codigo];
    var caja = $("sala-ahora");
    if (u && tr) {
      var srvNom = TY.i18n ? TY.i18n.srvNombre(ent, u.servicio) : TY.servicio(ent, u.servicio).nombre;
      U.poner(caja, '<span class="rotulo">' + U.esc(t("board_called_title")) + '</span><span class="sala-codigo-grande">' + u.codigo + '</span><span class="sala-modulo">' + U.esc(t("module_n", { n: u.modulo })) + '</span><span class="sala-servicio">' + U.esc(srvNom) + "</span>" +
        '<div class="etiquetas">' + U.etiquetas(tr.preferencial ? Object.assign({}, tr, { preferencial: "reservada", verificacion: null }) : tr) + "</div>");
      if (visto[entId] === undefined) visto[entId] = u.seq;
      else if (u.seq !== visto[entId]) {
        visto[entId] = u.seq;
        caja.classList.add("nuevo"); clearTimeout(avisoTimer); avisoTimer = setTimeout(function () { caja.classList.remove("nuevo"); }, 4000);
        anunciar(u);
      }
    } else U.poner(caja, '<span class="rotulo">' + U.esc(t("board_no_calls")) + "</span>");

    var hist = Q.lista(fila).filter(function (x) { return x.horaLlamado; }).sort(function (a, b) { return b.horaLlamado - a.horaLlamado; }).slice(0, 6);
    U.poner($("sala-hist"), hist.length ? hist.map(function (x) {
      return "<li><b>" + x.codigo + "</b><span>" + U.esc(t("module_n", { n: x.modulo || "—" })) + "</span><span>" + U.hora(x.horaLlamado) + "</span></li>";
    }).join("") : '<li class="vacio-sala">' + U.esc(t("board_history_empty")) + "</li>");

    var citas = A.proximas(fila).slice(0, 5);
    U.poner($("sala-citas"), citas.length ? citas.map(function (x) {
      var sNom = TY.i18n ? TY.i18n.srvNombre(ent, x.servicio) : TY.servicio(ent, x.servicio).nombre;
      return "<li><b>" + U.hora(x.cita.inicio) + "</b><span>" + x.codigo + "</span><span>" + U.esc(sNom) + "</span></li>";
    }).join("") : '<li class="vacio-sala">' + U.esc(t("board_upcoming_empty")) + "</li>");

    var st = $("sonido-txt");
    if (st) st.textContent = sonido ? t("board_sound_on") : t("board_sound_off");
  }

  document.addEventListener("DOMContentLoaded", function () {
    var param = (location.search.match(/[?&]e=([^&]+)/) || [])[1];
    var guardada = null; try { guardada = localStorage.getItem("ty-pantalla-ent"); } catch (e) { /* sin almacenamiento */ }
    entId = param || guardada;
    U.reloj($("sala-reloj"));

    $("sala-entidad").addEventListener("change", function (e) {
      entId = e.target.value;
      try { localStorage.setItem("ty-pantalla-ent", entId); } catch (x) { /* sin almacenamiento */ }
      dibujar();
    });
    $("btn-sonido").addEventListener("click", function (e) {
      sonido = !sonido;
      if (sonido) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx && !audio) audio = new Ctx();
        if (audio && audio.state === "suspended") audio.resume();
        campanada();
      } else if ("speechSynthesis" in window) speechSynthesis.cancel();
      e.currentTarget.setAttribute("aria-pressed", sonido ? "true" : "false");
      dibujar();
      U.avisar(sonido ? t("board_sound_on") : t("board_sound_off"), 0, true);
    });
    $("btn-pantalla").addEventListener("click", function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
    });
    S.listo(function () {
      dibujar();
      S.suscribir(dibujar);
      if (TY.i18n) TY.i18n.onChange(dibujar);
    });
  });
})();
