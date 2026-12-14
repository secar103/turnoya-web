/* TurnoYa · Consola de funcionarios (admin.html)
   Autenticación SHA-256 con sal, bloqueo por fuerza bruta, 5 pestañas (Operación, Agenda,
   Métricas + gráfica SVG + exportación CSV, Usuarios y auditoría, Simulador). */
(function () {
  var C = TY.config, Q = TY.queue, A = TY.agenda, U = TY.ui, S = TY.store, SEG = TY.seguridad, MIN = C.MIN;

  var entId = null, tab = "operacion", mensajes = {}, confirmarReinicio = false;
  var franjaSrv = null;

  function $(id) { return document.getElementById(id); }
  function t(k, v) { return TY.i18n ? TY.i18n.t(k, v) : k; }
  function ent() { return TY.entidad(entId); }
  function nombreServicio(letra) { return TY.i18n ? TY.i18n.srvNombre(ent(), letra) : (TY.servicio(ent(), letra) ? TY.servicio(ent(), letra).nombre : letra); }
  function te(msg) { return TY.i18n && TY.i18n.error ? TY.i18n.error(msg) : msg; }
  function accion(nombre, args) {
    var a = { entidad: entId };
    for (var k in args) a[k] = args[k];
    return S.ejecutar(nombre, a);
  }

  // ---------- Operación ----------
  function dibujarMetricasOps(fila) {
    var m = Q.metricas(fila);
    var lang = TY.i18n ? TY.i18n.lang() : "es";
    var dato = [
      [m.enSala, lang === "en" ? "Waiting in room" : "En sala"],
      [m.enAtencion, lang === "en" ? "In service" : "En atención"],
      [m.atendidos, lang === "en" ? "Served today" : "Atendidos hoy"],
      [m.esperaMin == null ? "—" : Math.round(m.esperaMin) + " min", lang === "en" ? "Avg wait" : "Espera promedio"]
    ];
    U.poner($("adm-metricas"), dato.map(function (d) {
      return '<div class="metrica"><b>' + d[0] + "</b><span>" + U.esc(d[1]) + "</span></div>";
    }).join(""));
  }

  function htmlModulo(fila, mod, now) {
    var n = mod.numero, tr = mod.turno ? fila.turnos[mod.turno] : null;
    var esperando = Q.enOrden(fila, mod.servicios, now, true).length;
    var libre = mod.estado === "disponible" && !tr;
    var vivoCls = mod.estado === "disponible" ? "punto-vivo" : mod.estado === "pausa" ? "punto-vivo punto-pausa" : "punto-vivo punto-cerrado";
    var estTxt = mod.estado === "disponible" ? t("status_free") : mod.estado === "pausa" ? t("status_paused") : t("status_closed");

    var h = '<article class="modulo" data-estado="' + mod.estado + '" aria-labelledby="mod-t-' + n + '">';
    h += '<div class="modulo-cabeza"><div><h3 id="mod-t-' + n + '">' + U.esc(t("module_n", { n: n })) + "</h3><p>" + U.esc(mod.servicios.map(nombreServicio).join(", ")) + " · " + U.personas(esperando) + "</p></div>" +
      '<span class="' + vivoCls + '">' + U.esc(estTxt) + "</span></div>";

    h += '<div class="segmentos" role="group" aria-label="Estado">' +
      [["disponible", t("status_free")], ["pausa", t("status_paused")], ["cerrado", t("status_closed")]].map(function (e) {
        return '<button type="button" class="segmento" data-accion="estado" data-modulo="' + n + '" data-estado="' + e[0] + '" aria-pressed="' + (mod.estado === e[0]) + '">' + U.esc(e[1]) + "</button>";
      }).join("") + "</div>";

    h += '<div class="modulo-turno">' + (tr
      ? '<span class="codigo">' + tr.codigo + "</span><small>" + U.esc(nombreServicio(tr.servicio)) + " · " + tr.llamadas + "/" + C.MAX_LLAMADOS +
        (tr.ciudadano && tr.ciudadano.nombre ? " · " + U.esc(tr.ciudadano.nombre) : "") + "</small>" +
        '<div class="etiquetas">' + U.etiquetas(tr) + "</div>"
      : '<p class="libre">' + U.esc(estTxt) + "</p>") + "</div>";

    var otros = Object.keys(fila.contador).filter(function (l) { return !tr || l !== tr.servicio; });
    h += '<div class="modulo-acciones">' +
      '<button type="button" class="btn ancho" data-accion="llamar" data-modulo="' + n + '"' + (libre && esperando ? "" : " disabled") + ">" + U.icono("llamar") + U.esc(t("admin_call_next")) + "</button>" +
      '<button type="button" class="btn-sec" data-accion="repetir" data-modulo="' + n + '"' + (tr && tr.llamadas < C.MAX_LLAMADOS ? "" : " disabled") + ">" + U.icono("campana") + U.esc(t("admin_recall")) + "</button>" +
      '<button type="button" class="btn" data-accion="atendido" data-modulo="' + n + '"' + (tr ? "" : " disabled") + ">" + U.icono("check") + U.esc(t("admin_finish")) + "</button>" +
      '<button type="button" class="btn-sec" data-accion="ausente" data-modulo="' + n + '"' + (tr ? "" : " disabled") + ">" + U.icono("ausente") + U.esc(t("admin_absent")) + "</button>" +
      '<div class="transferir ancho"><label class="solo-lector" for="tr-' + n + '">' + U.esc(t("admin_transfer")) + '</label><select id="tr-' + n + '">' +
        otros.map(function (l) { return '<option value="' + l + '">' + U.esc(nombreServicio(l)) + "</option>"; }).join("") +
      '</select><button type="button" class="btn-sec" data-accion="transferir" data-modulo="' + n + '"' + (tr ? "" : " disabled") + ">" + U.icono("transferir") + U.esc(t("admin_transfer")) + "</button></div></div>";

    h += '<p class="msg-modulo" role="status">' + U.esc(mensajes[n] || "") + "</p></article>";
    return h;
  }

  function tablaTurnos(vacio, filas, cabecera) {
    if (!filas.length) return '<p class="suave">' + U.esc(vacio) + "</p>";
    return '<div class="tabla-caja"><table class="tabla"><thead><tr>' + cabecera.map(function (c) { return '<th scope="col">' + U.esc(c) + "</th>"; }).join("") + "</tr></thead><tbody>" + filas.join("") + "</tbody></table></div>";
  }

  function dibujarCola(fila, now) {
    var todos = Object.keys(fila.contador);
    var lista = Q.enOrden(fila, todos, now, false);
    var filas = lista.slice(0, 12).map(function (tr, i) {
      var ciu = tr.ciudadano && tr.ciudadano.nombre ? '<small class="meta">' + U.esc(tr.ciudadano.nombre) + (tr.ciudadano.docMask ? " · " + U.esc(tr.ciudadano.docMask) : "") + "</small>" : "";
      var sop = tr.verificacion && (tr.verificacion.ref || tr.verificacion.archivo)
        ? '<small class="meta mono">' + U.esc(tr.verificacion.ref || tr.verificacion.archivo) + "</small>" : "";
      var porValidar = !tr.verificacion || tr.verificacion.estado !== "verificado";
      var accPref = !tr.preferencial ? '<span class="meta">—</span>' :
        (porValidar ? '<button type="button" class="btn-sec btn-chico" data-accion="validar-pref" data-codigo="' + tr.codigo + '">' + U.esc(t("admin_verify_pref")) + '</button> ' : "") +
        '<button type="button" class="btn-texto btn-chico btn-peligro" data-accion="revocar-pref" data-codigo="' + tr.codigo + '">' + U.esc(t("admin_revoke_pref")) + "</button>";
      return '<tr><td class="mono">' + (i + 1) + '</td><td><b class="mono">' + tr.codigo + "</b> " + ciu + sop + '<div class="etiquetas">' + U.etiquetas(tr) + "</div></td><td>" + U.esc(nombreServicio(tr.servicio)) + '</td><td class="meta">' + U.esc(U.haceTxt(tr.elegibleDesde, now)) + "</td><td>" + accPref + "</td></tr>";
    });
    U.poner($("adm-cola"), tablaTurnos(t("admin_no_waiting"), filas, ["#", t("admin_col_ticket"), t("admin_col_service"), t("admin_col_wait"), ""]));
  }

  function dibujarAusentes(fila, now) {
    var lista = Q.lista(fila).filter(function (tr) { return tr.estado === "ausente"; }).sort(function (a, b) { return b.ausenteEn - a.ausenteEn; }).slice(0, 8);
    var filas = lista.map(function (tr) {
      var plazo = now - tr.ausenteEn <= C.REACTIVAR_MAX, puede = !tr.reactivado && plazo;
      return '<tr><td><b class="mono">' + tr.codigo + '</b><div class="etiquetas">' + U.etiquetas(tr) + "</div></td><td>" + U.esc(nombreServicio(tr.servicio)) + '</td><td class="meta">' + U.esc(U.haceTxt(tr.ausenteEn, now)) + "</td><td>" +
        (puede ? '<button type="button" class="btn-sec btn-chico" data-accion="reactivar" data-codigo="' + tr.codigo + '">' + U.esc(t("admin_reactivate")) + "</button>" : '<span class="meta">—</span>') + "</td></tr>";
    });
    U.poner($("adm-ausentes"), tablaTurnos(t("admin_no_absent"), filas, [t("admin_col_ticket"), t("admin_col_service"), t("admin_col_ago"), ""]));
  }

  // ---------- Agenda visual ----------
  function dibujarCitas(fila) {
    var lista = A.proximas(fila).slice(0, 12);
    var filas = lista.map(function (tr) {
      return '<tr><td class="mono"><b>' + U.hora(tr.cita.inicio) + '</b></td><td><b class="mono">' + tr.codigo + "</b> · " + U.esc(nombreServicio(tr.servicio)) + '<div class="etiquetas">' + U.etiquetas(tr, true) + '</div></td><td><button type="button" class="btn-texto btn-chico" data-accion="cancelar-cita" data-codigo="' + tr.codigo + '">' + U.esc(t("btn_cancel")) + "</button></td></tr>";
    });
    U.poner($("adm-citas"), tablaTurnos(t("admin_no_citas"), filas, [t("admin_col_time"), t("admin_col_ticket"), ""]));
  }

  function dibujarFranjas(fila, now) {
    var e = ent();
    if (!franjaSrv || !TY.servicio(e, franjaSrv)) franjaSrv = e.servicios[0].letra;
    var franjas = A.franjas(fila).filter(function (f) { return f >= now; });
    if (!franjas.length) { U.poner($("adm-franjas"), '<p class="suave">' + U.esc(t("no_hours_today", { abre: U.hora(fila.horario.abre), cierra: U.hora(fila.horario.cierra) })) + "</p>"); return; }
    var cap = A.capacidad(fila, franjaSrv).citas;
    var selectHtml = '<div class="campo"><label for="fr-servicio">' + U.esc(t("admin_col_service")) + '</label><select id="fr-servicio">' +
      e.servicios.map(function (s) { return '<option value="' + s.letra + '"' + (s.letra === franjaSrv ? " selected" : "") + ">" + U.esc(nombreServicio(s.letra)) + "</option>"; }).join("") + "</select></div>";

    var grid = '<div class="franjas-grid">' + franjas.slice(0, 24).map(function (f) {
      var cerrada = !!fila.franjasCerradas[f];
      var occ = A.ocupadas(fila, franjaSrv, f);
      return '<button type="button" class="franja-btn' + (cerrada ? " cerrada" : "") + '" data-accion="toggle-franja" data-inicio="' + f + '">' +
        "<b>" + U.hora(f) + "</b>" +
        "<small>" + (cerrada ? t("status_closed") : occ + "/" + cap + " · " + t("status_free")) + "</small></button>";
    }).join("") + "</div>";

    U.poner($("adm-franjas"), selectHtml + grid);
  }

  // ---------- Métricas, Gráfica SVG y CSV ----------
  function dibujarMetricasExito(fila) {
    var m = Q.metricas(fila);
    var lang = TY.i18n ? TY.i18n.lang() : "es";
    var kpis = [
      [m.tasaAtencion == null ? "—" : m.tasaAtencion + "%", lang === "en" ? "Attendance rate" : "Tasa de atención", m.atendidos + " / " + (m.atendidos + m.ausentes + m.noLlegaron)],
      [m.cumplimientoSla == null ? "—" : m.cumplimientoSla + "%", lang === "en" ? "Wait <= " + C.SLA_ESPERA_MIN + "m SLA" : "Cumplimiento SLA <=" + C.SLA_ESPERA_MIN + "m", (m.esperaMin == null ? "—" : Math.round(m.esperaMin) + (lang === "en" ? " min avg." : " min prom."))],
      [m.satisfaccionProm == null ? "—" : m.satisfaccionProm.toFixed(1) + " / 5", lang === "en" ? "Citizen CSAT" : "Satisfacción (CSAT)", m.satisfaccionCount + (lang === "en" ? " ratings" : " calificaciones")],
      [m.tasaVirtual == null ? "—" : m.tasaVirtual + "%", lang === "en" ? "Virtual adoption" : "Adopción virtual", m.total + (lang === "en" ? " total tickets" : " turnos totales")]
    ];
    U.poner($("adm-kpis-exito"), kpis.map(function (k) {
      return '<div class="metrica"><b>' + U.esc(k[0]) + "</b><span>" + U.esc(k[1]) + "</span><small>" + U.esc(k[2]) + "</small></div>";
    }).join(""));

    // Gráfica SVG artesanal (2/3 de ancho): barras agrupadas por servicio
    var srvStats = m.porServicio;
    var maxVal = 4;
    srvStats.forEach(function (s) { maxVal = Math.max(maxVal, s.atendidos, s.enSala, s.ausentes); });
    maxVal = Math.ceil(maxVal / 2) * 2;
    var W = 560, H = 240, padL = 36, padB = 34, padT = 16, padR = 16;
    var plotW = W - padL - padR, plotH = H - padT - padB;

    var gridLines = [0, 0.25, 0.5, 0.75, 1].map(function (frac) {
      var y = Math.round(padT + plotH * (1 - frac));
      var val = Math.round(maxVal * frac);
      return '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="rgba(15,23,42,0.08)" stroke-width="1"/>' +
        '<text x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="#64748B" font-family="monospace">' + val + "</text>";
    }).join("");

    var stepW = plotW / Math.max(1, srvStats.length);
    var bars = srvStats.map(function (s, idx) {
      var cx = padL + stepW * idx + stepW / 2;
      var bw = Math.min(20, (stepW - 18) / 3);
      function rect(val, offX, color) {
        var bh = Math.max(2, Math.round((val / maxVal) * plotH));
        var ry = padT + plotH - bh;
        return '<rect x="' + Math.round(cx + offX) + '" y="' + ry + '" width="' + Math.round(bw) + '" height="' + bh + '" rx="3" fill="' + color + '"/>';
      }
      var lbl = nombreServicio(s.letra).slice(0, 14);
      return rect(s.atendidos, -bw * 1.6, "#2F3CC4") +
             rect(s.enSala, -bw * 0.4, "#F5A623") +
             rect(s.ausentes, bw * 0.8, "#CBD5E1") +
             '<text x="' + Math.round(cx) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="11" fill="#475569">' + U.esc(lbl) + "</text>";
    }).join("");

    var legend = '<div class="grafica-leyenda">' +
      '<span class="leyenda-item"><span class="leyenda-caja" style="background:#2F3CC4"></span>' + (lang === "en" ? "Served" : "Atendidos") + "</span>" +
      '<span class="leyenda-item"><span class="leyenda-caja" style="background:#F5A623"></span>' + (lang === "en" ? "Waiting" : "En sala") + "</span>" +
      '<span class="leyenda-item"><span class="leyenda-caja" style="background:#CBD5E1"></span>' + (lang === "en" ? "Absent" : "Ausentes") + "</span>" +
    "</div>";

    U.poner($("adm-grafica"), '<svg class="grafica-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Gráfica por servicio">' + gridLines + bars + "</svg>" + legend);

    var filasSrv = srvStats.map(function (s) {
      return "<tr><td><b>" + U.esc(nombreServicio(s.letra)) + '</b></td><td class="mono">' + s.atendidos + '</td><td class="mono">' + s.enSala + '</td><td class="mono">' + (s.esperaMin == null ? "—" : Math.round(s.esperaMin) + "m") + "</td></tr>";
    });
    U.poner($("adm-desglose"), tablaTurnos("—", filasSrv, [t("admin_col_service"), t("admin_col_served"), t("admin_col_room"), t("admin_col_wait")]));

    var califs = Q.lista(fila)
      .filter(function (tr) { return tr.calificacion && tr.calificacion.estrellas; })
      .sort(function (a, b) { return b.calificacion.ts - a.calificacion.ts; })
      .slice(0, 8);
    var filasFb = califs.map(function (tr) {
      var com = tr.calificacion.comentario ? U.esc(tr.calificacion.comentario) : '<span class="meta">—</span>';
      return '<tr><td class="mono"><b>' + tr.codigo + "</b></td><td>" + U.esc(nombreServicio(tr.servicio)) +
        '</td><td class="mono">' + tr.calificacion.estrellas + "/5</td><td>" + com + '</td><td class="mono meta">' + U.hora(tr.calificacion.ts) + "</td></tr>";
    });
    U.poner($("adm-comentarios"), tablaTurnos(t("admin_feedback_empty"), filasFb, [t("admin_col_ticket"), t("admin_col_service"), t("admin_col_rating"), t("admin_col_comment"), t("admin_col_time")]));
  }

  function exportarCsv() {
    var est = S.estado(), fila = est.entidades[entId], lista = Q.lista(fila);
    var rows = [["Codigo", "Servicio", "Origen", "Estado", "Preferencial", "Espera_Min", "Calificacion"]];
    lista.forEach(function (tr) {
      rows.push([
        tr.codigo, nombreServicio(tr.servicio), tr.origen, tr.estado,
        tr.preferencial || "", tr.esperaMs != null ? (tr.esperaMs / MIN).toFixed(1) : "",
        tr.calificacion ? tr.calificacion.estrellas : ""
      ]);
    });
    var csv = "\uFEFF" + rows.map(function (r) {
      return r.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(",");
    }).join("\r\n");
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = "reporte-" + entId + "-" + est.dia + ".csv";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // ---------- Usuarios y Auditoría ----------
  function dibujarUsuarios() {
    if (!SEG) return;
    var ses = S.sesion(), esAdmin = !!ses && ses.rol === "admin";
    var secBox = $("adm-seguridad-estado");
    if (secBox && SEG.resumenSeguridad) {
      var rs = SEG.resumenSeguridad();
      secBox.innerHTML = '<p class="etiqueta etiqueta-ok" style="margin:0">' +
        U.esc(t("sec_summary_items", { hash: rs.algoritmoHash, cipher: rs.cifrado, lock: rs.bloqueoIntentos, exp: rs.expiracionMin })) + "</p>";
    }
    $("adm-usuarios-permiso").innerHTML = esAdmin ? "" :
      '<p class="etiqueta etiqueta-estado" style="margin-bottom:12px">' + U.esc(t("admin_users_no_perm", { rol: ses ? ses.rol : "" })) + "</p>";
    $("adm-crear-usuario-panel").hidden = !esAdmin;

    var lista = S.usuarios();
    var filas = lista.map(function (u) {
      var acc = !esAdmin ? '<span class="meta">—</span>' :
        '<button type="button" class="btn-sec btn-chico" data-accion="toggle-usr" data-uid="' + u.id + '">' + U.esc(u.activo ? t("admin_deactivate") : t("admin_activate")) + "</button> " +
        '<button type="button" class="btn-texto btn-chico btn-peligro" data-accion="del-usr" data-uid="' + u.id + '">' + U.esc(t("admin_delete")) + "</button>";
      return "<tr><td><b>" + U.esc(u.nombre) + '</b><div class="meta mono">@' + U.esc(u.usuario) + "</div></td><td>" + U.esc(u.rol) + "</td><td>" + U.esc(u.entidad) +
        '</td><td><span class="etiqueta ' + (u.activo ? "etiqueta-ok" : "etiqueta-alerta") + '">' + U.esc(u.activo ? t("admin_status_active") : t("admin_status_inactive")) + "</span></td><td>" + acc + "</td></tr>";
    });
    U.poner($("adm-usuarios-tabla"), tablaTurnos(t("admin_no_users"), filas, [t("admin_col_staff"), t("admin_role"), t("admin_col_entity"), t("admin_col_status"), ""]));

    var aud = S.auditoria().slice(0, 12);
    var filasAud = aud.map(function (a) {
      return '<tr><td class="mono meta">' + U.hora(a.ts) + '</td><td class="mono">' + U.esc(a.actor) + "</td><td>" + U.esc(a.accion) + '</td><td class="meta">' + U.esc(a.detalle) + "</td></tr>";
    });
    U.poner($("adm-auditoria"), tablaTurnos(t("admin_no_audit"), filasAud, [t("admin_col_time"), t("admin_col_actor"), t("admin_col_event"), t("admin_col_detail")]));

    var selEnt = $("nu-entidad");
    if (selEnt) {
      var previo = selEnt.value || "todas";
      selEnt.innerHTML = '<option value="todas">' + U.esc(t("admin_all_ents")) + "</option>" +
        TY.ENTIDADES.map(function (e) { return '<option value="' + e.id + '">' + U.esc(TY.i18n ? TY.i18n.entNombre(e) : e.nombre) + "</option>"; }).join("");
      selEnt.value = previo;
    }
  }

  function dibujarSim(est) {
    var ses = S.sesion(), puedeReset = !!ses && ses.rol === "admin";
    U.poner($("adm-sim"),
      '<label class="casilla"><input type="checkbox" id="sim-llegadas"' + (est.simulador ? " checked" : "") + ">" + U.esc(t("admin_sim_arrivals")) + "</label>" +
      '<label class="casilla"><input type="checkbox" id="sim-auto"' + (est.automatico ? " checked" : "") + ">" + U.esc(t("admin_sim_auto")) + "</label>" +
      '<p class="meta" style="margin:8px 0 16px">' + U.esc(t("admin_sim_note")) + "</p>" +
      (puedeReset
        ? (confirmarReinicio
            ? '<div class="ticket-acciones" style="justify-content:flex-start"><button type="button" class="btn btn-peligro" data-accion="reiniciar-si">' + U.esc(t("admin_sim_reset_confirm")) + '</button><button type="button" class="btn-texto" data-accion="reiniciar-no">' + U.esc(t("btn_cancel_no")) + "</button></div>"
            : '<button type="button" class="btn-sec" data-accion="reiniciar">' + U.esc(t("admin_sim_reset")) + "</button>")
        : ""));
  }

  function cambiarTab(nuevoTab) {
    tab = nuevoTab;
    document.querySelectorAll("[data-adm-tab]").forEach(function (b) {
      b.setAttribute("aria-selected", b.getAttribute("data-adm-tab") === tab ? "true" : "false");
    });
    ["operacion", "agenda", "metricas", "usuarios", "simulador"].forEach(function (tName) {
      var el = $("adm-vista-" + tName);
      if (el) el.hidden = tab !== tName;
    });
    dibujar();
  }

  function dibujar() {
    var ses = S.sesion();
    if (!ses) {
      if ($("vista-login") && $("vista-login").hidden) mostrar();
      return;
    }
    var est = S.estado(), now = Date.now();
    var permitidas = ses.entidad && ses.entidad !== "todas" ? TY.ENTIDADES.filter(function (e) { return e.id === ses.entidad; }) : TY.ENTIDADES;
    if (!entId || !permitidas.some(function (e) { return e.id === entId; })) entId = permitidas[0].id;

    $("adm-sesion-nombre").textContent = ses.nombre;
    $("adm-sesion-rol").textContent = ses.rol + " · @" + ses.usuario;
    $("adm-sim-indicador").hidden = !est.simulador;

    U.poner($("adm-entidad"), permitidas.map(function (e) {
      var eNom = (TY.i18n ? TY.i18n.entNombre(e) : e.nombre) + (e.ciudad ? " · " + e.ciudad : "");
      return '<option value="' + e.id + '"' + (e.id === entId ? " selected" : "") + ">" + U.esc(eNom) + "</option>";
    }).join(""));
    $("adm-entidad").value = entId;
    $("adm-entidad").disabled = permitidas.length <= 1;
    $("adm-sala").textContent = S.codigoSala(now, 0);

    var fila = est.entidades[entId];
    if (tab === "operacion") {
      dibujarMetricasOps(fila);
      U.poner($("adm-modulos"), fila.modulos.map(function (m) { return htmlModulo(fila, m, now); }).join(""));
      dibujarCola(fila, now);
      dibujarAusentes(fila, now);
    } else if (tab === "agenda") {
      dibujarCitas(fila);
      dibujarFranjas(fila, now);
    } else if (tab === "metricas") {
      dibujarMetricasExito(fila);
    } else if (tab === "usuarios") {
      dibujarUsuarios();
    } else if (tab === "simulador") {
      dibujarSim(est);
    }
  }

  // ---------- Eventos ----------
  // Ejecuta un comando y, si falla, muestra el motivo
  function orden(nombre, args, alTerminar, n) {
    return accion(nombre, args).then(function (r) {
      mensajes = {};
      if (!r.ok) { if (n) mensajes[n] = te(r.error); else U.avisar(te(r.error)); }
      else if (alTerminar) alTerminar(r);
      dibujar();
    });
  }

  function alPulsar(e) {
    var tabBtn = e.target.closest("[data-adm-tab]");
    if (tabBtn) { cambiarTab(tabBtn.getAttribute("data-adm-tab")); return; }

    var b = e.target.closest("button");
    if (!b) return;
    if (b.id === "btn-salir") { S.cerrarSesion().then(mostrar); return; }
    if (b.id === "btn-exportar-csv") { exportarCsv(); return; }

    var a = b.dataset.accion, n = +b.dataset.modulo, cod = b.dataset.codigo;
    if (!a) return;
    if (a === "estado") {
      orden("estadoModulo", { modulo: n, estado: b.dataset.estado }, function (r) {
        if (r.afectadas) mensajes[n] = t("admin_slots_affected", { n: r.afectadas });
      }, n);
    } else if (a === "llamar") {
      orden("llamar", { modulo: n }, function (r) { if (!r.turno) mensajes[n] = t("admin_none_ready"); }, n);
    } else if (a === "repetir") orden("repetir", { modulo: n }, null, n);
    else if (a === "atendido" || a === "ausente") orden("cerrarTurno", { modulo: n, resultado: a }, null, n);
    else if (a === "transferir") {
      var destino = $("tr-" + n).value;
      orden("transferir", { modulo: n, destino: destino }, function (r) { U.avisar(r.turno.codigo + " → " + nombreServicio(destino)); }, n);
    } else if (a === "reactivar") orden("reactivar", { codigo: cod }, function () { U.avisar(t("admin_reactivated", { code: cod })); });
    else if (a === "validar-pref") orden("validarPrioridad", { codigo: cod, aprobada: true }, function () { U.avisar(t("admin_pref_verified_msg", { code: cod })); });
    else if (a === "revocar-pref") orden("validarPrioridad", { codigo: cod, aprobada: false }, function () { U.avisar(t("admin_pref_revoked_msg", { code: cod })); });
    else if (a === "cancelar-cita") orden("cancelarCita", { codigo: cod }, function () { U.avisar(t("admin_cancelled", { code: cod })); });
    else if (a === "toggle-franja") {
      var ini = +b.dataset.inicio;
      orden("cerrarFranja", { inicio: ini, cerrar: !S.estado().entidades[entId].franjasCerradas[ini] });
    } else if (a === "toggle-usr") {
      var target = S.usuarios().filter(function (u) { return u.id === b.dataset.uid; })[0];
      if (target) S.gestionarUsuario("activar", target.id, { activo: !target.activo }).then(function (r) { if (!r.ok) U.avisar(te(r.error)); dibujar(); });
    } else if (a === "del-usr") {
      S.gestionarUsuario("eliminar", b.dataset.uid, {}).then(function (r) { if (!r.ok) U.avisar(te(r.error)); dibujar(); });
    } else if (a === "reiniciar" || a === "reiniciar-no") { confirmarReinicio = a === "reiniciar"; dibujar(); }
    else if (a === "reiniciar-si") {
      confirmarReinicio = false;
      S.reiniciar().then(function (r) { mensajes = {}; U.avisar(r.ok ? t("admin_day_reset") : te(r.error)); dibujar(); });
    }
  }

  function alEnviar(e) {
    e.preventDefault();
    var f = e.target;
    if (f.id === "form-login") {
      S.iniciarSesion($("usuario").value, $("clave").value).then(function (r) {
        var err = $("error-login");
        err.hidden = r.ok;
        if (!r.ok) {
          err.textContent = r.bloqueadoSeg ? t("admin_locked", { seg: r.bloqueadoSeg }) : r.sinRed ? te(r.error) : t("admin_bad_creds");
          $("clave").focus();
        } else mostrar();
      });
    } else if (f.id === "form-recepcion") {
      var codigo = $("rec-codigo").value.trim().toUpperCase(), error = $("rec-error");
      accion("checkInRecepcion", { codigo: codigo }).then(function (rc) {
        error.hidden = rc.ok;
        if (rc.ok) { U.avisar(codigo + " · " + t("checkin_ok")); $("rec-codigo").value = ""; }
        else error.textContent = rc.abre ? t("checkin_opens_at", { hora: U.hora(rc.abre) }) : te(rc.error);
        dibujar();
      });
    } else if (f.id === "form-nuevo-usuario") {
      S.gestionarUsuario("crear", null, {
        nombre: $("nu-nombre").value,
        usuario: $("nu-usuario").value,
        clave: $("nu-clave").value,
        rol: $("nu-rol").value,
        entidad: $("nu-entidad").value
      }).then(function (ru) {
        var errNu = $("nu-error");
        errNu.hidden = ru.ok;
        if (!ru.ok) { errNu.textContent = te(ru.error); return; }
        f.reset();
        $("usr-fuerza-barra").setAttribute("data-nivel", "0");
        $("usr-fuerza-txt").textContent = "";
        U.avisar(t("admin_user_created", { user: ru.usuario.usuario }));
        dibujar();
      });
    }
  }

  function mostrar() {
    var dentro = !!S.sesion();
    $("vista-login").hidden = dentro;
    $("vista-panel").hidden = !dentro;
    if (dentro) {
      var selEnt = $("nu-entidad");
      if (selEnt && !selEnt.options.length) {
        selEnt.innerHTML = '<option value="todas">' + U.esc(t("admin_all_ents")) + "</option>" +
          TY.ENTIDADES.map(function (e) { return '<option value="' + e.id + '">' + U.esc(e.nombre + (e.ciudad ? " · " + e.ciudad : "")) + "</option>"; }).join("");
      }
      dibujar();
    } else {
      $("usuario").value = ""; $("clave").value = "";
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var demo = document.querySelector(".nota-demo");
    if (demo && TY.entorno && !TY.entorno.demo) demo.hidden = true;
    S.listo(function () {
      U.reloj($("adm-reloj"));
      document.addEventListener("click", alPulsar);
      document.addEventListener("submit", alEnviar);
      document.addEventListener("change", function (e) {
        var c = e.target;
        if (c.id === "adm-entidad") { entId = c.value; mensajes = {}; dibujar(); }
        else if (c.id === "sim-llegadas") orden("simulador", { llegadas: c.checked });
        else if (c.id === "sim-auto") orden("simulador", { automatico: c.checked });
        else if (c.id === "fr-servicio") { franjaSrv = c.value; dibujar(); }
      });
      var nuClave = $("nu-clave");
      if (nuClave) {
        nuClave.addEventListener("input", function () {
          var fz = SEG.fuerzaClave(nuClave.value);
          $("usr-fuerza-barra").setAttribute("data-nivel", fz.puntaje);
          $("usr-fuerza-txt").textContent = nuClave.value ? fz.etiqueta : "";
        });
      }
      mostrar();
      S.suscribir(dibujar);
      if (TY.i18n) TY.i18n.onChange(dibujar);
    });
  });
})();
