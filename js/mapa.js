/* TurnoYa · mapa interactivo de sedes en Tuluá
   Integra OpenStreetMap vía Leaflet cuando hay conexión externa, con respaldo inmediato en SVG
   vectorial interactivo de Tuluá (funciona 100% sin internet ni dependencias externas) y cálculo de
   distancia real por geolocalización (fórmula de Haversine). */
TY.mapa = (function () {
  var leafletCargado = false;
  var cargandoLeaflet = false;
  var mapaInstancia = null;
  var capaMarcadores = null;
  var userCoords = null;
  var ultimaFirma = "", encuadre = "", ultimasOpciones = null, marcadores = {}, puntoUsuario = null, rutas = {};
  var CENTRO_TULUA = { lat: 4.0846, lng: -76.1953 };

  function t(k, v) { return TY.i18n ? TY.i18n.t(k, v) : k; }

  // Distancia Haversine en km
  function distanciaKm(lat1, lng1, lat2, lng2) {
    var R = 6371;
    var dLat = (lat2 - lat1) * Math.PI / 180;
    var dLng = (lng2 - lng1) * Math.PI / 180;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function ubicacionActual() { return userCoords; }

  function usarCentroTulua() {
    userCoords = { lat: CENTRO_TULUA.lat, lng: CENTRO_TULUA.lng, estimada: true };
    return userCoords;
  }

  function ubicarUsuario(cb) {
    if (!("geolocation" in navigator)) {
      cb({ ok: false, coords: usarCentroTulua() });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        userCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude, estimada: false };
        cb({ ok: true, coords: userCoords });
      },
      function () {
        cb({ ok: false, coords: usarCentroTulua() });
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
    );
  }

  function urlIndicaciones(ent) {
    return "https://www.openstreetmap.org/directions?to=" + encodeURIComponent(ent.lat + "," + ent.lng);
  }

  function textoDistancia(ent) {
    if (!userCoords) return "";
    var km = distanciaKm(userCoords.lat, userCoords.lng, ent.lat, ent.lng);
    var min = Math.max(2, Math.round(km * 12));
    if (!userCoords.estimada && TY.apis) {
      var clave = ent.id + "|" + userCoords.lat.toFixed(3) + "," + userCoords.lng.toFixed(3);
      if (rutas[clave] === undefined) {
        rutas[clave] = null;
        TY.apis.calcularRuta(userCoords, ent, function (r) { rutas[clave] = r; });
      }
      if (rutas[clave]) { km = rutas[clave].km; min = rutas[clave].minutos; }
    }
    var lang = TY.i18n ? TY.i18n.lang() : "es";
    if (lang === "en") return t("map_distance_mi", { mi: (km * 0.621371).toFixed(1), min: min });
    return t("map_distance_km", { km: km.toFixed(1), min: min });
  }

  function cargarLeaflet(listo) {
    if (leafletCargado && window.L) return listo(true);
    if (cargandoLeaflet) return;
    cargandoLeaflet = true;

    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    link.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";
    link.crossOrigin = "";
    document.head.appendChild(link);

    var sc = document.createElement("script");
    sc.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    sc.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";
    sc.crossOrigin = "";
    sc.async = true;
    var timer = setTimeout(function () { cargandoLeaflet = false; listo(false); }, 4000);
    sc.onload = function () {
      clearTimeout(timer);
      leafletCargado = !!window.L;
      cargandoLeaflet = false;
      listo(leafletCargado);
    };
    sc.onerror = function () {
      clearTimeout(timer);
      cargandoLeaflet = false;
      listo(false);
    };
    document.head.appendChild(sc);
  }

  function infoEspera(ent, estado) {
    if (!estado || !estado.entidades[ent.id]) return { n: 0, min: 0 };
    var fila = estado.entidades[ent.id];
    var m = TY.queue.metricas(fila);
    var prom = TY.queue.promedio(fila, ent.servicios[0].letra);
    var min = m.enSala === 0 ? 0 : Math.max(2, Math.round((m.enSala / Math.max(1, fila.modulos.length)) * prom));
    return { n: m.enSala, min: min };
  }

  // Mapa SVG vectorial (Tuluá detallado o vista regional del Valle según las sedes visibles)
  function renderSvgFallback(contenedor, opts) {
    var entidades = opts.entidades || TY.ENTIDADES;
    var soloTulua = entidades.length > 0 && entidades.every(function (e) { return e.ciudadId === "tulua"; });
    var minLat = 4.069, maxLat = 4.090, minLng = -76.205, maxLng = -76.188;
    if (!soloTulua && entidades.length) {
      var lats = entidades.map(function (e) { return e.lat; });
      var lngs = entidades.map(function (e) { return e.lng; });
      var padLat = Math.max(0.06, (Math.max.apply(null, lats) - Math.min.apply(null, lats)) * 0.22);
      var padLng = Math.max(0.06, (Math.max.apply(null, lngs) - Math.min.apply(null, lngs)) * 0.22);
      minLat = Math.min.apply(null, lats) - padLat;
      maxLat = Math.max.apply(null, lats) + padLat;
      minLng = Math.min.apply(null, lngs) - padLng;
      maxLng = Math.max.apply(null, lngs) + padLng;
    }
    function proy(lat, lng) {
      var x = 44 + ((lng - minLng) / Math.max(0.001, maxLng - minLng)) * 552;
      var y = 316 - ((lat - minLat) / Math.max(0.001, maxLat - minLat)) * 272;
      return { x: Math.round(x), y: Math.round(y) };
    }

    var pines = entidades.map(function (ent) {
      var p = proy(ent.lat, ent.lng);
      var info = infoEspera(ent, opts.estado);
      var activo = opts.seleccionada === ent.id;
      var nombre = TY.i18n ? TY.i18n.entNombre(ent) : ent.nombre;
      var tag = (ent.ciudad ? ent.ciudad + " · " : "") + info.n + " · ~" + info.min + "m";
      return '<g class="mapa-pin' + (activo ? " activo" : "") + '" data-mapa-ent="' + ent.id + '" tabindex="0" role="button" aria-label="' + TY.ui.esc(nombre + " " + (ent.ciudad || "")) + '">' +
        '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + (activo ? 16 : 13) + '" fill="' + (activo ? "#F5A623" : "#2F3CC4") + '" stroke="#FFFFFF" stroke-width="2.5"/>' +
        '<text x="' + p.x + '" y="' + (p.y + 4) + '" text-anchor="middle" font-size="10" font-weight="600" fill="' + (activo ? "#0F172A" : "#FFFFFF") + '">' + ent.sigla + "</text>" +
        '<rect x="' + (p.x - 52) + '" y="' + (p.y + 18) + '" width="104" height="20" rx="4" fill="#FFFFFF" stroke="rgba(15,23,42,0.14)"/>' +
        '<text x="' + p.x + '" y="' + (p.y + 32) + '" text-anchor="middle" font-size="9.5" fill="#0F172A">' + TY.ui.esc(tag) + "</text></g>";
    }).join("");

    var userPin = "";
    if (userCoords && userCoords.lat >= minLat && userCoords.lat <= maxLat && userCoords.lng >= minLng && userCoords.lng <= maxLng) {
      var up = proy(userCoords.lat, userCoords.lng);
      userPin = '<circle cx="' + up.x + '" cy="' + up.y + '" r="7" fill="#16794B" stroke="#FFFFFF" stroke-width="2.5"/>';
    }

    var fondoDetalle = soloTulua
      ? '<path d="M90 360 C160 280, 260 210, 380 120 C440 75, 510 40, 610 0" stroke="#BFDBFE" stroke-width="16" stroke-linecap="round" fill="none"/>' +
        '<text x="275" y="180" font-size="11" fill="#475569" transform="rotate(-35 275 180)">Río Tuluá</text>' +
        '<path d="M40 165 L600 135" stroke="#CBD5E1" stroke-width="4" fill="none"/><path d="M355 20 L355 340" stroke="#CBD5E1" stroke-width="4" fill="none"/>'
      : '<path d="M80 330 C210 250, 350 180, 560 40" stroke="#BFDBFE" stroke-width="12" stroke-linecap="round" fill="none"/>' +
        '<text x="24" y="26" font-size="11" font-weight="600" fill="#475569">Valle del Cauca</text>';

    contenedor.innerHTML =
      '<div class="mapa-svg-marco">' +
        '<svg viewBox="0 0 640 360" class="mapa-svg" role="img" aria-label="Mapa de sedes">' +
          '<rect width="640" height="360" fill="#F1F5F9"/>' +
          '<g stroke="#E2E8F0" stroke-width="1.5" fill="none">' +
            '<path d="M0 90H640M0 150H640M0 210H640M0 270H640"/>' +
            '<path d="M120 0V360M220 0V360M320 0V360M420 0V360M520 0V360"/>' +
          "</g>" +
          fondoDetalle +
          pines + userPin +
        "</svg>" +
      "</div>";

    contenedor.querySelectorAll("[data-mapa-ent]").forEach(function (g) {
      function elegir() { if (opts.onSelect) opts.onSelect(g.getAttribute("data-mapa-ent")); }
      g.addEventListener("click", elegir);
      g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); elegir(); } });
    });
  }

  // Si nada de lo visible cambió, no se toca (antes el mapa se recreaba cada segundo)
  function firma(opts) {
    return opts.entidades.map(function (e) {
      var i = infoEspera(e, opts.estado);
      return e.id + ":" + i.n + ":" + i.min + ":" + textoDistancia(e);
    }).join("|") + "#" + opts.seleccionada + "#" + (TY.i18n ? TY.i18n.lang() : "es");
  }

  function crearMapa(contenedor) {
    destruir();
    contenedor.innerHTML = '<div class="mapa-leaflet" id="ty-leaflet-canvas"></div>';
    var canvas = contenedor.firstChild;
    mapaInstancia = L.map(canvas, { scrollWheelZoom: false }).setView([CENTRO_TULUA.lat, CENTRO_TULUA.lng], 14);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "&copy; OpenStreetMap"
    }).addTo(mapaInstancia);
    capaMarcadores = L.layerGroup().addTo(mapaInstancia);
    marcadores = {}; encuadre = ""; puntoUsuario = null;
    canvas.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mapa-ir]");
      if (btn && ultimasOpciones.onSelect) ultimasOpciones.onSelect(btn.getAttribute("data-mapa-ir"));
    });
  }

  // Se actualizan los marcadores existentes: así no se cierra el globo abierto ni se pierde el zoom
  function renderLeaflet(contenedor, opts) {
    if (!window.L) return;
    if (!mapaInstancia || !contenedor.querySelector("#ty-leaflet-canvas")) crearMapa(contenedor);
    var actual = firma(opts), sedes = opts.entidades.map(function (e) { return e.id; }).join(",");
    if (actual === ultimaFirma && sedes === encuadre) return;
    ultimaFirma = actual;

    Object.keys(marcadores).forEach(function (id) {
      if (opts.entidades.some(function (e) { return e.id === id; })) return;
      capaMarcadores.removeLayer(marcadores[id]);
      delete marcadores[id];
    });
    var puntos = [];
    opts.entidades.forEach(function (ent) {
      puntos.push([ent.lat, ent.lng]);
      var info = infoEspera(ent, opts.estado);
      var nombre = TY.i18n ? TY.i18n.entNombre(ent) : ent.nombre;
      var icon = L.divIcon({
        className: "ty-map-pin-wrap",
        html: '<span class="ty-map-pin' + (opts.seleccionada === ent.id ? " activo" : "") + '">' + ent.sigla + "</span>",
        iconSize: [34, 34],
        iconAnchor: [17, 17]
      });
      var dist = textoDistancia(ent);
      var popupHtml =
        '<div class="mapa-popup"><strong>' + TY.ui.esc(nombre) + (ent.ciudad ? " · " + TY.ui.esc(ent.ciudad) : "") + "</strong>" +
        "<div>" + TY.ui.esc(ent.direccion) + "</div>" +
        '<div class="mapa-popup-meta">' + t("map_waiting_now", { n: info.n, min: info.min }) + (dist ? " · " + dist : "") + "</div>" +
        '<button type="button" class="btn mapa-popup-btn" data-mapa-ir="' + ent.id + '">' + t("map_open_entity") + "</button></div>";
      if (!marcadores[ent.id]) {
        marcadores[ent.id] = L.marker([ent.lat, ent.lng], { icon: icon }).bindPopup(popupHtml).addTo(capaMarcadores);
      } else marcadores[ent.id].setPopupContent(popupHtml);
    });
    if (sedes !== encuadre && puntos.length) {
      encuadre = sedes;
      if (puntos.length === 1) mapaInstancia.setView(puntos[0], 15);
      else mapaInstancia.fitBounds(puntos, { padding: [36, 36], maxZoom: 15 });
    }
    if (userCoords) {
      if (puntoUsuario) puntoUsuario.setLatLng([userCoords.lat, userCoords.lng]);
      else puntoUsuario = L.circleMarker([userCoords.lat, userCoords.lng], {
        radius: 8, color: "#FFFFFF", weight: 2, fillColor: "#16794B", fillOpacity: 1
      }).addTo(capaMarcadores);
    }
  }

  function render(contenedor, opts) {
    if (!contenedor) return;
    opts.entidades = opts.entidades || TY.ENTIDADES;
    ultimasOpciones = opts;
    if (leafletCargado && window.L) {
      renderLeaflet(contenedor, opts);
      return;
    }
    var actual = firma(opts);
    if (actual !== ultimaFirma || !contenedor.firstChild) {
      ultimaFirma = actual;
      renderSvgFallback(contenedor, opts);
    }
    cargarLeaflet(function (ok) {
      if (ok && document.body.contains(contenedor)) { ultimaFirma = ""; renderLeaflet(contenedor, ultimasOpciones); }
    });
  }

  function destruir() {
    if (mapaInstancia) {
      try { mapaInstancia.remove(); } catch (e) { /* noop */ }
      mapaInstancia = null;
    }
    ultimaFirma = "";
  }

  return {
    distanciaKm: distanciaKm,
    ubicarUsuario: ubicarUsuario,
    usarCentroTulua: usarCentroTulua,
    ubicacionActual: ubicacionActual,
    urlIndicaciones: urlIndicaciones,
    textoDistancia: textoDistancia,
    render: render,
    destruir: destruir
  };
})();
