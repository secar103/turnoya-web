/* TurnoYa · agenda de citas (turno virtual con hora escogida). Lógica pura, sin DOM.
   - La entidad tiene un horario (fila.horario = { abre, cierra } en ms) dividido en franjas.
   - Cada franja admite un número limitado de citas por servicio; el resto de la capacidad queda libre
     para quienes llegan sin cita (CUOTA_CITAS).
   - Solo se ofrecen las franjas a las que la cola actual puede llegar a tiempo (factibilidad). */
TY.agenda = (function () {
  var C = TY.config, MIN = C.MIN;
  var Q = TY.queue;

  function franjas(fila) {
    var h = fila.horario, paso = C.FRANJA_MIN * MIN, out = [];
    for (var f = h.abre; f + paso <= h.cierra; f += paso) out.push(f);
    return out;
  }
  function modulosServicio(fila, letra) {
    return fila.modulos.filter(function (mod) { return mod.servicios.indexOf(letra) >= 0 && mod.estado !== "cerrado"; }).length;
  }
  // Cupos por franja: total y reservados para citas
  function capacidad(fila, letra) {
    var mods = Math.max(1, modulosServicio(fila, letra));
    var total = Math.floor(C.FRANJA_MIN * mods / C.T_PROM_AGENDA);
    return { total: total, citas: Math.max(1, Math.floor(total * C.CUOTA_CITAS)) };
  }
  // Se cuenta al vuelo (no hay contador aparte que pueda desincronizarse)
  function ocupadas(fila, letra, inicio) {
    return Q.lista(fila).filter(function (t) {
      return t.cita && t.cita.servicio === letra && t.cita.inicio === inicio && t.estado !== "cancelado";
    }).length;
  }
  function backlogMin(fila, letra, now) {
    var esperando = Q.lista(fila).filter(function (t) { return t.servicio === letra && t.estado === "en-sala"; }).length;
    var mods = Math.max(1, Q.modulosActivos(fila, letra).length);
    return Math.ceil(esperando / mods) * Q.promedio(fila, letra);
  }

  // ¿Se puede reservar esa franja? { ok, motivo }  motivo: pasada | pronto | lejos | cerrada | llena | inviable
  function ofrecible(fila, letra, inicio, now) {
    if (franjas(fila).indexOf(inicio) < 0) return { ok: false, motivo: "pasada" };
    if (inicio < now) return { ok: false, motivo: "pasada" };
    if (inicio < now + C.ANTELACION_MIN * MIN) return { ok: false, motivo: "pronto" };
    if (modulosServicio(fila, letra) === 0 || fila.franjasCerradas[inicio]) return { ok: false, motivo: "cerrada" };
    if (ocupadas(fila, letra, inicio) >= capacidad(fila, letra).citas) return { ok: false, motivo: "llena" };
    if (inicio < now + (backlogMin(fila, letra, now) - C.HOLGURA_BACKLOG) * MIN) return { ok: false, motivo: "inviable" };
    return { ok: true, motivo: null };
  }

  // Franjas futuras del servicio en una sola pasada O(S + T)
  function listar(fila, letra, now) {
    var cap = capacidad(fila, letra).citas;
    var modsOk = modulosServicio(fila, letra) > 0;
    var minInicioPronto = now + C.ANTELACION_MIN * MIN;
    var minBacklog = now + (backlogMin(fila, letra, now) - C.HOLGURA_BACKLOG) * MIN;
    var occ = {};
    Q.lista(fila).forEach(function (t) {
      if (t.cita && t.cita.servicio === letra && t.estado !== "cancelado") {
        occ[t.cita.inicio] = (occ[t.cita.inicio] || 0) + 1;
      }
    });
    return franjas(fila).filter(function (f) { return f >= now; }).map(function (f) {
      var usadas = occ[f] || 0;
      var motivo = null;
      if (f < minInicioPronto) motivo = "pronto";
      else if (!modsOk || fila.franjasCerradas[f]) motivo = "cerrada";
      else if (usadas >= cap) motivo = "llena";
      else if (f < minBacklog) motivo = "inviable";
      return { inicio: f, ok: motivo === null, motivo: motivo, libres: Math.max(0, cap - usadas) };
    });
  }

  function reservar(fila, letra, inicio, preferencial, now, ciudadano, verificacion) {
    var o = ofrecible(fila, letra, inicio, now);
    if (!o.ok) return { ok: false, error: o.motivo === "llena" ? "Esa hora se acaba de ocupar." : "Esa hora ya no está disponible." };
    var t = Q.nuevoTurno(fila, letra, {
      origen: "virtual", preferencial: preferencial, estado: "agendado",
      cita: { inicio: inicio, servicio: letra, reprog: 0 },
      ciudadano: ciudadano || null,
      verificacion: verificacion || null
    }, now);
    return { ok: true, turno: t };
  }

  function reprogramar(fila, codigo, nuevoInicio, now) {
    var t = fila.turnos[codigo];
    if (!t || t.estado !== "agendado") return { ok: false, error: "Solo se puede cambiar la hora antes de confirmar tu llegada." };
    if (now > t.cita.inicio - C.CORTE_CAMBIOS * MIN) return { ok: false, error: "Ya no se puede cambiar: faltan menos de " + C.CORTE_CAMBIOS + " minutos." };
    if (t.cita.reprog >= C.MAX_REPROG) return { ok: false, error: "Ya cambiaste la hora " + C.MAX_REPROG + " veces." };
    if (nuevoInicio === t.cita.inicio) return { ok: false, error: "Elige una hora distinta." };
    var o = ofrecible(fila, t.cita.servicio, nuevoInicio, now);
    if (!o.ok) return { ok: false, error: "Esa hora no está disponible." };
    t.historial.push({ e: "reprogramado", t: now, de: t.cita.inicio, a: nuevoInicio });
    t.cita.inicio = nuevoInicio; t.cita.reprog++;
    return { ok: true, turno: t };
  }

  function cerrarFranja(fila, inicio, cerrar) {
    if (cerrar) fila.franjasCerradas[inicio] = true; else delete fila.franjasCerradas[inicio];
  }

  // Citas que aún no llegan, ordenadas por hora
  function proximas(fila) {
    return Q.lista(fila).filter(function (t) { return t.estado === "agendado"; })
      .sort(function (a, b) { return a.cita.inicio - b.cita.inicio; });
  }

  return {
    franjas: franjas, capacidad: capacidad, ocupadas: ocupadas, ofrecible: ofrecible, listar: listar,
    reservar: reservar, reprogramar: reprogramar, cerrarFranja: cerrarFranja, proximas: proximas
  };
})();
