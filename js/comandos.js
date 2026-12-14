/* TurnoYa · comandos
   Toda modificación de las filas pasa por aquí. El mismo archivo lo ejecutan el navegador (modo local)
   y el servidor (servidor/), así las reglas de permisos, horario y validación no se pueden saltar
   desde la interfaz cuando hay servidor.

   permiso:
     publico     cualquiera
     propio      solo quien pidió el turno
     presencial  kiosco de recepción (con servidor exige sesión de funcionario)
     operacion   cualquier funcionario, dentro de su entidad
     franjas     supervisor o administrador
     simulador   administrador */
TY.comandos = (function () {
  var Q = TY.queue, A = TY.agenda;

  function falla(error) { return { ok: false, error: error }; }
  function texto(v, max) { return String(v == null ? "" : v).replace(/[<>]/g, "").trim().slice(0, max || 80); }

  // ---------- Datos que llegan del formulario: nunca se confía en ellos ----------
  function ciudadano(c) {
    if (!c) return null;
    var nombre = texto(c.nombre), doc = texto(c.docMask, 12), tel = texto(c.telMask, 16);
    if (doc && doc.indexOf("•") !== 0) doc = "••••" + doc.slice(-4);
    if (tel && tel.indexOf("•") < 0) tel = "••• " + tel.slice(-4);
    if (!nombre && !doc && !tel) return null;
    return { nombre: nombre, docMask: doc, telMask: tel };
  }
  // La prioridad se valida de forma automática (demostración); el panel puede revocarla.
  function referenciaValida(ref) { return (String(ref || "").match(/\d/g) || []).length >= 4; }
  function verificacion(v, preferencial) {
    if (!preferencial) return null;
    var metodo = v && ["digital", "archivo", "recepcion"].indexOf(v.metodo) >= 0 ? v.metodo : "recepcion";
    var ref = metodo === "digital" ? texto(v && v.ref, 30) : "";
    var archivo = metodo === "archivo" ? texto(v && v.archivo, 80) : "";
    var estado = metodo === "digital" && referenciaValida(ref) ? "verificado"
      : metodo === "archivo" && archivo ? "soporte-adjunto" : "pendiente-recepcion";
    return { estado: estado, metodo: metodo, ref: ref, archivo: archivo };
  }
  function preferencial(p) { return typeof p === "string" && Object.prototype.hasOwnProperty.call(TY.PREFERENCIAL, p) ? p : null; }

  function dentroDeHorario(fila, now) { return now >= fila.horario.abre && now < fila.horario.cierra; }

  // ---------- Permisos ----------
  function permitido(permiso, entidad, ctx) {
    var s = ctx.sesion;
    if (permiso === "publico") return true;
    if (permiso === "propio") return !ctx.servidor || !!ctx.esPropietario;
    if (permiso === "presencial" && !ctx.servidor) return true;
    if (!s) return false;
    if (s.entidad && s.entidad !== "todas" && entidad && s.entidad !== entidad) return false;
    if (s.rol === "admin") return true;
    if (permiso === "simulador") return false;
    if (permiso === "franjas") return s.rol === "supervisor";
    return true;
  }

  var LISTA = {
    pedirVirtual: ["publico", function (fila, a, ctx) {
      if (!dentroDeHorario(fila, ctx.now)) return falla("La atención está cerrada en este momento.");
      var p = preferencial(a.preferencial);
      return { ok: true, turno: Q.pedirVirtual(fila, a.servicio, p, ctx.now, ciudadano(a.ciudadano), verificacion(a.verificacion, p)) };
    }],
    pedirPresencial: ["presencial", function (fila, a, ctx) {
      if (!dentroDeHorario(fila, ctx.now)) return falla("La atención está cerrada en este momento.");
      var p = preferencial(a.preferencial);
      return { ok: true, turno: Q.pedirPresencial(fila, a.servicio, p, ctx.now, ciudadano(a.ciudadano), verificacion(a.verificacion, p)) };
    }],
    reservarCita: ["publico", function (fila, a, ctx) {
      var p = preferencial(a.preferencial);
      return A.reservar(fila, a.servicio, +a.inicio, p, ctx.now, ciudadano(a.ciudadano), verificacion(a.verificacion, p));
    }],
    checkIn: ["propio", function (fila, a, ctx) {
      if (!ctx.validarCodigoSala(a.codigoSala)) return falla("El código de sala no es correcto.");
      return Q.checkIn(fila, a.codigo, ctx.now);
    }],
    cancelar: ["propio", function (fila, a, ctx) { return Q.cancelar(fila, a.codigo, ctx.now); }],
    reprogramar: ["propio", function (fila, a, ctx) { return A.reprogramar(fila, a.codigo, +a.inicio, ctx.now); }],
    calificar: ["propio", function (fila, a, ctx) { return Q.calificar(fila, a.codigo, a.estrellas, texto(a.comentario, 240), ctx.now); }],

    checkInRecepcion: ["operacion", function (fila, a, ctx) { return Q.checkIn(fila, texto(a.codigo, 8).toUpperCase(), ctx.now); }],
    llamar: ["operacion", function (fila, a, ctx) { return Q.siguiente(fila, +a.modulo, ctx.now); }],
    repetir: ["operacion", function (fila, a, ctx) { return Q.repetir(fila, +a.modulo, ctx.now); }],
    cerrarTurno: ["operacion", function (fila, a, ctx) {
      return Q.cerrar(fila, +a.modulo, a.resultado === "ausente" ? "ausente" : "atendido", ctx.now);
    }],
    transferir: ["operacion", function (fila, a, ctx) { return Q.transferir(fila, +a.modulo, a.destino, ctx.now); }],
    estadoModulo: ["operacion", function (fila, a, ctx) {
      if (["disponible", "pausa", "cerrado"].indexOf(a.estado) < 0) return falla("Estado no válido.");
      return Q.estadoModulo(fila, +a.modulo, a.estado, ctx.now);
    }],
    reactivar: ["operacion", function (fila, a, ctx) { return Q.reactivar(fila, a.codigo, ctx.now); }],
    validarPrioridad: ["operacion", function (fila, a, ctx) { return Q.validarPrioridad(fila, a.codigo, !!a.aprobada, ctx.now); }],
    cancelarCita: ["operacion", function (fila, a, ctx) { return Q.cancelar(fila, a.codigo, ctx.now, true); }],
    cerrarFranja: ["franjas", function (fila, a) { A.cerrarFranja(fila, +a.inicio, !!a.cerrar); return { ok: true }; }]
  };
  var GLOBALES = {
    simulador: ["simulador", function (est, a) {
      if (typeof a.llegadas === "boolean") est.simulador = a.llegadas;
      if (typeof a.automatico === "boolean") est.automatico = a.automatico;
      return { ok: true };
    }]
  };
  var CREAN = ["pedirVirtual", "pedirPresencial", "reservarCita"];

  /* ctx: { now, sesion, servidor, esPropietario, validarCodigoSala(codigo) } */
  function ejecutar(est, nombre, args, ctx) {
    args = args || {};
    if (GLOBALES[nombre]) {
      if (!permitido(GLOBALES[nombre][0], null, ctx)) return falla("No tienes permiso para esta acción.");
      return GLOBALES[nombre][1](est, args, ctx);
    }
    if (!Object.prototype.hasOwnProperty.call(LISTA, nombre)) return falla("Acción desconocida.");
    var ent = TY.entidad(args.entidad);
    if (!ent || !est.entidades[ent.id]) return falla("Entidad inexistente.");
    if (!permitido(LISTA[nombre][0], ent.id, ctx)) return falla("No tienes permiso para esta acción.");
    if (CREAN.indexOf(nombre) >= 0 && !TY.servicio(ent, args.servicio)) return falla("Servicio inexistente.");
    var fila = est.entidades[ent.id];
    est.serie = est.serie || {};
    return Q.conSerie(est.serie, function () { return LISTA[nombre][1](fila, args, ctx); });
  }

  return { ejecutar: ejecutar, permitido: permitido, referenciaValida: referenciaValida, dentroDeHorario: dentroDeHorario };
})();
