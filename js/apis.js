/* TurnoYa · integración de APIs externas (Open-Meteo Clima por ciudad + OSRM Rutas viales)
   Usa fetch() con tiempo límite y caché por ciudad en sessionStorage; si el navegador está sin
   conexión, falla en silencio sin ensuciar la consola y usa cálculo local Haversine como respaldo. */
TY.apis = (function () {
  var PREFIJO_CLIMA = "ty-clima-";
  var TTL_CLIMA_MS = 15 * 60 * 1000;
  var TULUA = { ciudad: "Tuluá", ciudadId: "tulua", lat: 4.0846, lng: -76.1953 };

  function normalizarDestino(destino) {
    if (!destino || typeof destino !== "object") return TULUA;
    var ciudad = destino.ciudad || destino.nombre || TULUA.ciudad;
    var ciudadId = String(destino.ciudadId || (destino.id && (destino.lat != null) ? destino.id : ciudad) || "tulua")
      .toLowerCase().replace(/[^a-z0-9]/g, "") || "tulua";
    var lat = typeof destino.lat === "number" ? destino.lat : TULUA.lat;
    var lng = typeof destino.lng === "number" ? destino.lng : TULUA.lng;
    return { ciudad: ciudad, ciudadId: ciudadId, lat: lat, lng: lng };
  }

  function interpretarClima(code, temp, precip, lang, ciudad) {
    var en = lang === "en";
    var cd = ciudad || "Tuluá";
    var lluvia = (code >= 51 && code <= 67) || (code >= 80 && code <= 99) || (Number(precip) > 0.2);
    var desc;
    if (code === 0) desc = en ? "Clear" : "Despejado";
    else if (code >= 1 && code <= 3) desc = en ? "Partly cloudy" : "Nublado parcial";
    else if (code === 45 || code === 48) desc = en ? "Foggy" : "Niebla";
    else if (code >= 51 && code <= 67) desc = en ? "Rain" : "Lluvia";
    else if (code >= 80 && code <= 99) desc = en ? "Showers" : "Lluvia fuerte";
    else desc = en ? "Mild" : "Templado";

    var tNum = temp != null && !isNaN(temp) ? Math.round(Number(temp)) + "°C" : "";
    var texto = (tNum ? tNum + " · " : "") + desc;
    var recomendacion = lluvia
      ? (en ? "Rain in " + cd + ": allow extra travel time." : "Lluvia en " + cd + ": considera salir con tiempo hacia la sede.")
      : "";
    return { texto: texto, desc: desc, temp: temp, lluvia: lluvia, recomendacion: recomendacion, ciudad: cd };
  }

  function leerCacheClima(ciudadId) {
    try {
      var raw = sessionStorage.getItem(PREFIJO_CLIMA + ciudadId);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (!obj || Date.now() - obj.ts > TTL_CLIMA_MS) return null;
      return obj.data;
    } catch (e) { return null; }
  }

  function guardarCacheClima(ciudadId, data) {
    try { sessionStorage.setItem(PREFIJO_CLIMA + ciudadId, JSON.stringify({ ts: Date.now(), data: data })); }
    catch (e) { /* sin almacenamiento */ }
  }

  function obtenerClima(destino, cb) {
    if (typeof destino === "function") {
      cb = destino;
      destino = TULUA;
    }
    var meta = normalizarDestino(destino);
    var cached = leerCacheClima(meta.ciudadId);
    if (cached) { cb(cached); return; }
    if (typeof fetch !== "function") { cb(null); return; }

    var url = "https://api.open-meteo.com/v1/forecast?latitude=" + meta.lat +
      "&longitude=" + meta.lng + "&current=temperature_2m,weather_code,precipitation&timezone=America%2FBogota";

    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 4000) : null;

    fetch(url, ctrl ? { signal: ctrl.signal } : {})
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (json) {
        if (timer) clearTimeout(timer);
        if (!json || !json.current) { cb(null); return; }
        var data = {
          temp: json.current.temperature_2m,
          code: json.current.weather_code,
          precip: json.current.precipitation,
          ciudad: meta.ciudad,
          ciudadId: meta.ciudadId,
          lat: meta.lat,
          lng: meta.lng
        };
        guardarCacheClima(meta.ciudadId, data);
        cb(data);
      })
      .catch(function () {
        if (timer) clearTimeout(timer);
        cb(null);
      });
  }

  function calcularRuta(origen, destino, cb) {
    if (!origen || !destino || typeof fetch !== "function") { cb(null); return; }
    var url = "https://router.project-osrm.org/route/v1/driving/" +
      origen.lng + "," + origen.lat + ";" + destino.lng + "," + destino.lat + "?overview=false";
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 3000) : null;

    fetch(url, ctrl ? { signal: ctrl.signal } : {})
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (json) {
        if (timer) clearTimeout(timer);
        var ruta = json && json.routes && json.routes[0];
        if (!ruta) { cb(null); return; }
        cb({
          km: ruta.distance / 1000,
          minutos: Math.max(2, Math.round(ruta.duration / 60)),
          fuente: "OSRM"
        });
      })
      .catch(function () {
        if (timer) clearTimeout(timer);
        cb(null);
      });
  }

  return {
    interpretarClima: interpretarClima,
    obtenerClima: obtenerClima,
    calcularRuta: calcularRuta
  };
})();
