/* TurnoYa · panel flotante de accesibilidad
   Se construye desde aquí para no repetirlo en cada página. Texto más grande, alto contraste,
   enlaces subrayados, más espacio entre líneas y letra para baja visión. Se actualiza al cambiar idioma. */
TY.accesibilidad = (function () {
  var OPCIONES = {
    contraste: ["ty-contraste", "data-contraste", "alto", "acc_contrast", "acc_contrast_desc", "contraste"],
    enlaces: ["ty-enlaces", "data-enlaces", "subrayados", "acc_links", "acc_links_desc", "enlace"],
    espaciado: ["ty-espaciado", "data-espaciado", "amplio", "acc_spacing", "acc_spacing_desc", "espaciado"],
    fuente: ["ty-fuente", "data-fuente", "legible", "acc_font", "acc_font_desc", "texto"]
  };
  var MAXIMO = 3;

  function t(k, v) { return TY.i18n ? TY.i18n.t(k, v) : k; }
  function leer(clave) { try { return localStorage.getItem(clave); } catch (e) { return null; } }
  function guardar(clave, valor) { try { localStorage.setItem(clave, valor); } catch (e) { /* solo dura esta página */ } }

  function construir() {
    var existente = document.querySelector(".acc-flotante");
    if (existente) existente.parentNode.removeChild(existente);
    var I = TY.ui.icono;
    var opciones = Object.keys(OPCIONES).map(function (n) {
      var o = OPCIONES[n];
      return '<button type="button" class="acc-opcion" data-acc="' + n + '" aria-pressed="false" aria-labelledby="acc-n-' + n + '" aria-describedby="acc-d-' + n + '">' +
        '<span class="acc-opcion-icono" aria-hidden="true">' + I(o[5]) + "</span>" +
        '<span class="acc-opcion-texto"><span class="acc-opcion-nombre" id="acc-n-' + n + '">' + t(o[3]) + '</span><span class="acc-opcion-desc" id="acc-d-' + n + '">' + t(o[4]) + "</span></span>" +
        '<span class="acc-interruptor" aria-hidden="true"></span></button>';
    }).join("");
    var aside = document.createElement("aside");
    aside.className = "acc-flotante";
    aside.setAttribute("aria-label", t("acc_title"));
    aside.innerHTML =
      '<div class="acc-panel" id="acc-panel" role="group" aria-labelledby="acc-titulo" hidden>' +
        '<div class="acc-panel-cabeza"><span class="acc-panel-icono" aria-hidden="true">' + I("accesibilidad") + "</span>" +
          '<div class="acc-panel-encabezado"><h2 id="acc-titulo" tabindex="-1">' + t("acc_title") + '</h2><p class="acc-panel-nota">' + t("acc_note") + "</p></div>" +
          '<button type="button" class="acc-cerrar" id="acc-cerrar" aria-label="' + t("acc_close") + '">' + I("cerrar") + "</button></div>" +
        '<div class="acc-panel-cuerpo">' +
          '<section class="acc-seccion" aria-labelledby="acc-tam-titulo"><div class="acc-seccion-cabeza"><h3 class="acc-grupo-titulo" id="acc-tam-titulo">' + t("acc_size") + '</h3><b class="acc-valor" id="acc-tamano">100 %</b></div>' +
            '<div class="acc-tamanos" role="group" aria-labelledby="acc-tam-titulo">' +
              '<button type="button" class="acc-tam" data-acc="menos" aria-label="A−">A−</button>' +
              '<button type="button" class="acc-tam" data-acc="normal" aria-label="A">A</button>' +
              '<button type="button" class="acc-tam" data-acc="mas" aria-label="A+">A+</button></div>' +
            '<div class="acc-nivel" id="acc-nivel" aria-hidden="true"><span></span><span></span><span></span><span></span></div></section>' +
          '<section class="acc-seccion" aria-labelledby="acc-ver-titulo"><h3 class="acc-grupo-titulo" id="acc-ver-titulo">' + t("acc_see_better") + "</h3>" + opciones + "</section>" +
        "</div>" +
        '<div class="acc-panel-pie"><p class="acc-estado" id="acc-estado">' + t("acc_none_active") + "</p>" +
          '<button type="button" class="acc-restablecer" data-acc="restablecer" aria-describedby="acc-estado">' + I("reiniciar") + t("acc_reset") + "</button></div>" +
      "</div>" +
      '<button type="button" class="acc-flotante-boton" id="acc-abrir" aria-expanded="false" aria-controls="acc-panel">' + I("accesibilidad") +
        '<span class="acc-flotante-texto">' + t("acc_title") + '</span><span class="solo-lector" id="acc-activos-lector"></span><span class="acc-insignia" id="acc-insignia" aria-hidden="true" hidden></span></button>';
    document.body.appendChild(aside);
  }

  function iniciar() {
    construir();
    var html = document.documentElement;
    var nivel = parseInt(leer("ty-texto"), 10) || 0;

    function disponible(accion, si) {
      document.querySelectorAll('[data-acc="' + accion + '"]').forEach(function (b) {
        if (si) b.removeAttribute("aria-disabled"); else b.setAttribute("aria-disabled", "true");
      });
    }
    function resumen() {
      var activos = nivel > 0 ? 1 : 0;
      Object.keys(OPCIONES).forEach(function (n) { if (html.getAttribute(OPCIONES[n][1]) === OPCIONES[n][2]) activos++; });
      var frase = activos === 0 ? t("acc_none_active") : activos === 1 ? t("acc_one_active") : t("acc_many_active", { n: activos });
      var estEl = document.getElementById("acc-estado");
      if (estEl) estEl.textContent = frase;
      var ins = document.getElementById("acc-insignia");
      if (ins) { ins.textContent = activos; ins.hidden = activos === 0; }
      var sr = document.getElementById("acc-activos-lector");
      if (sr) sr.textContent = activos ? "(" + frase + ")" : "";
      disponible("restablecer", activos > 0);
    }
    function aplicarTexto() {
      if (nivel > 0) html.setAttribute("data-texto", nivel); else html.removeAttribute("data-texto");
      guardar("ty-texto", nivel);
      var tam = document.getElementById("acc-tamano");
      if (tam) tam.textContent = (100 + nivel * 12.5) + " %";
      document.querySelectorAll("#acc-nivel span").forEach(function (s, i) { s.classList.toggle("activo", i <= nivel); });
      disponible("menos", nivel > 0); disponible("mas", nivel < MAXIMO);
      resumen();
    }
    function aplicarOpcion(nombre, activa) {
      var o = OPCIONES[nombre];
      if (activa) html.setAttribute(o[1], o[2]); else html.removeAttribute(o[1]);
      guardar(o[0], activa ? "1" : "0");
      var btn = document.querySelector('[data-acc="' + nombre + '"]');
      if (btn) btn.setAttribute("aria-pressed", activa ? "true" : "false");
      resumen();
    }

    aplicarTexto();
    Object.keys(OPCIONES).forEach(function (n) { aplicarOpcion(n, leer(OPCIONES[n][0]) === "1"); });

    document.querySelectorAll("[data-acc]").forEach(function (b) {
      b.addEventListener("click", function () {
        var accion = b.dataset.acc;
        if (OPCIONES[accion]) {
          var activa = html.getAttribute(OPCIONES[accion][1]) !== OPCIONES[accion][2];
          aplicarOpcion(accion, activa);
          TY.ui.avisar(t(OPCIONES[accion][3]), 2000, true);
          return;
        }
        if (b.getAttribute("aria-disabled") === "true") return;
        if (accion === "restablecer") {
          nivel = 0; aplicarTexto();
          Object.keys(OPCIONES).forEach(function (n) { aplicarOpcion(n, false); });
          TY.ui.avisar(t("acc_none_active"), 2000, true);
          return;
        }
        if (accion === "mas") nivel = Math.min(nivel + 1, MAXIMO);
        if (accion === "menos") nivel = Math.max(nivel - 1, 0);
        if (accion === "normal") nivel = 0;
        aplicarTexto();
        TY.ui.avisar(t("acc_size") + ": " + (100 + nivel * 12.5) + " %", 2000, true);
      });
    });
    panel();
  }

  function panel() {
    var boton = document.getElementById("acc-abrir"), caja = document.getElementById("acc-panel");
    if (!boton || !caja) return;
    var contenedor = boton.closest(".acc-flotante");
    function marcar(abierto) { boton.setAttribute("aria-expanded", abierto ? "true" : "false"); }
    function abrir() { caja.hidden = false; marcar(true); document.getElementById("acc-titulo").focus(); }
    function cerrar(devolver) { if (caja.hidden) return; caja.hidden = true; marcar(false); if (devolver) boton.focus(); }
    boton.addEventListener("click", function () { if (caja.hidden) abrir(); else cerrar(false); });
    document.getElementById("acc-cerrar").addEventListener("click", function () { cerrar(true); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !caja.hidden) cerrar(true); });
    document.addEventListener("click", function (e) { if (!contenedor.contains(e.target)) cerrar(false); });
    contenedor.addEventListener("focusout", function (e) { if (e.relatedTarget && !contenedor.contains(e.relatedTarget)) cerrar(false); });
  }

  document.addEventListener("DOMContentLoaded", function () {
    TY.ui.prepararPagina();
    iniciar();
    if (TY.i18n) {
      TY.i18n.onChange(function () {
        var abierto = document.getElementById("acc-panel") && !document.getElementById("acc-panel").hidden;
        iniciar();
        if (abierto) {
          var caja = document.getElementById("acc-panel"), btn = document.getElementById("acc-abrir");
          if (caja) caja.hidden = false;
          if (btn) btn.setAttribute("aria-expanded", "true");
        }
      });
    }
  });

  return { iniciar: iniciar };
})();
