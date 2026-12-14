/* TurnoYa · página de inicio (index.html)
   Renderiza la vista en vivo del pase de turno, la tabla de espera de las 6 entidades en Tuluá
   y el buscador rápido por código de turno. */
(function () {
  var Q = TY.queue, U = TY.ui, S = TY.store;

  function $(id) { return document.getElementById(id); }
  function t(k, v) { return TY.i18n ? TY.i18n.t(k, v) : k; }

  function obtenerPaseMuestra(est) {
    var mis = S.misTurnos();
    for (var i = 0; i < mis.length; i++) {
      var m = mis[i], fila = est.entidades[m.entidad], tr = fila && fila.turnos[m.codigo];
      if (tr && S.esValido(est, m)) return { ent: TY.entidad(m.entidad), fila: fila, turno: tr, propio: true };
    }
    // Si no tiene turno propio, toma el primer turno activo de Univalle para mostrar datos reales en vivo
    var uv = TY.ENTIDADES[0], filaUv = est.entidades[uv.id];
    var lista = Q.enOrden(filaUv, uv.servicios.map(function (s) { return s.letra; }), Date.now(), false);
    var muestra = lista[0] || Q.lista(filaUv)[0];
    return { ent: uv, fila: filaUv, turno: muestra, propio: false };
  }

  function dibujarHeroPase(est) {
    var caja = $("hero-pase");
    if (!caja) return;
    var info = obtenerPaseMuestra(est);
    if (!info || !info.turno) {
      U.poner(caja, '<div class="vacio"><p>' + U.esc(t("hero_preview_empty")) + "</p></div>");
      return;
    }
    var e = info.ent, turno = info.turno, now = Date.now();
    var eta = Q.eta(info.fila, turno, now);
    var srv = TY.i18n ? TY.i18n.srvNombre(e, turno.servicio) : TY.servicio(e, turno.servicio).nombre;
    var entNom = TY.i18n ? TY.i18n.entNombre(e) : e.nombre;
    var labelEl = $("hero-pase-etiqueta");
    if (labelEl) labelEl.textContent = info.propio ? t("hero_preview_title") : t("hero_preview_sample");

    var estadoTxt = turno.estado === "llamado"
      ? t("state_called", { mod: turno.modulo })
      : turno.estado === "en-sala"
        ? t("state_in_room")
        : turno.estado === "agendado"
          ? t("state_booked", { hora: U.hora(turno.cita.inicio) })
          : t("state_on_way");

    var html =
      '<div class="ticket">' +
        '<div class="ticket-cabeza">' +
          '<div class="ticket-cabeza-izq">' + U.siglaHtml(e) +
            '<div><span class="ticket-cabeza-ent">' + U.esc(entNom) + '</span><span class="ticket-servicio">' + U.esc(srv) + "</span></div>" +
          "</div>" +
          '<span class="ticket-codigo">' + U.esc(turno.codigo) + "</span>" +
        "</div>" +
        '<div class="ticket-perforacion" aria-hidden="true"></div>' +
        '<div class="ticket-cuerpo">' +
          '<div class="etiquetas">' + U.etiquetas(turno) + "</div>" +
          '<p class="estado-turno' + (turno.estado === "llamado" ? " estado-llamado" : "") + '">' + U.esc(estadoTxt) + "</p>" +
          '<div class="datos">' +
            '<div class="dato"><b>' + eta.delante + "</b><span>" + U.esc(eta.delante === 1 ? t("ahead_one") : t("ahead_many")) + "</span></div>" +
            '<div class="dato"><b>' + (eta.minutos == null ? "—" : eta.minutos) + "</b><span>" + U.esc(t("wait_approx")) + "</span></div>" +
          "</div>" +
          '<div class="ticket-qr">' +
            U.qrSvg("TURNOYA:" + e.id + ":" + turno.codigo, t("qr_caption", { code: turno.codigo })) +
            '<div class="ticket-qr-info"><strong>' + U.esc(turno.codigo) + " · " + U.esc(e.sigla) + "</strong>" +
            '<span>' + U.esc(e.direccion) + "</span></div>" +
          "</div>" +
        "</div>" +
      "</div>";
    U.poner(caja, html);
  }

  function dibujarEntidades(est) {
    var cont = $("inicio-entidades");
    if (!cont) return;
    var grupos = TY.GRUPOS || [];
    var html = grupos.map(function (g) {
      var esperaTotal = 0, modsTotal = 0, activosTotal = 0;
      g.sedes.forEach(function (sede) {
        var fila = est.entidades[sede.id];
        if (!fila) return;
        esperaTotal += Q.metricas(fila).enSala;
        modsTotal += fila.modulos.length;
        activosTotal += fila.modulos.filter(function (mod) { return mod.estado === "disponible"; }).length;
      });
      var nombre = TY.i18n ? TY.i18n.entNombre(g) : g.nombre;
      var ciudades = g.sedes.map(function (s) { return s.ciudad; }).join(" · ");
      return '<a class="entidad-card" href="turnos.html#elegir/' + g.grupo + '">' +
        '<div class="entidad-card-top">' + U.siglaHtml(g) +
          "<div><strong>" + U.esc(nombre) + "</strong><small>" + U.esc(ciudades) + "</small></div>" +
        "</div>" +
        '<div class="entidad-card-pie">' +
          '<span class="punto-vivo">' + U.esc(t("branches_count", { n: g.sedes.length })) + " · " + activosTotal + "/" + modsTotal + "</span>" +
          '<span class="tabular">' + U.personas(esperaTotal) + " · " + U.esc(t("choose_branch_cta")) + "</span>" +
        "</div>" +
      "</a>";
    }).join("");
    U.poner(cont, html);
  }

  function dibujar() {
    var est = S.estado();
    dibujarHeroPase(est);
    dibujarEntidades(est);
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = $("form-buscar-inicio");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var cod = $("buscar-codigo-inicio").value.trim().toUpperCase();
        var err = $("error-buscar-inicio");
        if (!cod) { err.hidden = true; return; }
        var enc = Q.buscarTurno(S.estado().entidades, cod);
        if (!enc) {
          err.textContent = t("hero_lookup_not_found", { code: cod });
          err.hidden = false;
          return;
        }
        err.hidden = true;
        location.href = "turnos.html#" + encodeURIComponent(enc.entidadId) + "?buscar=" + encodeURIComponent(enc.turno.codigo);
      });
    }
    S.listo(function () {
      dibujar();
      S.suscribir(dibujar);
      if (TY.i18n) TY.i18n.onChange(dibujar);
    });
  });
})();
