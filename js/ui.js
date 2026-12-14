/* TurnoYa · utilidades de interfaz: iconos unificados (1.5 stroke), QR real v2, calendario .ics,
   etiquetas cívicas, formato regional, idioma en cabecera y avisos accesibles. */
TY.ui = (function () {
  var ICONOS = {
    accesibilidad: '<circle cx="12" cy="4.5" r="1.8"/><path d="M5 8.5l7 1.5 7-1.5M12 10v5m0 0l-3.5 5M12 15l3.5 5"/>',
    cerrar: '<path d="M6 6l12 12M18 6L6 18"/>',
    reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    calendario: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    calendarioMas: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M12 13v4M10 15h4"/>',
    volver: '<path d="M19 12H5m6-6l-6 6 6 6"/>',
    siguiente: '<path d="M5 12h14m-6-6l6 6-6 6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    ticket: '<path d="M4 7h16v3a2 2 0 000 4v3H4v-3a2 2 0 000-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
    pantalla: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    usuario: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0114 0"/>',
    usuarios: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0112 0"/><circle cx="17" cy="9" r="2.2"/><path d="M16.5 14.5A4.5 4.5 0 0121 19.5"/>',
    sonido: '<path d="M4 10v4h4l5 4V6l-5 4z"/><path d="M16.5 9a4 4 0 010 6"/>',
    pausa: '<path d="M9 6v12M15 6v12"/>',
    contraste: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 000 16z" fill="currentColor"/>',
    enlace: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
    espaciado: '<path d="M10 6h10M10 12h10M10 18h10M5 5v14M3 7l2-2 2 2M3 17l2 2 2-2"/>',
    texto: '<path d="M4 19L10 5l6 14M6.2 14h7.6M18 9h3m-1.5 0v10"/>',
    reiniciar: '<path d="M4 12a8 8 0 108-8H7m0 0l3-3M7 4l3 3"/>',
    buscar: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
    entidad: '<path d="M3 10l9-6 9 6M5 10v9h14v-9M9 19v-5h6v5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.01"/>',
    transferir: '<path d="M4 8h14l-3-3m3 3l-3 3M20 16H6l3-3m-3 3l3 3"/>',
    llamar: '<path d="M8 5l11 7-11 7z"/>',
    campana: '<path d="M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0"/>',
    notificacion: '<path d="M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0"/>',
    ausente: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 7 0 0114 0M16 9l5 5m0-5l-5 5"/>',
    salir: '<path d="M9 5H5v14h4M16 8l4 4-4 4M10 12h10"/>',
    mapa: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z"/><path d="M9 4v14M15 6v14"/>',
    ubicacion: '<path d="M12 21s-6-5.5-6-10a6 6 0 1112 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/>',
    idioma: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13 13 0 010 18M12 3a13 13 0 000 18"/>',
    grafico: '<path d="M4 20h16M7 16v-5M12 16V7M17 16v-8"/>',
    estrella: '<path d="M12 3l2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6-4.3-4.2 6-.9z"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM17 17h4v4h-4zM14 20h3"/>',
    descargar: '<path d="M12 4v11m0 0l-4-4m4 4l4-4M4 17v2a1 1 0 001 1h14a1 1 0 001-1v-2"/>',
    candado: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
    escudo: '<path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3z"/><path d="M9.5 12.5l2 2 3.5-4"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    copiar: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1"/>',
    ajustes: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    imprimir: '<path d="M6 9V4h12v5M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2"/><rect x="6" y="14" width="12" height="6" rx="1"/>'
  };

  function icono(nombre, clase) {
    return '<svg class="icono' + (clase ? " " + clase : "") + '" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (ICONOS[nombre] || "") + "</svg>";
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function t(k, v) { return TY.i18n ? TY.i18n.t(k, v) : k; }
  function hora(ms) { return TY.i18n ? TY.i18n.hora(ms) : new Date(ms).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: false }); }

  function personas(n) {
    if (TY.i18n) return n === 1 ? t("person_one") : t("person_many", { n: n });
    return n === 1 ? "1 persona" : n + " personas";
  }

  function minutosTxt(min) {
    if (min == null) return "—";
    if (TY.i18n) return min < 1 ? t("min_less_one") : t("min_n", { n: Math.round(min) });
    return min < 1 ? "menos de 1 min" : Math.round(min) + " min";
  }

  function haceTxt(ms, now) {
    var m = Math.floor(((now || Date.now()) - ms) / 60000);
    if (TY.i18n) return m < 1 ? t("ago_now") : t("ago_min", { n: m });
    return m < 1 ? "ahora" : "hace " + m + " min";
  }

  function siglaHtml(ent) {
    return '<span class="sigla ent-' + ent.color + '">' + ent.sigla + "</span>";
  }

  // Etiquetas visuales de un turno: texto + forma, nunca solo color
  function etiquetas(turno, sinOrigen) {
    var h = "";
    if (turno.preferencial) {
      var motivo = TY.i18n ? TY.i18n.prefNombre(turno.preferencial) : TY.PREFERENCIAL[turno.preferencial];
      h += '<span class="etiqueta etiqueta-pref">' + esc(turno.preferencial === "reservada" ? motivo : TY.i18n ? t("tag_pref", { reason: motivo }) : "Preferencial · " + motivo) + "</span>";
      if (!sinOrigen && turno.verificacion) {
        var ve = turno.verificacion.estado;
        if (ve === "verificado") h += '<span class="etiqueta etiqueta-ok">' + esc(TY.i18n ? t("pref_badge_verified") : "Prioridad verificada") + "</span>";
        else if (ve === "soporte-adjunto") h += '<span class="etiqueta etiqueta-virtual">' + esc(TY.i18n ? t("pref_badge_attached") : "Soporte adjunto") + "</span>";
        else if (ve === "pendiente-recepcion") h += '<span class="etiqueta etiqueta-estado">' + esc(TY.i18n ? t("pref_badge_pending") : "Validar en recepción") + "</span>";
      }
    }
    if (sinOrigen) return h;
    if (turno.origen === "presencial") {
      h += '<span class="etiqueta etiqueta-presencial">' + esc(TY.i18n ? t("tag_walkin") : "Presencial") + "</span>";
    } else if (turno.estado === "agendado") {
      h += '<span class="etiqueta etiqueta-virtual-pendiente">' + esc(TY.i18n ? t("tag_virtual_appt", { hora: hora(turno.cita.inicio) }) : "Virtual · Cita " + hora(turno.cita.inicio) + " · Check-in pendiente") + "</span>";
    } else if (turno.estado === "en-camino") {
      h += '<span class="etiqueta etiqueta-virtual-pendiente">' + esc(TY.i18n ? t("tag_virtual_way") : "Virtual · Check-in pendiente") + "</span>";
    } else {
      var extra = turno.cita && !turno.tarde ? " · " + hora(turno.cita.inicio) : turno.tarde ? " · " + (TY.i18n ? t("tag_late") : "Llegó tarde") : "";
      h += '<span class="etiqueta etiqueta-virtual">' + esc((TY.i18n ? t("tag_virtual_room") : "Virtual · En sala") + extra) + "</span>";
    }
    return h;
  }

  // ---------- Generador real de código QR Versión 2-L (25x25, modo byte, máscara 0) ----------
  var QR_EXP = new Array(512), QR_LOG = new Array(256);
  (function initGF() {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      QR_EXP[i] = x; QR_LOG[x] = i;
      x <<= 1; if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) QR_EXP[j] = QR_EXP[j - 255];
  })();
  function gfMul(a, b) { return (a === 0 || b === 0) ? 0 : QR_EXP[QR_LOG[a] + QR_LOG[b]]; }
  function rsGen(deg) {
    var poly = [1];
    for (var i = 0; i < deg; i++) {
      var next = new Array(poly.length + 1).fill(0);
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], QR_EXP[i]);
      }
      poly = next;
    }
    return poly;
  }
  function rsEncode(data, ecLen) {
    var gen = rsGen(ecLen), res = data.slice();
    for (var k = 0; k < ecLen; k++) res.push(0);
    for (var i = 0; i < data.length; i++) {
      var coef = res[i];
      if (coef !== 0) {
        for (var j = 0; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], coef);
      }
    }
    return res.slice(data.length);
  }
  function crearMatrizQR(texto) {
    var size = 25; // Versión 2 (capacidad 32 bytes en nivel L)
    var s = unescape(encodeURIComponent(String(texto))).slice(0, 30);
    var bits = [];
    function pushBits(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); }
    pushBits(4, 4); // Modo Byte
    pushBits(s.length, 8);
    for (var i = 0; i < s.length; i++) pushBits(s.charCodeAt(i), 8);
    pushBits(0, Math.min(4, 272 - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);
    var pads = [0xEC, 0x11], pi = 0;
    while (bits.length < 272) { pushBits(pads[pi % 2], 8); pi++; }
    var data = [];
    for (var b = 0; b < bits.length; b += 8) {
      var v = 0; for (var k = 0; k < 8; k++) v = (v << 1) | bits[b + k];
      data.push(v);
    }
    var full = data.concat(rsEncode(data, 10)); // 34 datos + 10 ECC = 44 bytes (352 bits)
    var m = [], res = [];
    for (var r = 0; r < size; r++) { m.push(new Array(size).fill(0)); res.push(new Array(size).fill(false)); }

    function setMod(row, col, val, lock) {
      if (row < 0 || col < 0 || row >= size || col >= size) return;
      m[row][col] = val ? 1 : 0;
      if (lock) res[row][col] = true;
    }
    function finder(r0, c0) {
      for (var r = -1; r <= 7; r++) for (var c = -1; c <= 7; c++) {
        var on = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setMod(r0 + r, c0 + c, on, true);
      }
    }
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
    // Alineación v2 en (18, 18)
    for (var ar = -2; ar <= 2; ar++) for (var ac = -2; ac <= 2; ac++) {
      setMod(18 + ar, 18 + ac, Math.max(Math.abs(ar), Math.abs(ac)) !== 1, true);
    }
    for (var t = 8; t < size - 8; t++) {
      setMod(6, t, t % 2 === 0, true);
      setMod(t, 6, t % 2 === 0, true);
    }
    setMod(size - 8, 8, 1, true);
    // Reservar info de formato (L + Mask 0 → 111011111000100)
    var fmt = [1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0];
    for (var fi = 0; fi < 15; fi++) {
      var bit = fmt[fi];
      if (fi < 6) setMod(8, fi, bit, true);
      else if (fi < 8) setMod(8, fi + 1, bit, true);
      else setMod(8, size - 15 + fi, bit, true);
      if (fi < 8) setMod(size - 1 - fi, 8, bit, true);
      else if (fi < 9) setMod(15 - fi, 8, bit, true);
      else setMod(14 - fi, 8, bit, true);
    }

    // Colocar bits en zigzag con máscara 0: (row + col) % 2 === 0
    var bitIdx = 0, dir = -1, col = size - 1;
    function nextBit() {
      var byteIdx = bitIdx >> 3, off = 7 - (bitIdx & 7);
      bitIdx++;
      return byteIdx < full.length ? ((full[byteIdx] >> off) & 1) : 0;
    }
    while (col > 0) {
      if (col === 6) col--;
      for (var step = 0; step < size; step++) {
        var row = dir === -1 ? (size - 1 - step) : step;
        for (var cOff = 0; cOff < 2; cOff++) {
          var cc = col - cOff;
          if (!res[row][cc]) {
            var val = nextBit();
            if ((row + cc) % 2 === 0) val ^= 1;
            m[row][cc] = val;
          }
        }
      }
      dir = -dir;
      col -= 2;
    }
    return m;
  }

  function qrSvg(texto, label) {
    var m = crearMatrizQR(texto), n = m.length, rects = [];
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (m[r][c]) rects.push('<rect x="' + (c + 2) + '" y="' + (r + 2) + '" width="1" height="1"/>');
      }
    }
    return '<svg class="qr-svg" viewBox="0 0 ' + (n + 4) + " " + (n + 4) + '" width="128" height="128" role="img" aria-label="' + esc(label || texto) + '">' +
      '<rect width="' + (n + 4) + '" height="' + (n + 4) + '" fill="#FFFFFF" rx="2"/>' +
      '<g fill="#181826">' + rects.join("") + "</g></svg>";
  }

  // ---------- Calendario .ics ----------
  function pad2(n) { return String(n).padStart(2, "0"); }
  function fechaIcs(ms) {
    var d = new Date(ms);
    return d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate()) + "T" +
      pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + pad2(d.getUTCSeconds()) + "Z";
  }
  function descargarIcs(ent, turno) {
    if (!turno || !turno.cita) return;
    var ini = turno.cita.inicio, fin = ini + 15 * 60000;
    var entNom = TY.i18n ? TY.i18n.entNombre(ent) : ent.nombre;
    var srvNom = TY.i18n ? TY.i18n.srvNombre(ent, turno.servicio) : TY.servicio(ent, turno.servicio).nombre;
    var ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//TurnoYa//Tulua//ES",
      "BEGIN:VEVENT",
      "UID:" + turno.codigo + "-" + ini + "@turnoya.local",
      "DTSTAMP:" + fechaIcs(Date.now()),
      "DTSTART:" + fechaIcs(ini),
      "DTEND:" + fechaIcs(fin),
      "SUMMARY:TurnoYa " + turno.codigo + " - " + entNom,
      "DESCRIPTION:" + srvNom + " (" + turno.codigo + "). Confirmar llegada 30 min antes con el código de sala.",
      "LOCATION:" + entNom + " - " + (ent.direccion || ent.sede),
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");
    var blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = "turno-" + turno.codigo + ".ics";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function copiarTexto(texto, msgOk) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(function () {
        avisar(msgOk || texto);
      }).catch(function () {
        avisar(msgOk || texto);
      });
    } else {
      var ta = document.createElement("textarea");
      ta.value = texto; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (e) { /* noop */ }
      document.body.removeChild(ta);
      avisar(msgOk || texto);
    }
  }

  // Cambia el HTML solo si hay algo distinto y devuelve el foco y estado de <details> tras redibujar
  function poner(el, html) {
    if (!el || el.dataset.html === html) return;
    var activo = document.activeElement, id = activo && el.contains(activo) ? activo.id : null;
    var selStart = null, selEnd = null;
    if (activo && id && /INPUT|TEXTAREA/.test(activo.tagName)) {
      try { selStart = activo.selectionStart; selEnd = activo.selectionEnd; } catch (e) { /* noop */ }
    }
    var abiertos = {};
    el.querySelectorAll("details").forEach(function (d, i) {
      abiertos[d.id ? d.id : "__idx_" + i] = d.open;
    });
    var valores = {};
    el.querySelectorAll("input[type=text], input[type=password], input[type=search], input[type=email], select").forEach(function (c) { if (c.id) valores[c.id] = c.value; });
    el.innerHTML = html;
    el.dataset.html = html;
    el.querySelectorAll("details").forEach(function (d, i) {
      var key = d.id ? d.id : "__idx_" + i;
      if (Object.prototype.hasOwnProperty.call(abiertos, key)) d.open = abiertos[key];
    });
    Object.keys(valores).forEach(function (k) {
      var c = document.getElementById(k);
      if (!c || valores[k] === "") return;
      if (c.tagName === "SELECT" && !Array.prototype.some.call(c.options, function (o) { return o.value === valores[k]; })) return;
      c.value = valores[k];
    });
    if (id) {
      var nuevo = document.getElementById(id);
      if (nuevo) {
        nuevo.focus();
        if (nuevo.setSelectionRange && /text|search|password|email/.test(nuevo.type)) {
          try {
            var posIni = selStart != null ? selStart : nuevo.value.length;
            var posFin = selEnd != null ? selEnd : posIni;
            nuevo.setSelectionRange(posIni, posFin);
          } catch (e) { /* sin selección */ }
        }
      }
    }
  }

  // Aviso en pantalla (se oculta solo) y anunciado al lector de pantalla
  function avisar(texto, duracion, soloLector) {
    var region = document.getElementById("aviso-lector");
    if (region) { region.textContent = ""; setTimeout(function () { region.textContent = texto; }, 50); }
    if (soloLector) return;
    var caja = document.getElementById("avisos");
    if (!caja) return;
    var a = document.createElement("div");
    a.className = "aviso";
    a.textContent = texto;
    caja.appendChild(a);
    setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, duracion || 4500);
  }

  function montarCabecera() {
    document.querySelectorAll("[data-lang-btn]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (TY.i18n) TY.i18n.setLang(btn.getAttribute("data-lang-btn"));
      });
    });
    var menuBtn = document.getElementById("btn-menu-nav");
    var nav = document.getElementById("cabecera-nav-menu");
    if (menuBtn && nav) {
      menuBtn.addEventListener("click", function () {
        var abierto = menuBtn.getAttribute("aria-expanded") === "true";
        menuBtn.setAttribute("aria-expanded", abierto ? "false" : "true");
        nav.classList.toggle("abierto", !abierto);
      });
    }
    var btnPriv = document.getElementById("btn-privacidad");
    var modalPriv = document.getElementById("modal-privacidad");
    if (btnPriv && modalPriv) {
      btnPriv.addEventListener("click", function () { modalPriv.hidden = false; });
      modalPriv.addEventListener("click", function (e) {
        if (e.target === modalPriv || e.target.closest("[data-cerrar-privacidad]")) modalPriv.hidden = true;
        if (e.target.closest("[data-borrar-datos]") && TY.store) {
          TY.store.borrarMisDatos().then(function (r) {
            if (!r.ok) { avisar(r.error); return; }
            avisar(t("privacy_erased"));
            modalPriv.hidden = true;
            location.reload();
          });
        }
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (modalPriv && !modalPriv.hidden) {
        modalPriv.hidden = true;
        if (btnPriv) btnPriv.focus();
      }
      var modalPerf = document.getElementById("modal-perfil");
      if (modalPerf && !modalPerf.hidden) {
        modalPerf.hidden = true;
        var btnPerf = document.getElementById("btn-perfil");
        if (btnPerf) btnPerf.focus();
      }
    });
  }

  function montarBarraMovil() {
    var pag = document.body.getAttribute("data-pagina");
    if (!pag || pag === "pantalla" || /[?&]modo=kiosco/.test(location.search)) return;
    if (document.getElementById("barra-movil")) return;
    var nav = document.createElement("nav");
    nav.id = "barra-movil";
    nav.className = "barra-movil";
    nav.setAttribute("data-i18n-aria", "nav_label");
    nav.setAttribute("aria-label", "Navegación móvil");
    var items = [
      ["index.html", "entidad", "inicio", "nav_home", "Inicio"],
      ["turnos.html", "ticket", "turnos", "nav_mobile_tickets", "Turnos"],
      ["pantalla.html", "pantalla", "pantalla", "nav_mobile_board", "Sala"],
      ["admin.html", "ajustes", "admin", "nav_mobile_staff", "Panel"]
    ];
    nav.innerHTML = items.map(function (it) {
      var cur = pag === it[2] ? ' aria-current="page"' : "";
      return '<a href="' + it[0] + '"' + cur + ">" + icono(it[1]) + '<span data-i18n="' + it[3] + '">' + esc(it[4]) + "</span></a>";
    }).join("");
    document.body.appendChild(nav);
  }

  function montarInstalacionPwa() {
    var btn = document.getElementById("btn-instalar-pwa");
    if (!btn) return;
    var esStandalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
    if (esStandalone) return;
    var esIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    var deferred = null;

    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      deferred = e;
      btn.hidden = false;
    });

    if (esIos) btn.hidden = false;

    btn.addEventListener("click", function () {
      if (deferred) {
        deferred.prompt();
        deferred.userChoice.then(function (r) {
          if (r && r.outcome === "accepted") btn.hidden = true;
          deferred = null;
        }).catch(function () { /* noop */ });
      } else if (esIos) {
        avisar(t("pwa_ios_tip"), 7000);
      }
    });
  }

  function prepararPagina() {
    if (!document.getElementById("aviso-lector")) {
      var r = document.createElement("div");
      r.id = "aviso-lector"; r.className = "solo-lector"; r.setAttribute("aria-live", "polite"); r.setAttribute("aria-atomic", "true");
      document.body.appendChild(r);
    }
    if (!document.getElementById("avisos")) {
      var c = document.createElement("div"); c.id = "avisos"; c.className = "avisos"; c.setAttribute("aria-hidden", "true");
      document.body.appendChild(c);
    }
    document.querySelectorAll("[data-icono]").forEach(function (el) {
      if (!el.querySelector(".icono")) el.insertAdjacentHTML("afterbegin", icono(el.getAttribute("data-icono")));
    });
    montarCabecera();
    montarBarraMovil();
    montarInstalacionPwa();
    if (TY.i18n) TY.i18n.aplicarDOM(document);
  }

  // Reloj en un elemento
  function reloj(el) {
    if (!el) return;
    function p() { el.textContent = hora(Date.now()); }
    p(); setInterval(p, 1000);
  }

  return {
    icono: icono, esc: esc, hora: hora, personas: personas, minutosTxt: minutosTxt, haceTxt: haceTxt,
    siglaHtml: siglaHtml, etiquetas: etiquetas, qrSvg: qrSvg, descargarIcs: descargarIcs, copiarTexto: copiarTexto,
    poner: poner, avisar: avisar, prepararPagina: prepararPagina, reloj: reloj
  };
})();
