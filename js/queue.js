/* TurnoYa · motor de la cola (lógica pura, sin DOM)
   Todas las funciones reciben la «fila» de una entidad y la hora «now» (ms). Así se pueden probar
   con relojes inventados (tests/queue.test.html) y no dependen del navegador.

   PRIORIDAD
     clave = elegibleDesde − bonos          (menor clave = se llama antes)
       bonos: preferencial −30 min · presencial −10 min · cita puntual −15 min
     Desempate: clave → elegibleDesde → número del turno.
   Todos los turnos esperan al mismo ritmo, así que el orden entre dos turnos presentes no cambia con
   el tiempo: solo se insertan los nuevos. A un turno normal únicamente lo pueden adelantar quienes
   llegan dentro de los 40 minutos siguientes a su clave, por lo que nadie queda esperando para siempre. */
TY.queue = (function () {
  var C = TY.config;
  function m(min) { return min * C.MIN; }
  function bonoPref(t) { return t.preferencial ? C.BONO_PREF : 0; }
  function evento(t, e, now, extra) {
    var ev = { e: e, t: now };
    if (extra) for (var k in extra) ev[k] = extra[k];
    t.historial.push(ev);
  }
  function lista(fila) { return Object.keys(fila.turnos).map(function (k) { return fila.turnos[k]; }); }
  function numeroDe(t) { return parseInt(t.codigo.slice(1), 10) || 0; }
  function falla(error) { return { ok: false, error: error }; }

  // ---------- Creación ----------
  function crearFila(ent, horario) {
    var contador = {};
    ent.servicios.forEach(function (s) { contador[s.letra] = 0; });
    return {
      contador: contador,
      turnos: {},
      modulos: ent.servicios.map(function (s, i) { return { numero: i + 1, servicios: [s.letra], estado: "disponible", turno: null }; }),
      ultimoLlamado: null,
      horario: horario,
      franjasCerradas: {}
    };
  }

  // Serie compartida por todas las sedes del día: evita que dos sedes repitan un código
  var serie = null;
  function conSerie(s, fn) {
    var antes = serie;
    serie = s;
    try { return fn(); } finally { serie = antes; }
  }

  function nuevoTurno(fila, letra, datos, now) {
    var n = (fila.contador[letra] || 0) + 1;
    if (serie) n = serie[letra] = Math.max((serie[letra] || 0) + 1, n);
    fila.contador[letra] = n;
    var t = {
      codigo: letra + String(fila.contador[letra]).padStart(3, "0"),
      servicio: letra,
      origen: datos.origen,                 // "presencial" | "virtual"
      preferencial: datos.preferencial || null,
      estado: datos.estado,                 // agendado | en-camino | en-sala | llamado | atendido | ausente | cancelado | no-llego
      pedido: now,
      cita: datos.cita || null,             // { inicio, servicio, reprog }
      ciudadano: datos.ciudadano || null,   // { nombre, docMask }
      verificacion: datos.verificacion || null, // { estado, metodo, ref, archivo }
      calificacion: null,                   // { estrellas, comentario, ts }
      checkIn: null, elegibleDesde: null, clave: null,
      llamadas: 0, modulo: null, horaLlamado: null, horaFin: null, esperaMs: null, ausenteEn: null,
      reactivado: false, tarde: false, historial: []
    };
    evento(t, "pedido", now, { origen: t.origen });
    fila.turnos[t.codigo] = t;
    return t;
  }

  // Presencial: llega a la sala y ya es elegible
  function pedirPresencial(fila, letra, preferencial, now, ciudadano, verificacion) {
    var t = nuevoTurno(fila, letra, { origen: "presencial", preferencial: preferencial, estado: "en-sala", ciudadano: ciudadano, verificacion: verificacion }, now);
    t.checkIn = now; t.elegibleDesde = now;
    t.clave = now - C.BONO_PRESENCIAL - bonoPref(t);
    return t;
  }
  // Virtual sin hora: queda «en camino» hasta confirmar la llegada
  function pedirVirtual(fila, letra, preferencial, now, ciudadano, verificacion) {
    return nuevoTurno(fila, letra, { origen: "virtual", preferencial: preferencial, estado: "en-camino", ciudadano: ciudadano, verificacion: verificacion }, now);
  }

  // ---------- Check-in ----------
  function checkIn(fila, codigo, now) {
    var t = fila.turnos[codigo];
    if (!t) return falla("No encontramos ese turno.");
    if (t.estado === "en-sala" || t.estado === "llamado") return falla("Ya confirmaste tu llegada.");
    if (t.estado === "en-camino") {
      t.elegibleDesde = now;
      t.clave = now - bonoPref(t);
    } else if (t.estado === "agendado") {
      var ini = t.cita.inicio;
      if (now < ini - m(C.CHECKIN_ABRE)) return { ok: false, error: "Aún es temprano.", abre: ini - m(C.CHECKIN_ABRE) };
      if (now > ini + m(C.LIMITE_TARDE)) return falla("Tu cita venció.");
      if (now <= ini + m(C.TOLERANCIA)) {          // puntual (o temprano): la clave depende de la hora de la cita
        t.elegibleDesde = ini;
        t.clave = ini - C.BONO_CITA - bonoPref(t);
      } else {                                      // tarde: entra como un turno presencial normal
        t.tarde = true;
        t.elegibleDesde = now;
        t.clave = now - C.BONO_PRESENCIAL - bonoPref(t);
      }
    } else {
      return falla("Este turno ya no está activo.");
    }
    t.estado = "en-sala";
    t.checkIn = now;
    evento(t, "check-in", now, { tarde: t.tarde });
    return { ok: true, turno: t };
  }

  // ---------- Consultas ----------
  // ¿Se puede llamar ahora? Una cita en sala se llama desde 5 min antes de su hora
  function llamable(t, now) {
    return t.estado === "en-sala" && (!t.cita || t.tarde || now >= t.cita.inicio - m(C.ADELANTO_LLAMADO));
  }
  function comparar(a, b) {
    return (a.clave - b.clave) || (a.elegibleDesde - b.elegibleDesde) || (numeroDe(a) - numeroDe(b));
  }
  // Turnos en sala de varios servicios, en el orden en que se llamarán
  function enOrden(fila, letras, now, soloLlamables) {
    return lista(fila).filter(function (t) {
      return letras.indexOf(t.servicio) >= 0 && (soloLlamables ? llamable(t, now) : t.estado === "en-sala");
    }).sort(comparar);
  }
  function modulosActivos(fila, letra) {
    return fila.modulos.filter(function (mod) { return mod.estado === "disponible" && mod.servicios.indexOf(letra) >= 0; });
  }

  // Promedio móvil de atención (minutos), suavizado con el valor inicial
  function promedio(fila, letra) {
    var hechos = lista(fila).filter(function (t) { return t.estado === "atendido" && t.servicio === letra && t.horaFin && t.horaLlamado; })
      .sort(function (a, b) { return b.horaFin - a.horaFin; }).slice(0, C.PROMEDIO_MUESTRAS);
    var suma = 0;
    hechos.forEach(function (t) { suma += (t.horaFin - t.horaLlamado) / C.MIN; });
    return (suma + C.MINUTOS_POR_TURNO * 3) / (hechos.length + 3);
  }

  function claveProyectada(t, now) {
    if (t.clave != null) return t.clave;
    if (t.estado === "agendado") return t.cita.inicio - C.BONO_CITA - bonoPref(t);
    return now - bonoPref(t);   // en camino: como si llegara ahora
  }

  // Tiempo estimado: personas con mejor clave delante (las citas futuras cuentan × P_ASISTE) ÷ módulos × promedio
  function eta(fila, t, now) {
    var mias = claveProyectada(t, now), delante = 0;
    lista(fila).forEach(function (o) {
      if (o === t || o.servicio !== t.servicio) return;
      if (o.estado === "en-sala") { if (comparar(o, t.clave != null ? t : { clave: mias, elegibleDesde: now, codigo: t.codigo }) < 0) delante++; }
      else if (o.estado === "agendado" && claveProyectada(o, now) < mias) delante += C.P_ASISTE;
    });
    delante = Math.ceil(delante - 1e-9);
    var activos = modulosActivos(fila, t.servicio);
    if (!activos.length) return { delante: delante, modulos: 0, minutos: null, estimada: null };
    var ocupados = activos.every(function (mod) { return mod.turno; });
    var prom = promedio(fila, t.servicio);
    var minutos = Math.ceil(delante / activos.length) * prom + (ocupados ? Math.round(prom / 2) : 0);
    minutos = Math.round(minutos);
    var estimada = now + minutos * C.MIN;
    if (t.estado === "agendado") estimada = Math.max(t.cita.inicio, estimada);
    return { delante: delante, modulos: activos.length, minutos: minutos, estimada: estimada };
  }

  function buscarTurno(entidades, codigo) {
    var cod = String(codigo || "").trim().toUpperCase();
    if (!cod || !entidades) return null;
    var ids = Object.keys(entidades);
    for (var i = 0; i < ids.length; i++) {
      var fila = entidades[ids[i]];
      if (fila && fila.turnos && fila.turnos[cod]) return { entidadId: ids[i], turno: fila.turnos[cod] };
    }
    return null;
  }

  // ---------- Acciones del operador ----------
  function marcarLlamado(fila, t, numero, now) {
    var prev = fila.ultimoLlamado;
    fila.ultimoLlamado = { codigo: t.codigo, servicio: t.servicio, modulo: numero, llamadas: t.llamadas, ts: now, seq: (prev && prev.seq || 0) + 1 };
  }

  function siguiente(fila, numero, now) {
    var mod = fila.modulos[numero - 1];
    if (!mod) return falla("Módulo inexistente.");
    if (mod.estado !== "disponible") return falla("El módulo no está disponible.");
    if (mod.turno) return falla("Termina primero el turno actual.");
    var t = enOrden(fila, mod.servicios, now, true)[0];
    if (!t) return { ok: true, turno: null };
    t.estado = "llamado"; t.llamadas = 1; t.modulo = numero; t.horaLlamado = now;
    if (t.esperaMs == null) t.esperaMs = Math.max(0, now - t.elegibleDesde);
    mod.turno = t.codigo;
    evento(t, "llamado", now, { modulo: numero });
    marcarLlamado(fila, t, numero, now);
    return { ok: true, turno: t };
  }

  function repetir(fila, numero, now) {
    var mod = fila.modulos[numero - 1], t = mod && mod.turno && fila.turnos[mod.turno];
    if (!t) return falla("No hay turno en este módulo.");
    if (t.llamadas >= C.MAX_LLAMADOS) return falla("Ya se llamó " + C.MAX_LLAMADOS + " veces.");
    t.llamadas++;
    evento(t, "rellamado", now, { modulo: numero });
    marcarLlamado(fila, t, numero, now);
    return { ok: true, turno: t };
  }

  // resultado: "atendido" | "ausente"
  function cerrar(fila, numero, resultado, now) {
    var mod = fila.modulos[numero - 1], t = mod && mod.turno && fila.turnos[mod.turno];
    if (!t) return falla("No hay turno en este módulo.");
    mod.turno = null;
    t.estado = resultado; t.horaFin = now; t.modulo = numero;
    if (resultado === "ausente") t.ausenteEn = now;
    evento(t, resultado, now, { modulo: numero });
    return { ok: true, turno: t };
  }

  // El ausente que llega pronto vuelve con su clave original (queda cerca del frente). Una sola vez.
  function reactivar(fila, codigo, now) {
    var t = fila.turnos[codigo];
    if (!t || t.estado !== "ausente") return falla("Ese turno no está marcado como ausente.");
    if (t.reactivado) return falla("Este turno ya se reactivó una vez.");
    if (now - t.ausenteEn > C.REACTIVAR_MAX) return falla("Pasaron más de " + (C.REACTIVAR_MAX / C.MIN) + " minutos.");
    t.estado = "en-sala"; t.llamadas = 0; t.modulo = null; t.reactivado = true;
    evento(t, "reactivado", now);
    return { ok: true, turno: t };
  }

  // Pasa el turno activo a otra cola; conserva código, clave, prioridad e historial
  function transferir(fila, numero, letraDestino, now) {
    var mod = fila.modulos[numero - 1], t = mod && mod.turno && fila.turnos[mod.turno];
    if (!t) return falla("No hay turno en este módulo.");
    if (!Object.prototype.hasOwnProperty.call(fila.contador, letraDestino)) return falla("Servicio inexistente.");
    if (letraDestino === t.servicio) return falla("Elige otro servicio.");
    var de = t.servicio;
    mod.turno = null;
    t.servicio = letraDestino; t.estado = "en-sala"; t.llamadas = 0; t.modulo = null;
    evento(t, "transferido", now, { de: de, a: letraDestino });
    return { ok: true, turno: t };
  }

  // estado: "disponible" | "pausa" | "cerrado". No se puede pausar o cerrar con un turno en curso.
  function estadoModulo(fila, numero, estado, now) {
    var mod = fila.modulos[numero - 1];
    if (!mod) return falla("Módulo inexistente.");
    if (estado !== "disponible" && mod.turno) return falla("Finaliza o transfiere el turno actual antes de cambiar el módulo.");
    mod.estado = estado;
    var afectadas = 0;
    if (estado === "cerrado") {
      lista(fila).forEach(function (t) {
        if (t.estado === "agendado" && mod.servicios.indexOf(t.servicio) >= 0 &&
            !fila.modulos.some(function (o) { return o !== mod && o.estado !== "cerrado" && o.servicios.indexOf(t.servicio) >= 0; })) afectadas++;
      });
    }
    return { ok: true, afectadas: afectadas };
  }

  // ---------- Ciudadano ----------
  function cancelar(fila, codigo, now, forzar) {
    var t = fila.turnos[codigo];
    if (!t) return falla("No encontramos ese turno.");
    if (["agendado", "en-camino", "en-sala"].indexOf(t.estado) < 0) return falla("Este turno ya no se puede cancelar.");
    if (t.estado === "agendado" && !forzar && now > t.cita.inicio - m(C.CORTE_CAMBIOS)) {
      return falla("Ya no se puede cancelar: faltan menos de " + C.CORTE_CAMBIOS + " minutos para tu hora.");
    }
    t.estado = "cancelado"; t.horaFin = now;
    evento(t, "cancelado", now);
    return { ok: true, turno: t };
  }

  function calificar(fila, codigo, estrellas, comentario, now) {
    var t = fila.turnos[codigo];
    if (!t || t.estado !== "atendido") return falla("Solo se pueden calificar turnos ya atendidos.");
    var val = Math.round(Number(estrellas));
    if (isNaN(val) || val < 1 || val > 5) return falla("Selecciona entre 1 y 5 estrellas.");
    t.calificacion = { estrellas: val, comentario: String(comentario || "").trim().slice(0, 240), ts: now || Date.now() };
    evento(t, "calificado", t.calificacion.ts, { estrellas: val });
    return { ok: true, turno: t };
  }

  function validarPrioridad(fila, codigo, aprobada, now) {
    var t = fila.turnos[codigo];
    if (!t || !t.preferencial) return falla("Este turno no tiene prioridad preferencial activa.");
    var ts = now || Date.now();
    if (aprobada) {
      t.verificacion = {
        estado: "verificado",
        metodo: "recepcion",
        ref: (t.verificacion && t.verificacion.ref) || "Validado en sala",
        archivo: (t.verificacion && t.verificacion.archivo) || ""
      };
      evento(t, "prioridad-validada", ts);
      return { ok: true, turno: t };
    }
    t.preferencial = null;
    t.verificacion = { estado: "rechazada", metodo: "recepcion", ref: "", archivo: "" };
    if (t.clave != null) t.clave += C.BONO_PREF;
    evento(t, "prioridad-revocada", ts);
    return { ok: true, turno: t };
  }

  // Cierra lo que venció: citas que no llegaron y turnos «en camino» sin check-in
  function barrido(fila, now) {
    var cambios = 0;
    lista(fila).forEach(function (t) {
      var vencido = (t.estado === "agendado" && now > t.cita.inicio + m(C.LIMITE_TARDE)) ||
                    (t.estado === "en-camino" && now - t.pedido > C.VENCE_CAMINO);
      if (vencido) { t.estado = "no-llego"; t.horaFin = now; evento(t, "no-llego", now); cambios++; }
    });
    return cambios;
  }

  // ---------- Métricas del día ----------
  function metricas(fila) {
    var ts = lista(fila), r = {
      atendidos: 0, ausentes: 0, cancelados: 0, noLlegaron: 0,
      enSala: 0, enCamino: 0, agendados: 0, enAtencion: 0,
      esperaMin: null, atencionMin: null,
      total: ts.length, tasaAtencion: null, tasaVirtual: null, cumplimientoSla: null,
      satisfaccionProm: null, satisfaccionCount: 0, porServicio: []
    };
    var esperas = [], duraciones = [], califs = [], virtuales = 0, slaOk = 0;
    var slaMax = (C.SLA_ESPERA_MIN || 15);
    var srvMap = {};
    Object.keys(fila.contador || {}).forEach(function (letra) {
      srvMap[letra] = { letra: letra, total: 0, atendidos: 0, enSala: 0, ausentes: 0, esperaSum: 0, esperaN: 0, esperaMin: null };
    });

    ts.forEach(function (t) {
      if (t.origen === "virtual") virtuales++;
      if (t.estado === "atendido") r.atendidos++;
      else if (t.estado === "ausente") r.ausentes++;
      else if (t.estado === "cancelado") r.cancelados++;
      else if (t.estado === "no-llego") r.noLlegaron++;
      else if (t.estado === "en-sala") r.enSala++;
      else if (t.estado === "en-camino") r.enCamino++;
      else if (t.estado === "agendado") r.agendados++;
      else if (t.estado === "llamado") r.enAtencion++;

      var sp = srvMap[t.servicio];
      if (sp) {
        sp.total++;
        if (t.estado === "atendido") sp.atendidos++;
        else if (t.estado === "en-sala") sp.enSala++;
        else if (t.estado === "ausente") sp.ausentes++;
      }

      if (t.esperaMs != null) {
        var eMin = t.esperaMs / C.MIN;
        esperas.push(eMin);
        if (eMin <= slaMax) slaOk++;
        if (sp) { sp.esperaSum += eMin; sp.esperaN++; }
      }
      if (t.estado === "atendido" && t.horaLlamado && t.horaFin) duraciones.push((t.horaFin - t.horaLlamado) / C.MIN);
      if (t.calificacion && t.calificacion.estrellas) califs.push(t.calificacion.estrellas);
    });

    function media(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }
    r.esperaMin = media(esperas);
    r.atencionMin = media(duraciones);
    var cerrados = r.atendidos + r.ausentes + r.noLlegaron + r.cancelados;
    r.tasaAtencion = cerrados ? Math.round((r.atendidos / cerrados) * 100) : null;
    r.tasaVirtual = ts.length ? Math.round((virtuales / ts.length) * 100) : null;
    r.cumplimientoSla = esperas.length ? Math.round((slaOk / esperas.length) * 100) : null;
    r.satisfaccionCount = califs.length;
    r.satisfaccionProm = media(califs);

    Object.keys(srvMap).forEach(function (letra) {
      var s = srvMap[letra];
      s.esperaMin = s.esperaN ? s.esperaSum / s.esperaN : null;
      r.porServicio.push({ letra: s.letra, total: s.total, atendidos: s.atendidos, enSala: s.enSala, ausentes: s.ausentes, esperaMin: s.esperaMin });
    });
    return r;
  }

  return {
    conSerie: conSerie, lista: lista, nuevoTurno: nuevoTurno, crearFila: crearFila,
    pedirPresencial: pedirPresencial, pedirVirtual: pedirVirtual, checkIn: checkIn,
    llamable: llamable, comparar: comparar, enOrden: enOrden, modulosActivos: modulosActivos,
    promedio: promedio, claveProyectada: claveProyectada, eta: eta, buscarTurno: buscarTurno,
    siguiente: siguiente, repetir: repetir, cerrar: cerrar, reactivar: reactivar, transferir: transferir,
    estadoModulo: estadoModulo, cancelar: cancelar, calificar: calificar, validarPrioridad: validarPrioridad, barrido: barrido, metricas: metricas
  };
})();
