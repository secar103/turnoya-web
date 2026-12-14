/* TurnoYa · almacenamiento
   El estado de todas las filas vive en localStorage (clave ty-filas-v2) y se comparte entre pestañas
   del mismo navegador. Si el navegador lo bloquea, funciona solo dentro de la página.
   Todo el acceso pasa por esta capa: para usar un servidor más adelante solo hay que cambiarla. */
TY.store = (function () {
  var C = TY.config, MIN = C.MIN;
  var memoria = {};

  function leer(clave) {
    var texto = null;
    try { texto = localStorage.getItem(clave); } catch (e) { texto = memoria[clave] || null; }
    try { return texto ? JSON.parse(texto) : null; } catch (e) { return null; }
  }
  function escribir(clave, valor) {
    var texto = JSON.stringify(valor);
    memoria[clave] = texto;
    try { localStorage.setItem(clave, texto); } catch (e) { /* solo en memoria */ }
  }

  function diaLocal(now) { var d = new Date(now); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }

  // Horario de atención del día (ver TY.config.HORARIO)
  function horarioDelDia(now) {
    function hoy(hhmm) { var p = hhmm.split(":"), d = new Date(now); d.setHours(+p[0], +p[1], 0, 0); return d.getTime(); }
    return { abre: hoy(C.HORARIO.abre), cierra: hoy(C.HORARIO.cierra) };
  }

  function crear(now) {
    var est = { v: 7, dia: diaLocal(now), creado: now, ultimoTick: now, simulador: true, automatico: false, entidades: {} };
    TY.ENTIDADES.forEach(function (ent) { est.entidades[ent.id] = TY.queue.crearFila(ent, horarioDelDia(now)); });
    TY.simulador.sembrar(est, now);
    return est;
  }

  // Se reinicia si no existe, si es de otra versión o si es de otro día
  function estado(now) {
    now = now || Date.now();
    var est = leer(C.CLAVE);
    if (!est || est.v !== 7 || est.dia !== diaLocal(now)) {
      est = crear(now);
      escribir(C.CLAVE, est);
      escribir(C.CLAVE_MIS, []);
    } else {
      var cambio = false;
      TY.ENTIDADES.forEach(function (ent) {
        if (!est.entidades[ent.id]) {
          est.entidades[ent.id] = TY.queue.crearFila(ent, horarioDelDia(now));
          cambio = true;
        }
      });
      if (cambio) escribir(C.CLAVE, est);
    }
    return est;
  }
  // Lee el estado más reciente, aplica un cambio y lo guarda
  function modificar(cambio) {
    var est = estado();
    var resultado = cambio(est);
    escribir(C.CLAVE, est);
    return resultado;
  }
  function reiniciar() { escribir(C.CLAVE, crear(Date.now())); escribir(C.CLAVE_MIS, []); }

  // Reserva de hora con doble verificación: si otra pestaña tomó la última plaza al mismo tiempo, se deshace
  function reservarCita(entId, letra, inicio, preferencial, ciudadano, verificacion) {
    var r = modificar(function (est) {
      return TY.agenda.reservar(est.entidades[entId], letra, inicio, preferencial, Date.now(), ciudadano, verificacion);
    });
    if (!r.ok) return r;
    var fila = estado().entidades[entId], cap = TY.agenda.capacidad(fila, letra).citas;
    var iguales = TY.queue.lista(fila).filter(function (t) {
      return t.cita && t.cita.servicio === letra && t.cita.inicio === inicio && t.estado !== "cancelado";
    }).sort(function (a, b) { return (a.pedido - b.pedido) || a.codigo.localeCompare(b.codigo); });
    if (iguales.length > cap && iguales.slice(0, cap).every(function (t) { return t.codigo !== r.turno.codigo; })) {
      modificar(function (est) { var t = est.entidades[entId].turnos[r.turno.codigo]; if (t) { t.estado = "cancelado"; t.horaFin = Date.now(); } });
      return { ok: false, error: "Esa hora se acaba de ocupar." };
    }
    return r;
  }

  // --- Mis turnos (este dispositivo) ---
  function misTurnos() { return leer(C.CLAVE_MIS) || []; }
  function guardarMisTurnos(lista) { escribir(C.CLAVE_MIS, lista); }

  // --- Código de sala: 4 dígitos que cambian cada 30 min y solo se ven en el kiosco o en la pantalla ---
  function codigoSala(now, atras) {
    var ventana = Math.floor(now / (30 * MIN)) - (atras || 0);
    var s = "turnoya:" + diaLocal(now) + ":" + ventana, h = 7;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return String(1000 + h % 9000);
  }
  function validarCodigoSala(codigo, now) {
    codigo = String(codigo || "").trim();
    return codigo === codigoSala(now, 0) || codigo === codigoSala(now, 1);
  }

  // Cierra lo vencido y, con el simulador, mueve las filas. Devuelve true si algo cambió.
  function tick() {
    var now = Date.now(), est = estado(now);
    if (now - est.ultimoTick < C.INTERVALO_SIM) return false;
    est.ultimoTick = now;
    TY.ENTIDADES.forEach(function (ent) { TY.queue.barrido(est.entidades[ent.id], now); });
    if (est.simulador) TY.simulador.paso(est, now);
    escribir(C.CLAVE, est);
    return true;
  }

  // Redibuja cuando otra pestaña cambia el estado y cada segundo (llegan personas, pasa el tiempo)
  function suscribir(dibujar) {
    window.addEventListener("storage", function (e) {
      if (e.key === C.CLAVE || e.key === C.CLAVE_MIS || e.key === null) dibujar();
    });
    setInterval(function () { tick(); dibujar(); }, 1000);
  }

  return {
    estado: estado, modificar: modificar, reiniciar: reiniciar, reservarCita: reservarCita,
    misTurnos: misTurnos, guardarMisTurnos: guardarMisTurnos,
    codigoSala: codigoSala, validarCodigoSala: validarCodigoSala,
    tick: tick, suscribir: suscribir, diaLocal: diaLocal
  };
})();
