/* TurnoYa · portal del ciudadano y modo kiosco (turnos.html, turnos.html?modo=kiosco)
   Incluye búsqueda y mapa de Tuluá, geolocalización, perfil ciudadano opcional, pase QR,
   calendario .ics, notificaciones push web y calificación post-atención. */
(function () {
  var C = TY.config, Q = TY.queue, A = TY.agenda, U = TY.ui, S = TY.store, SEG = TY.seguridad, MIN = C.MIN;
  var kiosco = /[?&]modo=kiosco/.test(location.search);
  var TIPOS = ["Todas", "Bancos", "Salud", "Educación", "Gobierno"];
  var VACIO = function () {
    return {
      servicio: null, pref: false, tipo: null,
      verifModo: "digital", verifRef: "", verifArchivo: "", verifEstado: null, verifAck: false, verifError: "",
      cuando: "ahora", inicio: null, nombre: "", doc: "", opcionalesAbierto: false
    };
  };

  var filtro = "Todas", busqueda = "", vistaModo = /[?&]vista=mapa/.test(location.search) ? "mapa" : "lista", ent = null, grupoSel = null, form = VACIO();
  var reprog = null, confirmarCancelar = null, errorCheckin = null, ticketKiosco = null, ticketBuscado = null;
  var estrellasSel = 5, perfilTab = "login", errorPerfil = "", climaPorCiudad = {}, ciudadClimaActiva = "tulua";
  var anteriores = {}, avisoCercaEnviado = {};

  function $(id) { return document.getElementById(id); }
  function t(k, v) { return TY.i18n ? TY.i18n.t(k, v) : k; }
  function filaDe(est) { return est.entidades[ent.id]; }

  // ---------- Mis turnos (este dispositivo) ----------
  function te(msg) { return TY.i18n && TY.i18n.error ? TY.i18n.error(msg) : msg; }
  // Comando sobre la entidad en pantalla
  function orden(nombre, args, op) {
    var a = { entidad: ent.id };
    for (var k in args) a[k] = args[k];
    return S.ejecutar(nombre, a, op);
  }
  function quitarMis(entId, codigo) {
    S.guardarMisTurnos(S.misTurnos().filter(function (m) { return !(m.entidad === entId && m.codigo === codigo); }));
  }
  function miTurno(est, entId) {
    if (ticketBuscado && ticketBuscado.entidad === entId) {
      var tb = est.entidades[entId] && est.entidades[entId].turnos[ticketBuscado.codigo];
      if (tb) return tb;
    }
    var m = S.misTurnos().filter(function (x) { return x.entidad === entId && S.esValido(est, x); })[0];
    return m ? est.entidades[entId].turnos[m.codigo] || null : null;
  }
  var ACTIVOS = ["agendado", "en-camino", "en-sala", "llamado"];
  function activo(tr) { return tr && ACTIVOS.indexOf(tr.estado) >= 0; }

  function textoEstado(tr) {
    if (tr.estado === "en-sala") return t("step_in_room");
    if (tr.estado === "en-camino") return t("tag_virtual_way");
    if (tr.estado === "agendado") return tr.cita ? U.hora(tr.cita.inicio) : "";
    if (tr.estado === "llamado") return t("state_called", { mod: tr.modulo });
    if (tr.estado === "atendido") return t("step_done");
    if (tr.estado === "ausente") return t("admin_absent");
    if (tr.estado === "cancelado") return t("end_cancelled");
    return t("end_expired");
  }

  // ---------- Notificaciones y avisos en vivo ----------
  function avisos(est) {
    var now = Date.now();
    S.misTurnos().forEach(function (m) {
      var fila = est.entidades[m.entidad], tr = fila && fila.turnos[m.codigo];
      if (!tr || !S.esValido(est, m)) return;
      var prev = anteriores[m.codigo];
      var entObj = TY.entidad(m.entidad);
      var entNom = TY.i18n ? TY.i18n.entNombre(entObj) : entObj.nombre;

      if (prev && prev !== tr.estado) {
        if (tr.estado === "llamado") {
          var msg = tr.codigo + " · " + t("state_called", { mod: tr.modulo });
          U.avisar(msg, 9000);
          if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
          if (TY.notificaciones) TY.notificaciones.enviar("TurnoYa · " + entNom, msg, "llamado-" + tr.codigo);
        } else if (tr.estado === "ausente") {
          U.avisar(tr.codigo + " · " + t("end_absent"), 9000);
          if (TY.notificaciones) TY.notificaciones.enviar("TurnoYa · " + entNom, tr.codigo + " · " + t("end_absent"), "ausente-" + tr.codigo);
        } else if (tr.estado === "no-llego") {
          U.avisar(tr.codigo + " · " + t("end_expired"), 9000);
        }
      }
      if (tr.estado === "en-sala" && !avisoCercaEnviado[tr.codigo]) {
        var eta = Q.eta(fila, tr, now);
        if (eta.delante <= 2 && eta.delante > 0) {
          avisoCercaEnviado[tr.codigo] = true;
          if (TY.notificaciones) {
            TY.notificaciones.enviar("TurnoYa · " + entNom, tr.codigo + ": " + eta.delante + " " + (eta.delante === 1 ? t("ahead_one") : t("ahead_many")), "cerca-" + tr.codigo);
          }
        }
      }
      anteriores[m.codigo] = tr.estado;
    });
  }

  function objetivoClimaActual() {
    if (ent) return { ciudad: ent.ciudad || "Tuluá", ciudadId: ent.ciudadId || "tulua", lat: ent.lat, lng: ent.lng };
    return { ciudad: "Tuluá", ciudadId: "tulua", lat: 4.0846, lng: -76.1953 };
  }

  function actualizarClimaActivo() {
    if (!TY.apis) return;
    var obj = objetivoClimaActual();
    ciudadClimaActiva = obj.ciudadId;
    actualizarBarraSuperior();
    TY.apis.obtenerClima(obj, function (c) {
      if (!c) return;
      climaPorCiudad[obj.ciudadId] = c;
      if (ciudadClimaActiva === obj.ciudadId) {
        actualizarBarraSuperior();
        if (ent) {
          var tr = kiosco ? null : miTurno(S.estado(), ent.id);
          if (tr && activo(tr)) dibujar();
        }
      }
    });
  }

  function actualizarBarraSuperior() {
    var ciu = S.ciudadano();
    var pEt = $("perfil-etiqueta");
    if (pEt) pEt.textContent = ciu ? ciu.nombre : t("citizen_guest");

    var btnNotif = $("btn-notif"), lblNotif = $("notif-etiqueta"), btnProbar = $("btn-notif-probar");
    if (!btnNotif || !TY.notificaciones) return;
    if (!TY.notificaciones.soportado()) {
      lblNotif.textContent = t("notif_unsupported");
      btnNotif.disabled = true;
      if (btnProbar) btnProbar.hidden = true;
    } else if (TY.notificaciones.activas()) {
      lblNotif.textContent = t("notif_active");
      btnNotif.setAttribute("aria-pressed", "true");
      if (btnProbar) btnProbar.hidden = false;
    } else if (TY.notificaciones.estado() === "denied") {
      lblNotif.textContent = t("notif_denied");
      btnNotif.setAttribute("aria-pressed", "false");
      if (btnProbar) btnProbar.hidden = true;
    } else {
      lblNotif.textContent = t("notif_enable");
      btnNotif.setAttribute("aria-pressed", "false");
      if (btnProbar) btnProbar.hidden = true;
    }
    var climaEl = $("clima-tulua");
    if (climaEl && TY.apis) {
      var obj = objetivoClimaActual();
      var clima = climaPorCiudad[obj.ciudadId];
      if (clima) {
        var infoClima = TY.apis.interpretarClima(clima.code, clima.temp, clima.precip, TY.i18n ? TY.i18n.lang() : "es", obj.ciudad);
        climaEl.textContent = t("weather_city_now", { city: obj.ciudad }) + ": " + infoClima.texto;
        climaEl.hidden = false;
      } else {
        climaEl.textContent = t("weather_loading", { city: obj.ciudad });
        climaEl.hidden = false;
      }
    }
  }

  // ---------- Listado por entidad, Selector de sedes y Mapa ----------
  function gruposFiltrados() {
    var q = busqueda.trim().toLowerCase();
    return (TY.GRUPOS || []).filter(function (g) {
      if (filtro !== "Todas" && g.tipo !== filtro) return false;
      if (!q) return true;
      var txt = [g.nombre, g.nombreEn, g.tipo, g.tipoEn]
        .concat(g.servicios.map(function (s) { return s.nombre + " " + (s.nombreEn || ""); }))
        .concat(g.sedes.map(function (sd) { return [sd.ciudad, sd.sede, sd.sedeEn, sd.direccion].join(" "); }))
        .join(" ").toLowerCase();
      return txt.indexOf(q) >= 0;
    });
  }

  function tarjetaSedeHtml(e, est, destacarCiudad) {
    var fila = est.entidades[e.id], m = Q.metricas(fila);
    var prom = Q.promedio(fila, e.servicios[0].letra);
    var mins = m.enSala === 0 ? 0 : Math.max(2, Math.round((m.enSala / Math.max(1, fila.modulos.length)) * prom));
    var dist = TY.mapa ? TY.mapa.textoDistancia(e) : "";
    var activos = fila.modulos.filter(function (mod) { return mod.estado === "disponible"; }).length;
    var eNom = TY.i18n ? TY.i18n.entNombre(e) : e.nombre;
    var eSede = TY.i18n ? TY.i18n.entSede(e) : e.sede;
    var tituloHtml = destacarCiudad
      ? '<strong class="entidad-sede-ciudad">' + U.esc(e.ciudad) + "</strong><small>" + U.esc(eSede) + "</small>"
      : "<strong>" + U.esc(eNom) + (e.ciudad ? ' <span class="entidad-ciudad">' + U.esc(e.ciudad) + "</span>" : "") + "</strong><small>" + U.esc(eSede) + "</small>";
    return '<button type="button" class="entidad" data-ent="' + e.id + '">' +
      '<div class="entidad-cabeza">' + U.siglaHtml(e) +
        "<div>" + tituloHtml + "<small>" + U.esc(e.direccion) + (dist ? " · " + U.esc(dist) : "") + "</small></div>" +
      "</div>" +
      '<div class="entidad-meta">' +
        '<span class="punto-vivo">' + activos + "/" + fila.modulos.length + "</span>" +
        '<span class="tabular">' + U.personas(m.enSala) + " · ~" + mins + " min</span>" +
      "</div>" +
    "</button>";
  }

  function dibujarMis(est) {
    var caja = $("mis-turnos");
    var mis = kiosco ? [] : S.limpiarMisTurnos();
    caja.hidden = mis.length === 0;
    U.poner($("mis-turnos-lista"), mis.map(function (m) {
      var e = TY.entidad(m.entidad), tr = est.entidades[m.entidad].turnos[m.codigo];
      var eNom = TY.i18n ? TY.i18n.entNombre(e) : e.nombre;
      return '<button type="button" class="mi-chip" data-ent="' + e.id + '">' + U.siglaHtml(e) +
        "<span><b>" + tr.codigo + "</b><small>" + U.esc(eNom) + (e.ciudad ? " (" + U.esc(e.ciudad) + ")" : "") + " · " + U.esc(textoEstado(tr)) + "</small></span></button>";
    }).join(""));
  }

  function dibujarListado(est) {
    U.poner($("filtros"), TIPOS.map(function (tp) {
      var label = TY.i18n ? TY.i18n.entTipo(tp) : tp;
      return '<button type="button" class="filtro" data-tipo="' + tp + '" aria-pressed="' + (filtro === tp) + '">' + U.esc(label) + "</button>";
    }).join(""));

    var grupos = gruposFiltrados();
    $("zona-lista-entidades").hidden = vistaModo !== "lista";
    $("zona-mapa").hidden = vistaModo !== "mapa";
    $("vista-lista-btn").setAttribute("aria-pressed", vistaModo === "lista" ? "true" : "false");
    $("vista-mapa-btn").setAttribute("aria-pressed", vistaModo === "mapa" ? "true" : "false");

    if (vistaModo === "lista") {
      if (!grupos.length) {
        U.poner($("lista-entidades"), '<div class="vacio" style="grid-column:1 / -1">' + U.icono("buscar") + "<p>" + U.esc(t("entities_empty")) + "</p></div>");
      } else {
        U.poner($("lista-entidades"), grupos.map(function (g) {
          var esperaTotal = 0, modsTotal = 0, activosTotal = 0;
          g.sedes.forEach(function (sd) {
            var fila = est.entidades[sd.id];
            if (!fila) return;
            esperaTotal += Q.metricas(fila).enSala;
            modsTotal += fila.modulos.length;
            activosTotal += fila.modulos.filter(function (mod) { return mod.estado === "disponible"; }).length;
          });
          var gNom = TY.i18n ? TY.i18n.entNombre(g) : g.nombre;
          var ciudades = g.sedes.map(function (sd) { return sd.ciudad; }).join(" · ");
          var tipoNom = TY.i18n && TY.i18n.lang() === "en" ? g.tipoEn : g.tipo;
          return '<button type="button" class="entidad" data-grupo="' + g.grupo + '">' +
            '<div class="entidad-cabeza">' + U.siglaHtml(g) +
              "<div><strong>" + U.esc(gNom) + "</strong><small>" + U.esc(tipoNom) + " · " + U.esc(t("branches_count", { n: g.sedes.length })) + "</small><small>" + U.esc(ciudades) + "</small></div>" +
            "</div>" +
            '<div class="entidad-meta">' +
              '<span class="punto-vivo">' + activosTotal + "/" + modsTotal + "</span>" +
              '<span class="tabular">' + U.personas(esperaTotal) + " · " + U.esc(t("choose_branch_cta")) + "</span>" +
            "</div>" +
          "</button>";
        }).join(""));
      }
    } else if (TY.mapa) {
      var sedesMapa = [];
      grupos.forEach(function (g) { sedesMapa = sedesMapa.concat(g.sedes); });
      TY.mapa.render($("mapa-canvas"), {
        entidades: sedesMapa,
        estado: est,
        onSelect: function (id) { location.hash = id; }
      });
    }
    $("intro-listado").textContent = kiosco ? t("page_intro_kiosk") : t("page_intro_tickets");
  }

  function dibujarSedesGrupo(est) {
    if (!grupoSel) return;
    var gNom = TY.i18n ? TY.i18n.entNombre(grupoSel) : grupoSel.nombre;
    var tipoNom = TY.i18n && TY.i18n.lang() === "en" ? grupoSel.tipoEn : grupoSel.tipo;
    U.poner($("sedes-titulo"), U.siglaHtml(grupoSel) +
      '<div><h2 id="sedes-nombre">' + U.esc(gNom) + "</h2>" +
      "<p>" + U.esc(tipoNom) + " · " + U.esc(t("branches_count", { n: grupoSel.sedes.length })) + "</p></div>");
    $("sedes-intro").textContent = t("choose_branch_sub");
    U.poner($("lista-sedes-grupo"), grupoSel.sedes.map(function (sede) {
      return tarjetaSedeHtml(sede, est, true);
    }).join(""));
  }

  // ---------- Vista de una entidad ----------
  function dibujarTablero(fila) {
    var u = fila.ultimoLlamado;
    var srvNom = u ? (TY.i18n ? TY.i18n.srvNombre(ent, u.servicio) : TY.servicio(ent, u.servicio).nombre) : "";
    var llamando = '<div class="llamando"><small>' + U.esc(t("calling_now")) + '</small><span class="codigo">' + (u ? u.codigo : "---") + '</span><span class="destino">' +
      (u ? t("module_n", { n: u.modulo }) + " · " + U.esc(srvNom) : U.esc(t("no_calls_yet"))) + "</span></div>";
    var mods = '<div class="modulos-mini">' + fila.modulos.map(function (m) {
      var s = TY.i18n ? TY.i18n.srvNombre(ent, m.servicios[0]) : TY.servicio(ent, m.servicios[0]).nombre;
      var estTxt = m.estado === "pausa" ? t("status_paused") : m.estado === "cerrado" ? t("status_closed") : m.turno ? t("status_serving") : t("status_free");
      return '<div class="modulo-mini"><small>' + U.esc(t("module_n", { n: m.numero })) + " · " + U.esc(s) + "</small><b>" + (m.turno && m.estado === "disponible" ? m.turno : U.esc(estTxt)) + "</b>" + (m.turno ? "<small>" + U.esc(estTxt) + "</small>" : "") + "</div>";
    }).join("") + "</div>";
    U.poner($("tablero"), llamando + mods);
  }

  function htmlHoras(fila, letra, now, sel, nombreServicio) {
    var lista = A.listar(fila, letra, now).filter(function (x) { return x.ok || x.motivo === "llena"; });
    var hay = lista.some(function (x) { return x.ok; });
    var h = "<fieldset><legend>" + U.esc(t("hours_for_service", { service: nombreServicio })) + "</legend>";
    if (!hay) return h + '<p class="horas-nota">' + U.esc(t("no_hours_today", { abre: U.hora(fila.horario.abre), cierra: U.hora(fila.horario.cierra) })) + "</p></fieldset>";
    [[t("morning"), function (x) { return new Date(x.inicio).getHours() < 12; }], [t("afternoon"), function (x) { return new Date(x.inicio).getHours() >= 12; }]].forEach(function (g) {
      var items = lista.filter(g[1]);
      if (!items.length) return;
      h += '<div class="horas-grupo"><h4>' + U.esc(g[0]) + '</h4><div class="horas">' + items.map(function (x) {
        var cupoTxt = x.ok ? (x.libres === 1 ? t("slot_one") : t("slot_many", { n: x.libres })) : t("slot_full");
        return '<label class="opcion"><input type="radio" name="hora" id="hora-' + x.inicio + '" value="' + x.inicio + '"' + (sel === x.inicio ? " checked" : "") + (x.ok ? "" : " disabled") + "><span><b>" + U.hora(x.inicio) + "</b><small>" + U.esc(cupoTxt) + "</small></span></label>";
      }).join("") + "</div></div>";
    });
    return h + '<p class="horas-nota suave">' + U.esc(t("hours_note")) + "</p></fieldset>";
  }

  function opcionRadio(nombre, id, valor, checked, titulo, detalle, disabled) {
    return '<label class="opcion"><input type="radio" name="' + nombre + '" id="' + id + '" value="' + valor + '"' + (checked ? " checked" : "") + (disabled ? " disabled" : "") + "><span>" + titulo + (detalle ? "<small>" + detalle + "</small>" : "") + "</span></label>";
  }

  function htmlVerificacionPref() {
    var docKey = {
      "discapacidad": "pref_verif_doc_discapacidad",
      "adulto-mayor": "pref_verif_doc_adulto",
      "embarazo": "pref_verif_doc_embarazo",
      "ninos-brazos": "pref_verif_doc_ninos"
    }[form.tipo] || "pref_verif_doc_discapacidad";

    var h = '<div class="verif-pref">' +
      '<div class="verif-pref-cabeza"><strong>' + U.esc(t("pref_verif_title")) + "</strong></div>" +
      '<p class="meta" style="margin:4px 0 8px">' + U.esc(t(docKey)) + "</p>" +
      '<div class="segmentos" role="tablist" style="margin-bottom:12px">' +
        '<button type="button" class="segmento" data-verif-tab="digital" aria-pressed="' + (form.verifModo === "digital") + '">' + U.esc(t("pref_verif_tab_digital")) + "</button>" +
        '<button type="button" class="segmento" data-verif-tab="archivo" aria-pressed="' + (form.verifModo === "archivo") + '">' + U.esc(t("pref_verif_tab_file")) + "</button>" +
        '<button type="button" class="segmento" data-verif-tab="recepcion" aria-pressed="' + (form.verifModo === "recepcion") + '">' + U.esc(t("pref_verif_tab_desk")) + "</button>" +
      "</div>";

    if (form.verifModo === "digital") {
      h += '<div class="campo" style="margin-bottom:8px"><label for="pref-ref">' + U.esc(t("pref_verif_input_label")) + '</label>' +
        '<div class="verif-fila">' +
          '<input type="text" id="pref-ref" value="' + U.esc(form.verifRef) + '" autocomplete="off" autocapitalize="characters" placeholder="' + U.esc(t("pref_verif_input_ph")) + '">' +
          '<button type="button" class="btn-sec btn-chico" id="btn-verif-check">' + U.esc(t("pref_verif_btn_check")) + "</button>" +
          '<button type="button" class="btn-texto btn-chico" id="btn-verif-demo">' + U.esc(t("pref_verif_btn_demo")) + "</button>" +
        "</div></div>";
      if (form.verifError) h += '<p class="error-campo" role="alert">' + U.esc(form.verifError) + "</p>";
      if (form.verifEstado === "verificado") h += '<p class="verif-ok" role="status">' + U.icono("check") + U.esc(t("pref_verif_ok_digital", { ref: form.verifRef })) + "</p>";
    } else if (form.verifModo === "archivo") {
      h += '<div class="campo" style="margin-bottom:8px"><label for="pref-archivo">' + U.esc(t("pref_verif_file_label")) + '</label>' +
        '<input type="file" id="pref-archivo" accept="image/*,.pdf"></div>';
      if (form.verifEstado === "soporte-adjunto" && form.verifArchivo) {
        h += '<p class="verif-ok" role="status">' + U.icono("check") + U.esc(t("pref_verif_ok_file", { file: form.verifArchivo })) + "</p>";
      }
    } else {
      h += '<label class="casilla"><input type="checkbox" id="pref-ack"' + (form.verifAck ? " checked" : "") + ">" + U.esc(t("pref_verif_desk_check")) + "</label>";
    }

    h += '<p class="meta" style="margin:8px 0 0">' + U.esc(t("pref_verif_demo_note")) + "</p></div>";
    return h;
  }

  function htmlForm(est, now) {
    var fila = filaDe(est), h = '<form id="form-turno" class="panel" novalidate>';
    h += "<fieldset><legend>" + U.esc(t("step1_q")) + '</legend><div class="opciones">' + ent.servicios.map(function (s) {
      var n = Q.enOrden(fila, [s.letra], now, false).length, mods = Q.modulosActivos(fila, s.letra).length;
      var sNom = TY.i18n ? TY.i18n.srvNombre(ent, s.letra) : s.nombre;
      var det = mods ? U.personas(n) + " · ~" + Math.max(1, Math.round(n * Q.promedio(fila, s.letra) / mods)) + " min" : t("no_active_module");
      return opcionRadio("servicio", "srv-" + s.letra, s.letra, form.servicio === s.letra, U.esc(sNom), U.esc(det));
    }).join("") + "</div></fieldset>";

    h += "<fieldset><legend>" + U.esc(t("step2_q")) + '</legend><label class="casilla"><input type="checkbox" id="pref"' + (form.pref ? " checked" : "") + ">" + U.esc(t("step2_check")) + "</label>";
    if (form.pref) {
      h += '<div class="pref-tipos opciones" role="radiogroup" aria-label="' + U.esc(t("step2_reason")) + '">' + Object.keys(TY.PREFERENCIAL).map(function (k) {
        var pNom = TY.i18n ? TY.i18n.prefNombre(k) : TY.PREFERENCIAL[k];
        return opcionRadio("tipo", "tipo-" + k, k, form.tipo === k, U.esc(pNom));
      }).join("") + "</div>";
      if (form.tipo) h += htmlVerificacionPref();
    }
    h += "</fieldset>";

    var verifLista = !form.pref || (form.verifEstado === "verificado" || form.verifEstado === "soporte-adjunto" || form.verifEstado === "pendiente-recepcion");
    var falta = null;
    if (!form.servicio) falta = t("missing_service");
    else if (form.pref && !form.tipo) falta = t("missing_pref");
    else if (form.pref && !verifLista) falta = t("pref_verif_missing");

    if (!kiosco) {
      h += "<fieldset><legend>" + U.esc(t("step3_q")) + '</legend><div class="opciones">' +
        opcionRadio("cuando", "cuando-ahora", "ahora", form.cuando === "ahora", U.esc(t("when_now")), U.esc(t("when_now_desc"))) +
        opcionRadio("cuando", "cuando-hora", "hora", form.cuando === "hora", U.esc(t("when_slot")), U.esc(t("when_slot_desc"))) + "</div></fieldset>";
      if (form.cuando === "hora") {
        if (form.servicio) {
          var ok = A.ofrecible(fila, form.servicio, form.inicio, now).ok;
          if (form.inicio && !ok) { form.inicio = null; U.avisar(t("missing_slot")); }
          h += htmlHoras(fila, form.servicio, now, form.inicio, TY.i18n ? TY.i18n.srvNombre(ent, form.servicio) : TY.servicio(ent, form.servicio).nombre);
        } else h += '<p class="suave">' + U.esc(t("pick_service_first")) + "</p>";
        if (!falta && !form.inicio) falta = t("missing_slot");
      }

      h += '<details id="datos-opcionales" class="datos-opcionales"' + (form.opcionalesAbierto ? " open" : "") + '>' +
        "<summary>" + U.esc(t("citizen_optional_legend")) + "</summary>" +
        '<div class="datos-opcionales-cuerpo">' +
          '<div class="campo" style="margin:0"><label for="ciu-nombre">' + U.esc(t("citizen_name_label")) + '</label><input type="text" id="ciu-nombre" value="' + U.esc(form.nombre) + '" placeholder="' + U.esc(t("citizen_name_placeholder")) + '"></div>' +
          '<div class="campo" style="margin:0"><label for="ciu-doc">' + U.esc(t("citizen_doc_label")) + '</label><input type="text" id="ciu-doc" value="' + U.esc(form.doc) + '" placeholder="' + U.esc(t("citizen_doc_placeholder")) + '"></div>' +
        "</div>" +
        '<p class="meta" style="margin:8px 0 0">' + U.esc(t("citizen_privacy_note")) + "</p>" +
      "</details>";
    }

    if (!TY.comandos.dentroDeHorario(fila, now) && (kiosco || form.cuando === "ahora")) falta = t("closed_now", { abre: U.hora(fila.horario.abre), cierra: U.hora(fila.horario.cierra) });
    // Con servidor, el kiosco lo abre un funcionario en el equipo de recepción
    if (kiosco && S.remoto && !S.sesion()) falta = t("kiosk_needs_login");
    var texto = kiosco ? t("btn_submit_kiosk") : form.cuando === "hora" ? (form.inicio ? t("btn_submit_slot", { hora: U.hora(form.inicio) }) : t("btn_submit_slot_empty")) : t("btn_submit_now");
    h += '<button type="submit" class="btn btn-grande btn-bloque"' + (falta ? " disabled" : "") + ">" + U.esc(texto) + "</button>";
    h += '<p class="suave" id="falta" style="margin:8px 0 0">' + U.esc(falta || "") + "</p></form>";
    return h;
  }

  function datosTicket(tr, e) {
    if (e.modulos === 0) return '<p class="estado-turno">' + U.esc(t("no_active_module")) + "</p>";
    return '<div class="datos"><div class="dato"><b>' + e.delante + "</b><span>" + U.esc(e.delante === 1 ? t("ahead_one") : t("ahead_many")) + '</span></div><div class="dato"><b>' +
      (e.minutos === 0 ? "0" : e.minutos) + "</b><span>" + U.esc(e.minutos === 0 ? t("wait_now") : t("wait_approx")) + "</span></div></div>";
  }

  function htmlCheckin(tr, now) {
    var abre = tr.estado === "agendado" ? tr.cita.inicio - C.CHECKIN_ABRE * MIN : 0;
    if (now < abre) return '<div class="checkin"><p class="suave" style="margin:0">' + t("checkin_opens_at", { hora: "<b>" + U.hora(abre) + "</b>" }) + "</p></div>";
    return '<form class="checkin" data-form="checkin" novalidate><label for="cod-sala">' + U.esc(t("room_code_label")) + '</label><div class="checkin-fila">' +
      '<input type="text" id="cod-sala" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="0000" aria-describedby="ayuda-sala' + (errorCheckin ? " error-sala" : "") + '">' +
      '<button type="submit" class="btn">' + U.esc(t("checkin_btn")) + '</button></div><p class="meta" id="ayuda-sala" style="margin:6px 0 0">' + U.esc(t("room_code_help")) + "</p>" +
      (errorCheckin ? '<p class="error-campo" id="error-sala" role="alert">' + U.esc(errorCheckin) + "</p>" : "") + "</form>";
  }

  function htmlProgresoTicket(tr) {
    var idx = tr.estado === "atendido" ? 3 : tr.estado === "llamado" ? 2 : tr.estado === "en-sala" ? 1 : 0;
    var pasos = [t("step_requested"), t("step_in_room"), t("step_called"), t("step_done")];
    return '<div class="pasos-ticket" aria-label="Progreso">' + pasos.map(function (p, i) {
      var cls = i < idx ? "paso-t hecho" : i === idx ? "paso-t actual" : "paso-t";
      return '<div class="' + cls + '">' + U.esc(p) + "</div>";
    }).join("") + "</div>";
  }

  function htmlTicket(est, tr, now) {
    var fila = filaDe(est);
    var servicio = TY.i18n ? TY.i18n.srvNombre(ent, tr.servicio) : TY.servicio(ent, tr.servicio).nombre;
    var eNom = TY.i18n ? TY.i18n.entNombre(ent) : ent.nombre;
    var e = activo(tr) ? Q.eta(fila, tr, now) : null;

    var h = '<div class="ticket"><div class="ticket-cabeza">' +
      '<div class="ticket-cabeza-izq">' + U.siglaHtml(ent) +
        '<div><span class="ticket-cabeza-ent">' + U.esc(eNom) + '</span><span class="ticket-servicio">' + U.esc(servicio) + "</span></div>" +
      "</div>" +
      '<h3 style="margin:0;color:#fff" tabindex="-1" id="ticket-titulo"><span class="solo-lector">Turno </span><span class="ticket-codigo">' + tr.codigo + "</span></h3>" +
    '</div><div class="ticket-perforacion" aria-hidden="true"></div><div class="ticket-cuerpo">';

    h += htmlProgresoTicket(tr);
    h += '<div class="etiquetas">' + U.etiquetas(tr) + "</div>";
    if (tr.ciudadano && tr.ciudadano.nombre) {
      h += '<p class="meta" style="margin:0 0 12px">' + U.esc(tr.ciudadano.nombre) + (tr.ciudadano.docMask ? " · " + U.esc(tr.ciudadano.docMask) : "") + "</p>";
    }

    var puedeCambiar = tr.estado === "agendado" && now <= tr.cita.inicio - C.CORTE_CAMBIOS * MIN;
    if (tr.estado === "llamado") {
      h += '<p class="estado-turno estado-llamado">' + U.esc(t("state_called", { mod: tr.modulo })) + "</p>";
    } else if (tr.estado === "en-sala") {
      h += '<p class="estado-turno">' + U.esc(t("state_in_room")) + "</p>" + datosTicket(tr, e);
      if (tr.cita && !tr.tarde && now < tr.cita.inicio - C.ADELANTO_LLAMADO * MIN) {
        h += '<p class="suave" style="text-align:center">' + U.esc(t("state_your_hour", { hora: U.hora(tr.cita.inicio) })) + "</p>";
      }
    } else if (tr.estado === "en-camino") {
      h += '<p class="estado-turno">' + U.esc(t("state_on_way")) + "</p>" + datosTicket(tr, e) +
        '<p class="meta" style="text-align:center">' + U.esc(t("state_expires", { hora: U.hora(tr.pedido + C.VENCE_CAMINO) })) + "</p>" + htmlCheckin(tr, now);
    } else if (tr.estado === "agendado") {
      h += '<p class="estado-turno">' + U.esc(t("state_booked", { hora: U.hora(tr.cita.inicio) })) + "</p>" +
        (e && e.estimada ? '<p class="suave" style="text-align:center">' + U.esc(t("state_est_time", { hora: U.hora(e.estimada) })) + "</p>" : "") + htmlCheckin(tr, now);
    } else {
      var fin = { atendido: t("end_done"), ausente: t("end_absent"), cancelado: t("end_cancelled"), "no-llego": t("end_expired") }[tr.estado];
      h += '<p class="estado-turno">' + U.esc(fin) + "</p>";
    }

    // Código QR escaneable
    h += '<div class="ticket-qr">' +
      U.qrSvg("TURNOYA:" + ent.id + ":" + tr.codigo, t("qr_caption", { code: tr.codigo })) +
      '<div class="ticket-qr-info"><strong>' + U.esc(t("qr_caption", { code: tr.codigo })) + "</strong>" +
      '<span>' + U.esc(ent.direccion) + "</span></div>" +
    "</div>";

    // Acciones del pase
    h += '<div class="ticket-acciones">';
    if (reprog === tr.codigo) {
      h += '<p class="suave" style="width:100%;text-align:center;margin:0">' + U.esc(t("reprog_hint")) + "</p>";
    } else {
      h += '<button type="button" class="btn-sec btn-chico" data-accion="copiar" data-icono="copiar">' + U.icono("copiar") + U.esc(t("btn_copy_code")) + "</button>";
      h += '<button type="button" class="btn-sec btn-chico" data-accion="imprimir">' + U.icono("imprimir") + U.esc(t("btn_print")) + "</button>";
      if (tr.cita && activo(tr)) {
        h += '<button type="button" class="btn-sec btn-chico" data-accion="ics">' + U.icono("calendarioMas") + U.esc(t("btn_ics")) + "</button>";
      }
      if (activo(tr) && !kiosco) {
        if (puedeCambiar && tr.cita.reprog < C.MAX_REPROG) h += '<button type="button" class="btn-sec btn-chico" data-accion="reprogramar">' + U.esc(t("btn_reschedule")) + "</button>";
        if (tr.estado === "llamado") { /* no cancelable */ }
        else if (tr.estado === "agendado" && !puedeCambiar) h += '<p class="meta" style="width:100%;text-align:center;margin:4px 0 0">' + U.esc(t("cutoff_note", { min: C.CORTE_CAMBIOS })) + "</p>";
        else if (confirmarCancelar === tr.codigo) h += '<button type="button" class="btn btn-chico btn-peligro" data-accion="cancelar-si">' + U.esc(t("btn_cancel_yes")) + '</button><button type="button" class="btn-texto btn-chico" data-accion="cancelar-no">' + U.esc(t("btn_cancel_no")) + "</button>";
        else h += '<button type="button" class="btn-sec btn-chico btn-peligro" data-accion="cancelar">' + U.esc(t("btn_cancel")) + "</button>";
      } else if (kiosco || !activo(tr)) {
        h += '<button type="button" class="btn btn-chico" data-accion="listo">' + U.esc(kiosco ? t("btn_ready") : t("btn_another")) + "</button>";
      }
    }
    h += "</div>";

    // Calificación post-atención
    if (tr.estado === "atendido") {
      if (tr.calificacion) {
        h += '<div class="calificacion"><p class="suave" style="margin:0">' + U.esc(t("rate_thanks", { stars: tr.calificacion.estrellas })) + "</p></div>";
      } else {
        h += '<form class="calificacion" id="form-calificar" novalidate>' +
          "<h4>" + U.esc(t("rate_title")) + "</h4>" +
          '<p class="meta" style="margin:0">' + U.esc(t("rate_sub")) + "</p>" +
          '<div class="estrellas-fila" role="group" aria-label="Calificación">' +
          [1, 2, 3, 4, 5].map(function (n) {
            return '<button type="button" class="estrella-btn" data-estrella="' + n + '" aria-pressed="' + (n <= estrellasSel) + '" aria-label="' + n + '">' + U.icono("estrella") + "</button>";
          }).join("") +
          "</div>" +
          '<div class="campo" style="margin-bottom:8px"><input type="text" id="calif-comentario" placeholder="' + U.esc(t("rate_comment_ph")) + '"></div>' +
          '<button type="submit" class="btn btn-chico">' + U.esc(t("rate_submit")) + "</button>" +
        "</form>";
      }
    }

    h += "</div></div>";
    if (reprog === tr.codigo) {
      h += '<form id="form-reprog" class="panel" style="margin-top:16px" novalidate>' + htmlHoras(fila, tr.cita.servicio, now, form.inicio, servicio) +
        '<div class="ticket-acciones"><button type="submit" class="btn"' + (form.inicio ? "" : " disabled") + ">" + U.esc(t("reprog_confirm")) + '</button><button type="button" class="btn-texto" data-accion="reprog-no">' + U.esc(t("reprog_keep")) + "</button></div></form>";
    }
    return h;
  }

  function htmlAcompanante(est, tr, now) {
    var fila = filaDe(est);
    var srvNom = TY.i18n ? TY.i18n.srvNombre(ent, tr.servicio) : TY.servicio(ent, tr.servicio).nombre;
    var modsSrv = fila.modulos.filter(function (m) { return m.servicios.indexOf(tr.servicio) >= 0; });
    var orden = Q.enOrden(fila, [tr.servicio], now, false);

    // 1. Seguimiento de la fila en vivo
    var modHtml = modsSrv.map(function (m) {
      var act = m.turno ? fila.turnos[m.turno] : null;
      var estTxt = m.estado === "pausa" ? t("status_paused") : m.estado === "cerrado" ? t("status_closed") : act ? act.codigo : t("status_free");
      return '<div class="acompanante-mod"><span>' + U.esc(t("module_n", { n: m.numero })) + '</span><b class="mono">' + U.esc(estTxt) + "</b></div>";
    }).join("");

    var listaHtml = orden.length
      ? '<ul class="fila-seguimiento">' + orden.slice(0, 6).map(function (item, idx) {
          var esMio = item.codigo === tr.codigo;
          return '<li class="fila-item' + (esMio ? " fila-item-mio" : "") + '">' +
            '<span class="mono">' + (idx + 1) + ". <b>" + item.codigo + "</b></span>" +
            '<span class="etiquetas" style="margin:0">' + (esMio ? '<span class="etiqueta etiqueta-presencial">' + U.esc(t("companion_you")) + "</span>" : "") + U.etiquetas(item, true) + "</span>" +
            '<span class="meta">' + U.esc(U.haceTxt(item.elegibleDesde, now)) + "</span></li>";
        }).join("") + "</ul>"
      : '<p class="suave" style="margin:0">' + U.esc(t("companion_empty_queue")) + "</p>";

    var cardCola = '<section class="panel">' +
      "<h3>" + U.esc(t("companion_queue_title")) + "</h3>" +
      '<p class="meta" style="margin:-4px 0 12px">' + U.esc(t("companion_serving_now", { srv: srvNom })) + "</p>" +
      '<div class="acompanante-mods">' + modHtml + "</div>" +
      '<h4 style="margin:14px 0 8px;color:var(--texto-secundario)">' + U.esc(t("companion_ahead_list", { n: orden.length })) + "</h4>" +
      listaHtml +
    "</section>";

    // 2. Historial de eventos del turno
    var evLabels = {
      "pedido": t("step_requested"),
      "check-in": t("step_in_room"),
      "llamado": t("step_called"),
      "rellamado": t("admin_recall"),
      "atendido": t("step_done"),
      "ausente": t("admin_absent"),
      "reactivado": t("admin_reactivate"),
      "cancelado": t("end_cancelled"),
      "reprogramado": t("btn_reschedule"),
      "prioridad-validada": t("pref_badge_verified"),
      "prioridad-revocada": t("admin_revoke_pref")
    };
    var histHtml = '<ul class="linea-tiempo">' + (tr.historial || []).map(function (ev) {
      return '<li><span class="mono meta">' + U.hora(ev.t) + "</span><span>" + U.esc(evLabels[ev.e] || ev.e) + "</span></li>";
    }).join("") + "</ul>";
    var cardHist = '<section class="panel"><h3>' + U.esc(t("companion_timeline_title")) + "</h3>" + histHtml + "</section>";

    // 3. Información para la visita
    var dist = TY.mapa ? TY.mapa.textoDistancia(ent) : "";
    var dirUrl = TY.mapa ? TY.mapa.urlIndicaciones(ent) : "#";
    var warnPref = tr.preferencial && tr.verificacion && tr.verificacion.estado === "pendiente-recepcion"
      ? '<p class="etiqueta etiqueta-pref" style="margin-top:8px">' + U.esc(t("companion_pending_warn")) + "</p>" : "";
    var climaSede = climaPorCiudad[ent.ciudadId || "tulua"];
    var tipClima = "";
    if (TY.apis && climaSede) {
      var ic = TY.apis.interpretarClima(climaSede.code, climaSede.temp, climaSede.precip, TY.i18n ? TY.i18n.lang() : "es", ent.ciudad);
      tipClima = '<p class="meta" style="margin:6px 0 0">' + U.esc(t("weather_city_now", { city: ent.ciudad || "Tuluá" }) + ": " + ic.texto) + "</p>";
      if (ic.lluvia) tipClima += '<p class="etiqueta etiqueta-estado" style="margin-top:8px">' + U.esc(ic.recomendacion) + "</p>";
    }
    var cardSede = '<section class="panel"><h3>' + U.esc(t("companion_venue_title")) + "</h3>" +
      '<p style="margin:0 0 4px"><strong>' + U.esc(ent.direccion) + (ent.ciudad ? " · " + U.esc(ent.ciudad) : "") + "</strong>" + (dist ? " · " + U.esc(dist) : "") + "</p>" +
      '<p class="meta" style="margin:0 0 8px">' + U.esc(t("open_hours", { abre: U.hora(fila.horario.abre), cierra: U.hora(fila.horario.cierra) })) +
      ' · <a href="' + dirUrl + '" target="_blank" rel="noopener noreferrer">' + U.esc(t("directions")) + "</a></p>" +
      warnPref + tipClima +
    "</section>";

    return '<div class="acompanante">' + cardCola + cardHist + cardSede + "</div>";
  }

  function htmlResumenVacio(fila, now) {
    var filas = ent.servicios.map(function (s) {
      var n = Q.enOrden(fila, [s.letra], now, false).length;
      var mods = Q.modulosActivos(fila, s.letra).length;
      var sNom = TY.i18n ? TY.i18n.srvNombre(ent, s.letra) : s.nombre;
      var mins = mods ? (n === 0 ? "0 min" : "~" + Math.max(1, Math.round(n * Q.promedio(fila, s.letra) / mods)) + " min") : "—";
      return "<tr><td><b>" + U.esc(sNom) + '</b></td><td class="mono">' + n + '</td><td class="mono">' + mins + "</td></tr>";
    }).join("");
    return '<div class="vacio">' + U.icono("ticket") + "<p><strong>" + U.esc(t("no_ticket_here")) + "</strong></p><p>" + U.esc(kiosco ? t("no_ticket_kiosk") : t("no_ticket_virtual")) + "</p></div>" +
      '<section class="panel" style="margin-top:16px"><h3 style="margin-bottom:8px">' + U.esc(t("empty_services_summary")) + '</h3><div class="tabla-caja"><table class="tabla"><thead><tr><th>' +
      U.esc(t("admin_col_service")) + '</th><th>' + U.esc(t("admin_col_room")) + '</th><th>' + U.esc(t("admin_col_wait")) + '</th></tr></thead><tbody>' + filas + "</tbody></table></div></section>";
  }

  function dibujarEntidad(est, desdeTick) {
    var now = Date.now(), fila = filaDe(est);
    var eNom = TY.i18n ? TY.i18n.entNombre(ent) : ent.nombre;
    var eSede = TY.i18n ? TY.i18n.entSede(ent) : ent.sede;
    var dirUrl = TY.mapa ? TY.mapa.urlIndicaciones(ent) : "#";
    U.poner($("ent-titulo"), U.siglaHtml(ent) +
      '<div><h2 id="ent-nombre">' + U.esc(eNom) + (ent.ciudad ? ' <span class="entidad-ciudad">' + U.esc(ent.ciudad) + "</span>" : "") + "</h2>" +
      "<p>" + U.esc(eSede) + " · " + U.esc(ent.direccion) + " · " + U.esc(t("open_hours", { abre: U.hora(fila.horario.abre), cierra: U.hora(fila.horario.cierra) })) +
      ' · <a href="' + dirUrl + '" target="_blank" rel="noopener noreferrer">' + U.esc(t("directions")) + "</a></p></div>");
    var sedesBox = $("ent-sedes");
    if (sedesBox && TY.sedesDe) {
      var sedes = TY.sedesDe(ent.grupo);
      sedesBox.hidden = sedes.length <= 1;
      if (sedes.length > 1) {
        U.poner(sedesBox, '<span class="sedes-selector-lbl">' + U.esc(t("other_branches")) + ":</span>" + sedes.map(function (sd) {
          return '<button type="button" class="sede-chip" data-ent="' + sd.id + '"' + (sd.id === ent.id ? ' aria-current="true"' : "") + ">" + U.esc(sd.ciudad) + "</button>";
        }).join(""));
      }
    }
    dibujarTablero(fila);
    var tr = kiosco ? (ticketKiosco ? fila.turnos[ticketKiosco] : null) : miTurno(est, ent.id);
    if (kiosco && ticketKiosco && !tr) ticketKiosco = null;
    var mostrarForm = kiosco ? !tr : !(tr && activo(tr));
    var zonaForm = $("zona-form");
    var actEl = document.activeElement;
    var escribiendoEnForm = desdeTick && mostrarForm && zonaForm && actEl && zonaForm.contains(actEl) &&
      (actEl.id === "ciu-nombre" || actEl.id === "ciu-doc" || actEl.id === "pref-ref");
    if (!escribiendoEnForm) {
      U.poner(zonaForm, mostrarForm ? htmlForm(est, now) : htmlAcompanante(est, tr, now));
    }
    var zona = $("zona-turno");
    if (tr) U.poner(zona, htmlTicket(est, tr, now));
    else U.poner(zona, htmlResumenVacio(fila, now));
    $("banner-kiosco").hidden = !kiosco;
    if (kiosco) $("kiosco-codigo").textContent = S.codigoSala(now, 0);
  }

  // ---------- Modal Perfil Ciudadano ----------
  function dibujarPerfilModal() {
    var cont = $("perfil-contenido");
    if (!cont || !SEG) return;
    var ciu = S.ciudadano();
    if (ciu) {
      var opcionesPref = '<option value="">' + U.esc(t("profile_none")) + "</option>" + Object.keys(TY.PREFERENCIAL).map(function (k) {
        var pNom = TY.i18n ? TY.i18n.prefNombre(k) : TY.PREFERENCIAL[k];
        return '<option value="' + k + '"' + (ciu.preferencial === k ? " selected" : "") + ">" + U.esc(pNom) + "</option>";
      }).join("");
      cont.innerHTML =
        '<p style="margin-bottom:4px"><strong>' + U.esc(ciu.nombre) + "</strong></p>" +
        '<p class="meta" style="margin-bottom:16px">' + U.esc(ciu.correo) + (ciu.documentoMask ? " · " + U.esc(ciu.documentoMask) : "") + "</p>" +
        '<form id="form-perfil-pref" novalidate>' +
          '<div class="campo"><label for="prof-pref">' + U.esc(t("profile_pref_default")) + '</label><select id="prof-pref">' + opcionesPref + "</select></div>" +
          '<div class="ticket-acciones" style="justify-content:flex-start">' +
            '<button type="submit" class="btn btn-chico">' + U.esc(t("profile_saved").replace(".", "")) + "</button>" +
            '<button type="button" class="btn-sec btn-chico" id="btn-logout-perfil">' + U.esc(t("profile_btn_logout")) + "</button>" +
          "</div>" +
        "</form>";
      return;
    }

    cont.innerHTML =
      '<p class="suave">' + U.esc(t("profile_sub")) + "</p>" +
      '<div class="segmentos" style="margin-bottom:16px">' +
        '<button type="button" class="segmento" data-ptab="login" aria-pressed="' + (perfilTab === "login") + '">' + U.esc(t("profile_login_tab")) + "</button>" +
        '<button type="button" class="segmento" data-ptab="reg" aria-pressed="' + (perfilTab === "reg") + '">' + U.esc(t("profile_reg_tab")) + "</button>" +
      "</div>" +
      (perfilTab === "login"
        ? '<form id="form-perfil-login" novalidate>' +
            '<div class="campo"><label for="pl-correo">' + U.esc(t("profile_email")) + '</label><input type="email" id="pl-correo"></div>' +
            '<div class="campo"><label for="pl-clave">' + U.esc(t("profile_pass")) + '</label><input type="password" id="pl-clave"></div>' +
            (errorPerfil ? '<p class="error-campo" role="alert">' + U.esc(errorPerfil) + "</p>" : "") +
            '<button type="submit" class="btn btn-bloque">' + U.esc(t("profile_btn_login")) + "</button>" +
          "</form>"
        : '<form id="form-perfil-reg" novalidate>' +
            '<div class="campo"><label for="pr-nombre">' + U.esc(t("profile_name")) + '</label><input type="text" id="pr-nombre"></div>' +
            '<div class="campo"><label for="pr-doc">' + U.esc(t("profile_doc")) + '</label><input type="text" id="pr-doc"></div>' +
            '<div class="campo"><label for="pr-correo">' + U.esc(t("profile_email")) + '</label><input type="email" id="pr-correo"></div>' +
            '<div class="campo"><label for="pr-clave">' + U.esc(t("profile_pass")) + '</label><input type="password" id="pr-clave"></div>' +
            (errorPerfil ? '<p class="error-campo" role="alert">' + U.esc(errorPerfil) + "</p>" : "") +
            '<button type="submit" class="btn btn-bloque">' + U.esc(t("profile_btn_reg")) + "</button>" +
          "</form>");
  }

  function dibujar(desdeTick) {
    var est = S.estado();
    actualizarBarraSuperior();
    avisos(est);
    dibujarMis(est);
    $("vista-listado").hidden = !!(ent || grupoSel);
    $("vista-sedes").hidden = !(grupoSel && !ent);
    $("vista-entidad").hidden = !ent;
    if (ent) dibujarEntidad(est, desdeTick);
    else if (grupoSel) dibujarSedesGrupo(est);
    else dibujarListado(est);
  }

  // ---------- Acciones ----------
  function datosCiudadanoForm() {
    var ciu = S.ciudadano();
    var nomEl = $("ciu-nombre"), docEl = $("ciu-doc");
    var nom = nomEl ? SEG.sanitizar(nomEl.value) : (ciu ? ciu.nombre : "");
    var doc = docEl ? SEG.sanitizar(docEl.value) : "";
    var mask = doc ? SEG.enmascararDocumento(doc) : (ciu ? ciu.documentoMask : "");
    if (!nom && !mask) return null;
    return { nombre: nom || (ciu ? ciu.nombre : ""), docMask: mask };
  }

  function verificacionForm() {
    if (!form.pref) return null;
    return {
      estado: form.verifEstado || "pendiente-recepcion",
      metodo: form.verifModo,
      ref: form.verifModo === "digital" ? SEG.sanitizar(form.verifRef) : "",
      archivo: form.verifModo === "archivo" ? form.verifArchivo : ""
    };
  }

  var enviando = false;
  function pedirTurno() {
    var pref = form.pref ? form.tipo : null;
    var verifOk = !form.pref || (form.verifEstado === "verificado" || form.verifEstado === "soporte-adjunto" || form.verifEstado === "pendiente-recepcion");
    if (enviando || !form.servicio || (form.pref && (!form.tipo || !verifOk))) return;
    var args = { servicio: form.servicio, preferencial: pref, ciudadano: kiosco ? null : datosCiudadanoForm(), verificacion: verificacionForm() };
    var nombre = kiosco ? "pedirPresencial" : form.cuando === "hora" ? "reservarCita" : "pedirVirtual";
    if (nombre === "reservarCita") args.inicio = form.inicio;
    ticketBuscado = null;
    enviando = true;
    orden(nombre, args, { recordar: !kiosco }).then(function (r) {
      enviando = false;
      if (!r.ok) { U.avisar(te(r.error)); if (nombre === "reservarCita") form.inicio = null; dibujar(); return; }
      var cod = r.turno.codigo;
      if (kiosco) { ticketKiosco = cod; U.avisar(cod); }
      else U.avisar(cod + " · " + (nombre === "reservarCita" ? U.hora(r.turno.cita.inicio) : t("state_on_way")));
      form = VACIO();
      dibujar();
      if (!kiosco && TY.notificaciones) TY.notificaciones.sincronizar();
      var tt = $("ticket-titulo"); if (tt) tt.focus();
    });
  }

  function confirmarLlegada(codigoSala) {
    var tr = miTurno(S.estado(), ent.id);
    orden("checkIn", { codigo: tr.codigo, codigoSala: codigoSala }).then(function (r) {
      if (!r.ok) errorCheckin = r.abre ? t("checkin_opens_at", { hora: U.hora(r.abre) }) : te(r.error);
      else { errorCheckin = null; U.avisar(t("checkin_ok")); }
      dibujar();
    });
  }

  function buscarPorCodigo(cod) {
    var limpio = String(cod || "").trim().toUpperCase();
    if (!limpio) return;
    var enc = Q.buscarTurno(S.estado().entidades, limpio);
    if (!enc) { U.avisar(t("hero_lookup_not_found", { code: limpio })); return; }
    ticketBuscado = { entidad: enc.entidadId, codigo: enc.turno.codigo };
    location.hash = enc.entidadId;
    if (ent && ent.id === enc.entidadId) dibujar();
  }

  function prellenarPerfil() {
    var ciu = S.ciudadano();
    if (ciu) {
      form.nombre = ciu.nombre || "";
      if (ciu.preferencial) { form.pref = true; form.tipo = ciu.preferencial; }
    }
  }

  function cambiarRuta() {
    var raw = decodeURIComponent(location.hash.slice(1));
    var partes = raw.split("?");
    var id = partes[0];
    var qMatch = (location.search + "&" + (partes[1] || "")).match(/buscar=([^&]+)/);
    if (id.indexOf("elegir/") === 0 && TY.grupo) {
      grupoSel = TY.grupo(id.slice(7));
      ent = null;
    } else {
      ent = TY.entidad(id);
      grupoSel = null;
    }
    form = VACIO();
    prellenarPerfil();
    reprog = null; confirmarCancelar = null; errorCheckin = null; ticketKiosco = null;
    if (qMatch && ent) {
      var cod = decodeURIComponent(qMatch[1]).toUpperCase();
      var fila = S.estado().entidades[ent.id];
      if (fila && fila.turnos[cod]) ticketBuscado = { entidad: ent.id, codigo: cod };
    } else {
      ticketBuscado = null;
    }
    dibujar();
    actualizarClimaActivo();
    var foco = ent ? $("vista-entidad") : grupoSel ? $("vista-sedes") : $("titulo-listado");
    if (foco && document.readyState === "complete") foco.focus();
  }

  function cerrarPerfil() {
    errorPerfil = "";
    $("modal-perfil").hidden = true;
    prellenarPerfil();
    dibujar();
  }

  function eventos() {
    $("busqueda-ent").addEventListener("input", function (e) { busqueda = e.target.value; dibujar(); });
    $("vista-lista-btn").addEventListener("click", function () { vistaModo = "lista"; dibujar(); });
    $("vista-mapa-btn").addEventListener("click", function () { vistaModo = "mapa"; dibujar(); });

    $("btn-ubicar").addEventListener("click", function () {
      if (!TY.mapa) return;
      $("mapa-estado").textContent = t("map_locating");
      TY.mapa.ubicarUsuario(function (res) {
        $("mapa-estado").textContent = res.ok ? t("map_osm_note") : t("map_no_geo");
        dibujar();
      });
    });
    $("btn-centro-tulua").addEventListener("click", function () {
      if (!TY.mapa) return;
      TY.mapa.usarCentroTulua();
      $("mapa-estado").textContent = t("map_no_geo");
      dibujar();
    });

    $("btn-perfil").addEventListener("click", function () {
      errorPerfil = ""; dibujarPerfilModal(); $("modal-perfil").hidden = false;
    });
    $("cerrar-perfil").addEventListener("click", function () { $("modal-perfil").hidden = true; });
    $("modal-perfil").addEventListener("click", function (e) { if (e.target === $("modal-perfil")) $("modal-perfil").hidden = true; });

    $("btn-notif").addEventListener("click", function () {
      if (!TY.notificaciones) return;
      if (TY.notificaciones.activas()) {
        TY.notificaciones.desactivar();
        actualizarBarraSuperior();
      } else {
        TY.notificaciones.activar().then(function (r) {
          U.avisar(r.ok ? t("notif_enabled_msg") : t("notif_denied_msg"));
          actualizarBarraSuperior();
        });
      }
    });
    $("btn-notif-probar").addEventListener("click", function () {
      if (TY.notificaciones && !TY.notificaciones.probar()) U.avisar(t("notif_denied_msg"));
    });

    document.addEventListener("click", function (e) {
      var ptab = e.target.closest("[data-ptab]");
      if (ptab) { perfilTab = ptab.getAttribute("data-ptab"); errorPerfil = ""; dibujarPerfilModal(); return; }
      if (e.target.closest("#btn-logout-perfil")) { S.gestionarCiudadano("logout").then(function () { dibujarPerfilModal(); actualizarBarraSuperior(); }); return; }

      var estBtn = e.target.closest("[data-estrella]");
      if (estBtn) { estrellasSel = +estBtn.getAttribute("data-estrella"); dibujar(); return; }

      var vtab = e.target.closest("[data-verif-tab]");
      if (vtab) {
        form.verifModo = vtab.getAttribute("data-verif-tab");
        form.verifError = "";
        if (form.verifModo === "recepcion") form.verifEstado = form.verifAck ? "pendiente-recepcion" : null;
        else if (form.verifModo === "archivo") form.verifEstado = form.verifArchivo ? "soporte-adjunto" : null;
        else form.verifEstado = null;
        dibujar();
        return;
      }

      var b = e.target.closest("button");
      if (!b) return;
      if (b.id === "btn-verif-demo") {
        var demos = { "discapacidad": "RLCPD-4821", "adulto-mayor": "CC-1954-8821", "embarazo": "PRE-2026-310", "ninos-brazos": "REC-FAM-2090" };
        form.verifRef = demos[form.tipo] || "RLCPD-4821";
        form.verifEstado = "verificado";
        form.verifError = "";
        return dibujar();
      }
      if (b.id === "btn-verif-check") {
        var val = ($("pref-ref") ? $("pref-ref").value : form.verifRef).trim().toUpperCase();
        form.verifRef = val;
        if (!TY.comandos.referenciaValida(val)) {
          form.verifEstado = null;
          form.verifError = t("pref_verif_bad");
        } else {
          form.verifEstado = "verificado";
          form.verifError = "";
        }
        return dibujar();
      }
      if (b.dataset.grupo) { location.hash = "elegir/" + b.dataset.grupo; return; }
      if (b.dataset.ent) { location.hash = b.dataset.ent; return; }
      if (b.dataset.tipo) { filtro = b.dataset.tipo; return dibujar(); }
      if (b.id === "btn-volver-sedes") { location.hash = ""; return; }
      if (b.id === "btn-volver") { ticketBuscado = null; location.hash = ent && ent.grupo ? "elegir/" + ent.grupo : ""; return; }
      var acc = b.dataset.accion;
      if (!acc || !ent) return;
      var tr = kiosco ? (ticketKiosco ? filaDe(S.estado()).turnos[ticketKiosco] : null) : miTurno(S.estado(), ent.id);
      if (acc === "listo") {
        if (kiosco) ticketKiosco = null;
        else if (tr) quitarMis(ent.id, tr.codigo);
        ticketBuscado = null;
        form = VACIO(); prellenarPerfil();
      } else if (acc === "copiar" && tr) {
        U.copiarTexto(tr.codigo, t("code_copied", { code: tr.codigo }));
        return;
      } else if (acc === "imprimir") {
        window.print();
        return;
      } else if (acc === "ics" && tr) {
        U.descargarIcs(ent, tr);
        return;
      } else if (acc === "cancelar") confirmarCancelar = tr.codigo;
      else if (acc === "cancelar-no") confirmarCancelar = null;
      else if (acc === "cancelar-si") {
        confirmarCancelar = null;
        orden("cancelar", { codigo: tr.codigo }).then(function (r) { U.avisar(r.ok ? t("end_cancelled") : te(r.error)); dibujar(); });
      } else if (acc === "reprogramar") { reprog = tr.codigo; form.inicio = null; }
      else if (acc === "reprog-no") { reprog = null; form.inicio = null; }
      dibujar();
    });

    document.addEventListener("input", function (e) {
      var c = e.target;
      if (c.id === "pref-ref") form.verifRef = c.value;
      else if (c.id === "ciu-nombre") form.nombre = c.value;
      else if (c.id === "ciu-doc") form.doc = c.value;
    });

    document.addEventListener("toggle", function (e) {
      if (e.target && e.target.id === "datos-opcionales") form.opcionalesAbierto = e.target.open;
    }, true);

    document.addEventListener("change", function (e) {
      var c = e.target;
      if (c.name === "servicio") { form.servicio = c.value; form.inicio = null; }
      else if (c.id === "pref") {
        form.pref = c.checked;
        if (!c.checked) { form.tipo = null; form.verifEstado = null; form.verifRef = ""; form.verifArchivo = ""; form.verifAck = false; form.verifError = ""; }
      } else if (c.name === "tipo") {
        form.tipo = c.value;
        form.verifModo = c.value === "ninos-brazos" ? "recepcion" : "digital";
        form.verifEstado = null; form.verifRef = ""; form.verifArchivo = ""; form.verifAck = false; form.verifError = "";
      } else if (c.id === "pref-archivo") {
        var fObj = c.files && c.files[0];
        form.verifArchivo = fObj ? fObj.name : "";
        form.verifEstado = fObj ? "soporte-adjunto" : null;
        form.verifError = "";
      } else if (c.id === "pref-ack") {
        form.verifAck = c.checked;
        form.verifEstado = c.checked ? "pendiente-recepcion" : null;
        form.verifError = "";
      } else if (c.name === "cuando") { form.cuando = c.value; form.inicio = null; }
      else if (c.name === "hora") form.inicio = +c.value;
      else return;
      dibujar();
    });

    document.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target;
      if (f.id === "form-buscar-turnos") { buscarPorCodigo($("buscar-codigo-turnos").value); }
      else if (f.id === "form-turno") pedirTurno();
      else if (f.dataset.form === "checkin") confirmarLlegada($("cod-sala").value);
      else if (f.id === "form-reprog") {
        var tr = miTurno(S.estado(), ent.id), inicio = form.inicio;
        reprog = null; form.inicio = null;
        orden("reprogramar", { codigo: tr.codigo, inicio: inicio }).then(function (r) {
          U.avisar(r.ok ? U.hora(inicio) : te(r.error));
          dibujar();
        });
      } else if (f.id === "form-calificar") {
        var trc = miTurno(S.estado(), ent.id);
        var com = $("calif-comentario") ? $("calif-comentario").value : "";
        orden("calificar", { codigo: trc.codigo, estrellas: estrellasSel, comentario: com }).then(function (rc) {
          U.avisar(rc.ok ? t("rate_thanks", { stars: estrellasSel }) : te(rc.error));
          dibujar();
        });
      } else if (f.id === "form-perfil-login") {
        S.gestionarCiudadano("login", { correo: $("pl-correo").value, clave: $("pl-clave").value }).then(function (rl) {
          if (!rl.ok) { errorPerfil = t("profile_bad_creds"); dibujarPerfilModal(); return; }
          cerrarPerfil();
        });
      } else if (f.id === "form-perfil-reg") {
        S.gestionarCiudadano("registro", {
          nombre: $("pr-nombre").value, documento: $("pr-doc").value,
          correo: $("pr-correo").value, clave: $("pr-clave").value
        }).then(function (rr) {
          if (!rr.ok) { errorPerfil = te(rr.error); dibujarPerfilModal(); return; }
          cerrarPerfil();
        });
      } else if (f.id === "form-perfil-pref") {
        S.gestionarCiudadano("preferencia", { preferencial: $("prof-pref").value }).then(function () {
          U.avisar(t("profile_saved"));
          cerrarPerfil();
        });
      }
    });
    window.addEventListener("hashchange", cambiarRuta);
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (kiosco) document.title = t("nav_kiosk") + " | TurnoYa";
    if ($("barra-utilidades")) $("barra-utilidades").hidden = kiosco;
    S.listo(function () {
      U.reloj($("reloj"));
      eventos();
      cambiarRuta();
      S.suscribir(function () { dibujar(true); });
      if (TY.i18n) TY.i18n.onChange(dibujar);
    });
  });
})();
