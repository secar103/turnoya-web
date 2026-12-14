/* TurnoYa · almacenamiento y acceso a datos. Es la única capa que sabe si hay servidor.
   - Sin servidor (GitHub Pages, doble clic): las filas viven en localStorage y se comparten entre
     pestañas del mismo navegador. Es un modo de demostración.
   - Con servidor (servidor/servidor.js): el estado, las sesiones y los permisos están en el servidor;
     aquí solo queda una copia de lectura y los códigos de «mis turnos».
   Las páginas esperan a S.listo() antes de dibujar y modifican datos solo con S.ejecutar(). */
TY.store = (function () {
  var C = TY.config, MIN = C.MIN;
  var memoria = {};
  var REMOTO = !!(TY.entorno && TY.entorno.servidor);
  var espejo = null, sinConexion = false, redibujar = [];

  function leer(clave) {
    var txt = null;
    try { txt = localStorage.getItem(clave); } catch (e) { txt = memoria[clave] || null; }
    try { return txt ? JSON.parse(txt) : null; } catch (e) { return null; }
  }
  function escribir(clave, valor) {
    var txt = JSON.stringify(valor);
    memoria[clave] = txt;
    try { localStorage.setItem(clave, txt); } catch (e) { /* solo en memoria */ }
  }

  function diaLocal(now) { var d = new Date(now); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }

  // Horario de atención del día (ver TY.config.HORARIO)
  function horarioDelDia(now) {
    function hoy(hhmm) { var p = hhmm.split(":"), d = new Date(now); d.setHours(+p[0], +p[1], 0, 0); return d.getTime(); }
    return { abre: hoy(C.HORARIO.abre), cierra: hoy(C.HORARIO.cierra) };
  }

  function filasVacias(now) {
    var est = { v: 7, dia: diaLocal(now), creado: now, ultimoTick: now, simulador: false, automatico: false, serie: {}, entidades: {} };
    TY.ENTIDADES.forEach(function (ent) { est.entidades[ent.id] = TY.queue.crearFila(ent, horarioDelDia(now)); });
    return est;
  }
  function crear(now) {
    var est = filasVacias(now);
    est.simulador = true;
    TY.simulador.sembrar(est, now);
    return est;
  }

  // Modo local: se reinicia si no existe, si es de otra versión o si es de otro día
  function estado(now) {
    if (REMOTO) return espejo ? espejo.estado : filasVacias(Date.now());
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
  function modificar(cambio) {
    var est = estado();
    var resultado = cambio(est);
    escribir(C.CLAVE, est);
    return resultado;
  }

  // --- Mis turnos (este dispositivo) ---
  function misTurnos() { return leer(C.CLAVE_MIS) || []; }
  function guardarMisTurnos(lista) { escribir(C.CLAVE_MIS, lista); }
  function recordar(entidad, codigo, token) {
    var mis = misTurnos().filter(function (m) { return m.entidad !== entidad; });
    var turno = { entidad: entidad, codigo: codigo };
    if (token) turno.token = token;
    mis.push(turno);
    guardarMisTurnos(mis);
    // Historial del día: permite borrar también los datos de turnos que ya se reemplazaron
    var hoy = diaLocal(Date.now());
    var todos = emitidos().filter(function (m) { return m.dia === hoy; });
    todos.push({ entidad: entidad, codigo: codigo, token: token, dia: hoy });
    escribir(C.CLAVE_EMITIDOS, todos);
  }
  function emitidos() { return leer(C.CLAVE_EMITIDOS) || []; }
  // Con servidor, un turno guardado solo vale si el servidor lo reconoce como propio
  function esValido(est, m) {
    var t = est.entidades[m.entidad] && est.entidades[m.entidad].turnos[m.codigo];
    return !!t && (!REMOTO || !!t.mio);
  }
  function limpiarMisTurnos() {
    var mis = misTurnos();
    if (REMOTO && !espejo) return [];
    var est = estado(), vivos = mis.filter(function (m) { return esValido(est, m); });
    // Con servidor la copia local puede ir atrasada: se filtra lo que se muestra, pero no se borra nada
    if (!REMOTO && vivos.length !== mis.length) guardarMisTurnos(vivos);
    return vivos;
  }

  // ---------- Servidor ----------
  function pedir(ruta, cuerpo, turnos) {
    var cab = { "X-Turnos": (turnos || misTurnos()).map(function (m) { return m.token; }).filter(Boolean).slice(-60).join(",") };
    var op = { headers: cab, credentials: "same-origin", cache: "no-store" };
    if (cuerpo) { op.method = "POST"; cab["Content-Type"] = "application/json"; op.body = JSON.stringify(cuerpo); }
    return fetch(ruta, op).then(function (r) { return r.json(); }).catch(function () {
      return { ok: false, error: "No hay conexión con el servidor.", sinRed: true };
    });
  }
  var pedidos = 0, aplicado = 0;
  function refrescar() {
    var n = ++pedidos;
    return pedir("api/estado").then(function (d) {
      if (n < aplicado) return; // llegó tarde: ya hay datos más nuevos
      aplicado = n;
      if (d && d.estado) { espejo = d; sinConexion = false; } else sinConexion = true;
    });
  }
  function avisarCambio() { redibujar.forEach(function (fn) { fn(); }); }
  function alActualizar(r) { return refrescar().then(function () { avisarCambio(); return r; }); }

  var preparado = REMOTO ? refrescar() : Promise.resolve();
  function listo(fn) { preparado.then(fn); }

  // ---------- Comandos sobre las filas ----------
  /* op.recordar: guarda el turno creado en «mis turnos» de este dispositivo */
  function ejecutar(nombre, args, op) {
    op = op || {};
    function guardar(r) { if (r.ok && op.recordar && r.turno) recordar(args.entidad, r.turno.codigo, r.token); return r; }
    if (REMOTO) return pedir("api/comando", { nombre: nombre, args: args }).then(guardar).then(alActualizar);

    var ahora = Date.now();
    var r = modificar(function (est) {
      return TY.comandos.ejecutar(est, nombre, args, {
        now: ahora, servidor: false,
        sesion: TY.seguridad ? TY.seguridad.sesionActual() : null,
        validarCodigoSala: function (c) { return validarCodigoSala(c, ahora); }
      });
    });
    if (r.ok && nombre === "reservarCita") r = confirmarCupo(args, r);
    return Promise.resolve(guardar(r));
  }

  // Si otra pestaña tomó la última plaza al mismo tiempo, se deshace
  function confirmarCupo(args, r) {
    var fila = estado().entidades[args.entidad], cap = TY.agenda.capacidad(fila, args.servicio).citas;
    var iguales = TY.queue.lista(fila).filter(function (t) {
      return t.cita && t.cita.servicio === args.servicio && t.cita.inicio === +args.inicio && t.estado !== "cancelado";
    }).sort(function (a, b) { return (a.pedido - b.pedido) || a.codigo.localeCompare(b.codigo); });
    if (iguales.length > cap && iguales.slice(0, cap).every(function (t) { return t.codigo !== r.turno.codigo; })) {
      modificar(function (est) { var t = est.entidades[args.entidad].turnos[r.turno.codigo]; if (t) { t.estado = "cancelado"; t.horaFin = Date.now(); } });
      return { ok: false, error: "Esa hora se acaba de ocupar." };
    }
    return r;
  }

  function reiniciar() {
    if (REMOTO) return pedir("api/comando", { nombre: "reiniciar", args: {} }).then(alActualizar);
    if (!TY.seguridad || !TY.seguridad.tienePermiso("reiniciar")) return Promise.resolve({ ok: false, error: "No tienes permiso para esta acción." });
    escribir(C.CLAVE, crear(Date.now()));
    escribir(C.CLAVE_MIS, []);
    return Promise.resolve({ ok: true });
  }

  // ---------- Código de sala: 4 dígitos que cambian cada 30 min ----------
  // Con servidor lo genera el servidor y solo lo reciben sesiones de funcionario.
  function codigoSala(now, atras) {
    if (REMOTO) return (espejo && espejo.codigoSala) || "••••";
    var ventana = Math.floor(now / (30 * MIN)) - (atras || 0);
    var s = "turnoya:" + diaLocal(now) + ":" + ventana, h = 7;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return String(1000 + h % 9000);
  }
  function validarCodigoSala(codigo, now) {
    codigo = String(codigo || "").trim();
    return codigo === codigoSala(now, 0) || codigo === codigoSala(now, 1);
  }

  // ---------- Funcionarios ----------
  function sesion() {
    if (REMOTO) return (espejo && espejo.sesion) || null;
    return TY.seguridad ? TY.seguridad.sesionActual() : null;
  }
  function iniciarSesion(usuario, clave) {
    if (REMOTO) return pedir("api/login", { usuario: usuario, clave: clave }).then(alActualizar);
    return Promise.resolve(TY.seguridad.autenticar(usuario, clave));
  }
  function cerrarSesion() {
    if (REMOTO) return pedir("api/logout", {}).then(alActualizar);
    TY.seguridad.cerrarSesion();
    return Promise.resolve({ ok: true });
  }
  function usuarios() { return REMOTO ? (espejo && espejo.usuarios) || [] : TY.seguridad.listarUsuarios(); }
  function auditoria() { return REMOTO ? (espejo && espejo.auditoria) || [] : TY.seguridad.listarAuditoria(); }
  /* accion: "crear" | "activar" | "eliminar" */
  function gestionarUsuario(accion, id, datos) {
    if (REMOTO) return pedir("api/usuarios", { accion: accion, id: id, datos: datos }).then(alActualizar);
    var SEG = TY.seguridad;
    if (!SEG.tienePermiso("usuarios")) return Promise.resolve({ ok: false, error: "No tienes permiso para esta acción." });
    return Promise.resolve(accion === "crear" ? SEG.crearUsuario(datos) : accion === "activar" ? SEG.actualizarUsuario(id, datos) : SEG.eliminarUsuario(id));
  }

  // ---------- Perfil opcional del ciudadano ----------
  function ciudadano() {
    if (REMOTO) return (espejo && espejo.ciudadano) || null;
    return TY.seguridad ? TY.seguridad.ciudadanoActual() : null;
  }
  /* accion: "registro" | "login" | "logout" | "preferencia" */
  function gestionarCiudadano(accion, datos) {
    if (REMOTO) return pedir("api/ciudadano", { accion: accion, datos: datos }).then(alActualizar);
    var SEG = TY.seguridad;
    if (accion === "registro") return Promise.resolve(SEG.registrarCiudadano(datos));
    if (accion === "login") return Promise.resolve(SEG.loginCiudadano(datos.correo, datos.clave));
    if (accion === "logout") SEG.logoutCiudadano();
    if (accion === "preferencia") SEG.actualizarPreferenciaCiudadano(datos);
    return Promise.resolve({ ok: true });
  }

  // Supresión de datos (Ley 1581): quita nombre, documento, teléfono y comentarios de los turnos propios
  function borrarMisDatos() {
    function olvidar() { TY.seguridad.borrarTodosDatosLocales(); return { ok: true }; }
    var todos = emitidos().concat(misTurnos());
    if (REMOTO) return pedir("api/ciudadano", { accion: "borrar" }, todos).then(function (r) { return r.ok ? olvidar() : r; });
    modificar(function (est) {
      todos.filter(function (m) { return !m.dia || m.dia === est.dia; }).forEach(function (m) {
        var fila = est.entidades[m.entidad], t = fila && fila.turnos[m.codigo];
        if (!t) return;
        if (["agendado", "en-camino", "en-sala"].indexOf(t.estado) >= 0) TY.queue.cancelar(fila, m.codigo, Date.now(), true);
        t.ciudadano = null;
        t.verificacion = null;
        if (t.calificacion) t.calificacion.comentario = "";
      });
    });
    return Promise.resolve(olvidar());
  }

  // Modo local: cierra lo vencido y, con el simulador, mueve las filas
  function tick() {
    if (REMOTO) return false;
    var now = Date.now(), est = estado(now);
    if (now - est.ultimoTick < C.INTERVALO_SIM) return false;
    est.ultimoTick = now;
    TY.ENTIDADES.forEach(function (ent) { TY.queue.barrido(est.entidades[ent.id], now); });
    if (est.simulador) TY.simulador.paso(est, now);
    escribir(C.CLAVE, est);
    return true;
  }

  // Redibuja cuando cambian los datos (otra pestaña o el servidor) y cada segundo (pasa el tiempo)
  function suscribir(dibujar) {
    redibujar.push(dibujar);
    var actualizar = function () { refrescar().then(dibujar); };
    window.addEventListener("storage", function (e) {
      if (e.key !== C.CLAVE && e.key !== C.CLAVE_MIS && e.key !== null) return;
      if (REMOTO) actualizar(); else dibujar();
    });
    if (REMOTO) {
      if (window.EventSource) {
        var pendiente = null, eventos = new EventSource("api/eventos");
        eventos.onmessage = function () {
          if (!pendiente) pendiente = setTimeout(function () { pendiente = null; actualizar(); }, 250);
        };
        eventos.onopen = actualizar; // tras una caída se recupera lo que pasó entretanto
      }
      document.addEventListener("visibilitychange", function () { if (!document.hidden) actualizar(); });
      setInterval(actualizar, 60000);
    }
    setInterval(function () { tick(); dibujar(); }, 1000);
  }

  return {
    remoto: REMOTO, listo: listo, estado: estado, ejecutar: ejecutar, reiniciar: reiniciar,
    misTurnos: misTurnos, guardarMisTurnos: guardarMisTurnos, limpiarMisTurnos: limpiarMisTurnos, esValido: esValido,
    codigoSala: codigoSala, validarCodigoSala: validarCodigoSala,
    sesion: sesion, iniciarSesion: iniciarSesion, cerrarSesion: cerrarSesion,
    usuarios: usuarios, auditoria: auditoria, gestionarUsuario: gestionarUsuario,
    ciudadano: ciudadano, gestionarCiudadano: gestionarCiudadano, borrarMisDatos: borrarMisDatos,
    pedir: pedir, tick: tick, suscribir: suscribir, diaLocal: diaLocal
  };
})();
