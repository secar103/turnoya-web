/* TurnoYa · servidor
   Uso:  node servidor/servidor.js [--demo]
   Sin dependencias (requiere Node 22.13 o superior por node:sqlite).

   Variables de entorno opcionales:
     PORT           puerto (8080)
     HOST           interfaz (0.0.0.0)
     TY_DATOS       carpeta de la base de datos y la clave (servidor/datos)
     TY_CLAVE       clave maestra de cifrado; si falta se genera en TY_DATOS/clave.key
     TY_ADMIN_CLAVE contraseña inicial de «admin»; si falta se genera y se muestra una sola vez
     TY_CONTACTO    mailto: que exige Web Push
     TY_DEMO=1      igual que --demo: cuentas de demostración y filas simuladas */
"use strict";
process.env.TZ = process.env.TZ || "America/Bogota";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const zlib = require("node:zlib");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const push = require("./push");

const RAIZ = path.join(__dirname, "..");
const MIN = 60000;
const SESION_MS = 60 * MIN;

// ---------- Motor compartido con el navegador ----------
function cargarMotor() {
  const contexto = { console };
  contexto.window = contexto;
  vm.createContext(contexto);
  for (const f of ["config", "queue", "agenda", "simulador", "comandos"]) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, "js", f + ".js"), "utf8"), contexto, { filename: f + ".js" });
  }
  return contexto.TY;
}

function crear(opciones = {}) {
  const TY = cargarMotor();
  const C = TY.config;
  const demo = !!opciones.demo;
  const reloj = opciones.reloj || Date.now;
  const carpeta = opciones.datos || process.env.TY_DATOS || path.join(__dirname, demo ? "datos-demo" : "datos");
  const contacto = process.env.TY_CONTACTO || "mailto:soporte@example.com";
  fs.mkdirSync(carpeta, { recursive: true, mode: 0o700 });

  // ---------- Cifrado en reposo (AES-256-GCM) ----------
  function claveMaestra() {
    if (process.env.TY_CLAVE) return process.env.TY_CLAVE;
    const archivo = path.join(carpeta, "clave.key");
    if (!fs.existsSync(archivo)) fs.writeFileSync(archivo, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
    return fs.readFileSync(archivo, "utf8").trim();
  }
  const maestra = claveMaestra();
  const LLAVE = crypto.scryptSync(maestra, "turnoya-datos", 32);
  const LLAVE_SALA = crypto.scryptSync(maestra, "turnoya-sala", 32);

  function cifrar(valor) {
    const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", LLAVE, iv);
    const datos = Buffer.concat([c.update(JSON.stringify(valor), "utf8"), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), datos]).toString("base64");
  }
  function descifrar(txt) {
    const b = Buffer.from(txt, "base64"), d = crypto.createDecipheriv("aes-256-gcm", LLAVE, b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8"));
  }
  const huella = (t) => crypto.createHash("sha256").update(String(t)).digest("hex");
  const igual = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

  // ---------- Base de datos ----------
  const db = new DatabaseSync(path.join(carpeta, "turnoya.db"));
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS usuarios (id TEXT PRIMARY KEY, usuario TEXT UNIQUE NOT NULL, nombre TEXT NOT NULL, rol TEXT NOT NULL,
      entidad TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, activo INTEGER NOT NULL, creadoEn INTEGER NOT NULL, ultimoAcceso INTEGER);
    CREATE TABLE IF NOT EXISTS ciudadanos (id TEXT PRIMARY KEY, correo TEXT UNIQUE NOT NULL, datos TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sesiones (huella TEXT PRIMARY KEY, tipo TEXT NOT NULL, sujeto TEXT NOT NULL, expira INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS auditoria (ts INTEGER NOT NULL, actor TEXT, accion TEXT, detalle TEXT, resultado TEXT);
    CREATE TABLE IF NOT EXISTS suscripciones (endpoint TEXT NOT NULL, entidad TEXT NOT NULL, codigo TEXT NOT NULL, datos TEXT NOT NULL,
      enviados TEXT NOT NULL, PRIMARY KEY (endpoint, entidad, codigo));
  `);
  const q = (sql) => db.prepare(sql);
  const leerKv = (k) => { const f = q("SELECT v FROM kv WHERE k = ?").get(k); return f ? descifrar(f.v) : null; };
  const guardarKv = (k, v) => q("INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").run(k, cifrar(v));

  // Una base de demostración tiene contraseñas públicas: nunca se reutiliza en modo real
  const modo = leerKv("modo");
  if (modo === null) guardarKv("modo", demo);
  else if (modo !== demo) {
    db.close();
    throw new Error("La carpeta " + carpeta + " es de " + (modo ? "demostración" : "producción") + ". Use otra con TY_DATOS o borre la anterior.");
  }

  let vapid = leerKv("vapid");
  if (!vapid) { vapid = push.crearClaves(); guardarKv("vapid", vapid); }

  function auditar(actor, accion, detalle, resultado) {
    q("INSERT INTO auditoria VALUES (?, ?, ?, ?, ?)").run(reloj(), actor || "sistema", accion, detalle || "", resultado || "ok");
    q("DELETE FROM auditoria WHERE rowid NOT IN (SELECT rowid FROM auditoria ORDER BY rowid DESC LIMIT 200)").run();
  }

  // ---------- Contraseñas y usuarios ----------
  const derivar = (clave, salt) => crypto.scryptSync(String(clave), salt, 32).toString("hex");
  const ROLES = ["admin", "supervisor", "operador"];
  const limpio = (v, max) => String(v == null ? "" : v).replace(/[<>]/g, "").trim().slice(0, max || 80);

  function insertarUsuario(d) {
    const salt = crypto.randomBytes(16).toString("hex");
    q("INSERT INTO usuarios VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, NULL)")
      .run("u-" + crypto.randomUUID(), d.usuario, d.nombre, d.rol, d.entidad, salt, derivar(d.clave, salt), reloj());
  }
  if (!q("SELECT COUNT(*) AS n FROM usuarios").get().n) {
    if (demo) {
      insertarUsuario({ usuario: "admin", nombre: "Ana María Gómez", clave: "turnoya", rol: "admin", entidad: "todas" });
      insertarUsuario({ usuario: "supervisor", nombre: "Laura Sofía Restrepo", clave: "super123", rol: "supervisor", entidad: "todas" });
      insertarUsuario({ usuario: "operador1", nombre: "Carlos Andrés Mejía", clave: "modulo123", rol: "operador", entidad: "univalle" });
    } else {
      const clave = opciones.claveAdmin || process.env.TY_ADMIN_CLAVE || crypto.randomBytes(9).toString("base64url");
      insertarUsuario({ usuario: "admin", nombre: "Administrador", clave, rol: "admin", entidad: "todas" });
      if (!opciones.claveAdmin && !process.env.TY_ADMIN_CLAVE) console.log("Usuario inicial: admin / " + clave + "  (se muestra solo esta vez)");
    }
  }

  // ---------- Estado de las filas ----------
  const dia = (now) => { const d = new Date(now); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  function horario(now) {
    const hoy = (hhmm) => { const [h, m] = hhmm.split(":"); const d = new Date(now); d.setHours(+h, +m, 0, 0); return d.getTime(); };
    return { abre: hoy(C.HORARIO.abre), cierra: hoy(C.HORARIO.cierra) };
  }
  function nuevoEstado(now) {
    const est = { v: 7, dia: dia(now), creado: now, ultimoTick: now, simulador: demo, automatico: false, serie: {}, entidades: {} };
    for (const ent of TY.ENTIDADES) est.entidades[ent.id] = TY.queue.crearFila(ent, horario(now));
    if (demo) TY.simulador.sembrar(est, now);
    return est;
  }
  const oyentes = new Set();
  const difundir = () => { for (const r of oyentes) r.write("data: cambio\n\n"); };

  let est = leerKv("estado");
  if (est && est.v !== 7) est = null;
  if (est) for (const ent of TY.ENTIDADES) if (!est.entidades[ent.id]) est.entidades[ent.id] = TY.queue.crearFila(ent, horario(reloj()));
  function estado() {
    const now = reloj();
    if (!est || est.dia !== dia(now)) {
      est = nuevoEstado(now);
      guardarKv("estado", est);
      q("DELETE FROM suscripciones").run();
      difundir(); // las pantallas abiertas desde ayer deben recargar el horario
    }
    return est;
  }

  function codigoSala(now, atras) {
    const ventana = Math.floor(now / (30 * MIN)) - (atras || 0);
    return String(1000 + crypto.createHmac("sha256", LLAVE_SALA).update(dia(now) + ":" + ventana).digest().readUInt32BE(0) % 9000);
  }
  const salaValida = (c) => { const t = String(c || "").trim(); return t === codigoSala(reloj(), 0) || t === codigoSala(reloj(), 1); };

  // ---------- Límites de uso ----------
  const cubetas = new Map();
  function excede(clave, max, ventana) {
    const now = reloj();
    let c = cubetas.get(clave);
    if (!c || now > c.hasta) cubetas.set(clave, c = { n: 0, hasta: now + ventana });
    if (cubetas.size > 5000) for (const [k, v] of cubetas) if (now > v.hasta) cubetas.delete(k);
    return ++c.n > max;
  }
  const agotado = (clave, max) => { const c = cubetas.get(clave); return !!c && reloj() <= c.hasta && c.n >= max; };

  // ---------- Sesiones ----------
  const cookies = (req) => Object.fromEntries(String(req.headers.cookie || "").split(";").map((p) => p.trim().split("=")).filter((p) => p[1]));
  const segura = (req) => req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
  function abrirSesion(req, res, tipo, sujeto, dura) {
    const token = crypto.randomBytes(32).toString("base64url");
    q("DELETE FROM sesiones WHERE expira < ?").run(reloj());
    q("INSERT INTO sesiones VALUES (?, ?, ?, ?)").run(huella(token), tipo, sujeto, reloj() + (dura || SESION_MS));
    res.appendHeader("Set-Cookie", "ty_" + tipo + "=" + token + "; Path=/; HttpOnly; SameSite=Strict" + segura(req));
  }
  function cerrarSesion(req, res, tipo) {
    const token = cookies(req)["ty_" + tipo];
    if (token) q("DELETE FROM sesiones WHERE huella = ?").run(huella(token));
    res.appendHeader("Set-Cookie", "ty_" + tipo + "=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict" + segura(req));
  }
  function sujetoDe(req, tipo) {
    const token = cookies(req)["ty_" + tipo];
    if (!token) return null;
    const s = q("SELECT * FROM sesiones WHERE huella = ? AND tipo = ? AND expira > ?").get(huella(token), tipo, reloj());
    if (!s) return null;
    // Las lecturas automáticas no alargan la sesión: una consola abandonada caduca
    if (req.method === "POST" && tipo !== "sala") q("UPDATE sesiones SET expira = ? WHERE huella = ?").run(reloj() + SESION_MS, s.huella);
    return s.sujeto;
  }
  function sesionStaff(req) {
    const id = sujetoDe(req, "staff");
    const u = id && q("SELECT * FROM usuarios WHERE id = ? AND activo = 1").get(id);
    return u ? { id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol, entidad: u.entidad } : null;
  }
  function ciudadanoDe(req) {
    const id = sujetoDe(req, "ciu");
    const c = id && q("SELECT * FROM ciudadanos WHERE id = ?").get(id);
    if (!c) return null;
    const d = descifrar(c.datos);
    return { id: c.id, nombre: d.nombre, correo: c.correo, documentoMask: d.documentoMask, preferencial: d.preferencial };
  }

  // ---------- Vista del estado según quién pregunta ----------
  const tokensDe = (req) => String(req.headers["x-turnos"] || "").split(",").filter(Boolean).slice(0, 60).map(huella);
  const puedeVer = (s, entId) => !!s && (s.entidad === "todas" || s.entidad === entId);

  function vista(sesion, huellas) {
    const copia = structuredClone(estado());
    for (const [entId, fila] of Object.entries(copia.entidades)) {
      const personal = puedeVer(sesion, entId);
      for (const t of Object.values(fila.turnos)) {
        const mio = !!t.dueno && huellas.includes(t.dueno);
        if (mio) t.mio = true;
        delete t.dueno;
        delete t.simCheck;
        if (!mio && !personal) {
          if (t.preferencial) t.preferencial = "reservada";
          for (const ev of t.historial) delete ev.origen;
          delete t.ciudadano;
          delete t.verificacion;
          if (t.calificacion) t.calificacion = { estrellas: t.calificacion.estrellas, ts: t.calificacion.ts, comentario: "" };
        }
      }
    }
    return copia;
  }

  function paquete(req) {
    const sesion = sesionStaff(req);
    const datos = { ahora: reloj(), estado: vista(sesion, tokensDe(req)), sesion, ciudadano: ciudadanoDe(req), demo };
    const sala = sujetoDe(req, "sala");
    if (sala) datos.sala = true;
    if (sesion || sala) datos.codigoSala = codigoSala(reloj(), 0);
    if (sesion) {
      if (sesion.rol === "admin") {
        datos.usuarios = q("SELECT id, usuario, nombre, rol, entidad, activo, creadoEn, ultimoAcceso FROM usuarios ORDER BY creadoEn").all()
          .map((u) => ({ ...u, activo: !!u.activo }));
        datos.auditoria = q("SELECT ts, actor, accion, detalle, resultado FROM auditoria ORDER BY rowid DESC LIMIT 60").all();
      }
    }
    return datos;
  }

  // ---------- Avisos en vivo (SSE) y Web Push ----------
  const TEXTOS = {
    es: { llamado: (t) => ["Es tu turno", t.codigo + " · pasa al módulo " + t.modulo], ausente: (t) => ["Turno ausente", t.codigo + " · no te presentaste al llamado"],
          cerca: (t, n) => ["Ya casi es tu turno", t.codigo + " · " + n + (n === 1 ? " persona delante" : " personas delante")] },
    en: { llamado: (t) => ["It's your turn", t.codigo + " · go to desk " + t.modulo], ausente: (t) => ["Marked absent", t.codigo + " · you missed the call"],
          cerca: (t, n) => ["Almost your turn", t.codigo + " · " + n + (n === 1 ? " person ahead" : " people ahead")] }
  };

  const envios = opciones.enviarPush || ((sub, msg) => push.enviar(sub, msg, vapid, contacto));
  function notificar() {
    const actual = estado(), pendientes = [];
    for (const s of q("SELECT * FROM suscripciones").all()) {
      const fila = actual.entidades[s.entidad], t = fila && fila.turnos[s.codigo];
      if (!t) continue;
      const sub = descifrar(s.datos), enviados = JSON.parse(s.enviados), textos = TEXTOS[sub.lang] || TEXTOS.es;
      let marca = null, partes = null;
      if (t.estado === "llamado") { marca = "llamado-" + t.horaLlamado + "-" + t.llamadas; partes = textos.llamado(t); }
      else if (t.estado === "ausente") { marca = "ausente-" + t.ausenteEn; partes = textos.ausente(t); }
      else if (t.estado === "en-sala") {
        const n = TY.queue.eta(fila, t, reloj()).delante;
        if (n > 0 && n <= 2) { marca = "cerca"; partes = textos.cerca(t, n); }
      }
      if (!marca || enviados.includes(marca)) continue;
      enviados.push(marca);
      q("UPDATE suscripciones SET enviados = ? WHERE endpoint = ? AND entidad = ? AND codigo = ?").run(JSON.stringify(enviados), s.endpoint, s.entidad, s.codigo);
      const mensaje = { titulo: "TurnoYa · " + partes[0], cuerpo: partes[1], tag: marca + "-" + t.codigo, url: "turnos.html#" + s.entidad };
      pendientes.push(Promise.resolve(envios(sub.suscripcion, mensaje)).then((r) => {
        if (r && (r.estado === 404 || r.estado === 410)) q("DELETE FROM suscripciones WHERE endpoint = ?").run(s.endpoint);
      }).catch((e) => console.error("push:", e.message)));
    }
    return Promise.all(pendientes);
  }

  function persistir() {
    guardarKv("estado", est);
    difundir();
    notificar();
  }

  let ventanaSala = 0;
  function tick() {
    try { avanzar(); } catch (e) { console.error("tick:", e.message); }
  }
  function avanzar() {
    const now = reloj(), actual = estado();
    const ventana = Math.floor(now / (30 * MIN));
    if (ventana !== ventanaSala) { ventanaSala = ventana; difundir(); } // cambió el código de sala
    let cambios = 0;
    for (const ent of TY.ENTIDADES) cambios += TY.queue.barrido(actual.entidades[ent.id], now);
    if (actual.simulador) { TY.simulador.paso(actual, now); cambios++; }
    actual.ultimoTick = now;
    if (cambios) persistir();
  }

  // ---------- Operaciones de la API ----------
  const error = (estadoHttp, mensaje, extra) => ({ estadoHttp, cuerpo: { ok: false, error: mensaje, ...extra } });

  function comando(req, cuerpo, ip) {
    const { nombre } = cuerpo, args = cuerpo.args || {};
    const sesion = sesionStaff(req), huellas = tokensDe(req), actual = estado();
    if (nombre === "reiniciar") {
      if (!sesion || sesion.rol !== "admin") return error(403, "No tienes permiso para esta acción.");
      est = nuevoEstado(reloj());
      q("DELETE FROM suscripciones").run();
      auditar(sesion.usuario, "reiniciar_jornada");
      persistir();
      return { estadoHttp: 200, cuerpo: { ok: true } };
    }
    const creando = ["pedirVirtual", "pedirPresencial", "reservarCita"].includes(nombre);
    if (creando && !sesion && excede("crear:" + ip, 10, MIN)) return error(429, "Demasiadas solicitudes. Espera un momento.");
    // Fuerza bruta sobre el código de sala: cuentan solo los fallos
    const falloSala = ["sala:" + ip + ":" + args.codigo, "sala:" + ip];
    if (nombre === "checkIn" && (agotado(falloSala[0], 8) || agotado(falloSala[1], 40))) return error(429, "Demasiados intentos. Espera un momento.");

    const fila = actual.entidades[args.entidad];
    const turno = fila && args.codigo ? fila.turnos[args.codigo] : null;
    const r = TY.comandos.ejecutar(actual, nombre, args, {
      now: reloj(), sesion, servidor: true, validarCodigoSala: salaValida,
      esPropietario: !!turno && !!turno.dueno && huellas.includes(turno.dueno)
    });
    if (!r.ok) {
      if (nombre === "checkIn" && !salaValida(args.codigoSala)) falloSala.forEach((k) => excede(k, 40, MIN));
      return { estadoHttp: 200, cuerpo: r };
    }

    let token;
    // El comprobante de propiedad va con todo turno ciudadano, aunque haya una sesión de funcionario abierta
    if (creando && nombre !== "pedirPresencial") {
      token = crypto.randomBytes(24).toString("base64url");
      r.turno.dueno = huella(token);
    }
    if (sesion) auditar(sesion.usuario, nombre, (args.entidad || "") + " " + (args.codigo || (r.turno && r.turno.codigo) || args.modulo || ""));
    persistir();
    const salida = { ok: true, afectadas: r.afectadas, turno: null };
    if (r.turno) { salida.turno = structuredClone(r.turno); delete salida.turno.dueno; delete salida.turno.simCheck; }
    else delete salida.turno;
    if (r.turno === null) salida.turno = null;
    return { estadoHttp: 200, cuerpo: salida, token };
  }

  function login(req, res, cuerpo, ip) {
    if (excede("acceso:" + ip, 30, MIN)) return error(429, "Demasiados intentos. Espera un momento.");
    const usuario = limpio(cuerpo.usuario, 40).toLowerCase(), clave = "login:" + ip + ":" + usuario;
    const bloqueo = cubetas.get(clave);
    if (bloqueo && bloqueo.n >= 5 && reloj() < bloqueo.hasta) {
      const seg = Math.ceil((bloqueo.hasta - reloj()) / 1000);
      return error(429, "Demasiados intentos. Espera " + seg + " s.", { bloqueadoSeg: seg });
    }
    const u = q("SELECT * FROM usuarios WHERE usuario = ?").get(usuario);
    const hash = derivar(cuerpo.clave || "", u ? u.salt : "inexistente");
    if (!u || !u.activo || !igual(hash, u.hash)) {
      excede(clave, 5, 30000);
      auditar(usuario || "desconocido", "login_fallido", "Credenciales inválidas", "error");
      if (cubetas.get(clave).n >= 5) return error(429, "Cuenta bloqueada temporalmente.", { bloqueadoSeg: 30 });
      return error(401, "Usuario o contraseña incorrectos.");
    }
    cubetas.delete(clave);
    q("UPDATE usuarios SET ultimoAcceso = ? WHERE id = ?").run(reloj(), u.id);
    abrirSesion(req, res, "staff", u.id);
    auditar(u.usuario, "login_exitoso", "Rol: " + u.rol);
    return { estadoHttp: 200, cuerpo: { ok: true } };
  }

  function usuarios(req, cuerpo) {
    const yo = sesionStaff(req);
    if (!yo || yo.rol !== "admin") return error(403, "No tienes permiso para esta acción.");
    const d = cuerpo.datos || {};
    const admins = () => q("SELECT COUNT(*) AS n FROM usuarios WHERE rol = 'admin' AND activo = 1").get().n;
    if (cuerpo.accion === "crear") {
      const nuevo = { usuario: limpio(d.usuario, 40).toLowerCase(), nombre: limpio(d.nombre), clave: String(d.clave || ""), rol: d.rol, entidad: d.entidad || "todas" };
      if (nuevo.usuario.length < 3) return error(200, "El usuario debe tener al menos 3 caracteres.");
      if (!nuevo.nombre) return error(200, "Ingresa el nombre completo.");
      if (nuevo.clave.length < 6 || nuevo.clave.length > 128) return error(200, "La contraseña debe tener al menos 6 caracteres.");
      if (!ROLES.includes(nuevo.rol) || (nuevo.entidad !== "todas" && !TY.entidad(nuevo.entidad))) return error(200, "Rol no válido.");
      if (q("SELECT 1 FROM usuarios WHERE usuario = ?").get(nuevo.usuario)) return error(200, "Ese nombre de usuario ya existe.");
      insertarUsuario(nuevo);
      auditar(yo.usuario, "crear_usuario", nuevo.usuario + " (" + nuevo.rol + ")");
      difundir();
      return { estadoHttp: 200, cuerpo: { ok: true, usuario: { usuario: nuevo.usuario } } };
    }
    const u = q("SELECT * FROM usuarios WHERE id = ?").get(String(cuerpo.id));
    if (!u) return error(200, "Usuario no encontrado.");
    if (cuerpo.accion === "activar") {
      if (!d.activo && u.rol === "admin" && admins() <= 1) return error(200, "Debe permanecer al menos un administrador activo.");
      q("UPDATE usuarios SET activo = ? WHERE id = ?").run(d.activo ? 1 : 0, u.id);
      if (!d.activo) q("DELETE FROM sesiones WHERE sujeto = ?").run(u.id);
    } else if (cuerpo.accion === "eliminar") {
      if (u.id === yo.id) return error(200, "No puedes eliminar tu propia sesión activa.");
      if (u.rol === "admin" && admins() <= 1) return error(200, "No se puede eliminar el último administrador.");
      q("DELETE FROM usuarios WHERE id = ?").run(u.id);
      q("DELETE FROM sesiones WHERE sujeto = ?").run(u.id);
    } else return error(400, "Acción desconocida.");
    auditar(yo.usuario, cuerpo.accion + "_usuario", u.usuario);
    difundir();
    return { estadoHttp: 200, cuerpo: { ok: true } };
  }

  function borrarMisDatos(req, res, ip) {
    if (excede("borrar:" + ip, 6, MIN)) return error(429, "Demasiados intentos. Espera un momento.");
    const huellas = tokensDe(req), actual = estado(), c = ciudadanoDe(req);
    let borrados = 0;
    for (const [entId, fila] of Object.entries(actual.entidades)) {
      for (const t of Object.values(fila.turnos)) {
        if (!t.dueno || !huellas.includes(t.dueno)) continue;
        if (["agendado", "en-camino", "en-sala"].includes(t.estado)) TY.queue.cancelar(fila, t.codigo, reloj(), true);
        t.ciudadano = null;
        t.verificacion = null;
        if (t.calificacion) t.calificacion.comentario = "";
        delete t.dueno;
        borrados++;
        q("DELETE FROM suscripciones WHERE entidad = ? AND codigo = ?").run(entId, t.codigo);
      }
    }
    if (c) {
      q("DELETE FROM ciudadanos WHERE id = ?").run(c.id);
      q("DELETE FROM sesiones WHERE sujeto = ?").run(c.id);
    }
    cerrarSesion(req, res, "ciu");
    if (borrados || c) {
      auditar("ciudadano", "borrado_datos", "Derecho de supresión (Ley 1581)");
      persistir();
    }
    return { estadoHttp: 200, cuerpo: { ok: true } };
  }

  function ciudadano(req, res, cuerpo, ip) {
    const d = cuerpo.datos || {}, correo = limpio(d.correo, 120).toLowerCase(), clave = String(d.clave || "").slice(0, 128);
    const pref = (p) => (typeof p === "string" && Object.hasOwn(TY.PREFERENCIAL, p) ? p : null);
    if (cuerpo.accion === "borrar") return borrarMisDatos(req, res, ip);
    if (cuerpo.accion === "logout") { cerrarSesion(req, res, "ciu"); return { estadoHttp: 200, cuerpo: { ok: true } }; }
    if (cuerpo.accion === "preferencia") {
      const c = ciudadanoDe(req);
      if (!c) return error(401, "Inicia sesión.");
      q("UPDATE ciudadanos SET datos = ? WHERE id = ?").run(cifrar({ nombre: c.nombre, documentoMask: c.documentoMask, preferencial: pref(d.preferencial) }), c.id);
      return { estadoHttp: 200, cuerpo: { ok: true } };
    }
    if (excede("ciu:" + ip, 10, MIN)) return error(429, "Demasiados intentos. Espera un momento.");
    if (cuerpo.accion === "registro") {
      const nombre = limpio(d.nombre), doc = limpio(d.documento, 30).replace(/\s+/g, "");
      if (!nombre || !/^\S+@\S+\.\S+$/.test(correo)) return error(200, "Completa nombre y correo.");
      if (clave.length < 6) return error(200, "La contraseña debe tener al menos 6 caracteres.");
      if (q("SELECT 1 FROM ciudadanos WHERE correo = ?").get(correo)) return error(200, "Ya existe una cuenta con ese correo.");
      const id = "c-" + crypto.randomUUID(), salt = crypto.randomBytes(16).toString("hex");
      const datos = { nombre, documentoMask: doc ? "••••" + doc.slice(-4) : "", preferencial: null };
      q("INSERT INTO ciudadanos VALUES (?, ?, ?, ?, ?)").run(id, correo, cifrar(datos), salt, derivar(clave, salt));
      abrirSesion(req, res, "ciu", id);
      return { estadoHttp: 200, cuerpo: { ok: true } };
    }
    if (cuerpo.accion === "login") {
      const c = q("SELECT * FROM ciudadanos WHERE correo = ?").get(correo);
      const hash = derivar(clave, c ? c.salt : "inexistente");
      if (!c || !igual(hash, c.hash)) return error(200, "Correo o contraseña incorrectos.");
      abrirSesion(req, res, "ciu", c.id);
      return { estadoHttp: 200, cuerpo: { ok: true } };
    }
    return error(400, "Acción desconocida.");
  }

  function suscribir(req, cuerpo) {
    const s = cuerpo.suscripcion;
    if (!s || !s.keys || !s.keys.p256dh || !s.keys.auth || !push.endpointPermitido(s.endpoint)) return error(400, "Suscripción no válida.");
    const huellas = tokensDe(req), actual = estado();
    q("DELETE FROM suscripciones WHERE endpoint = ?").run(s.endpoint);
    let n = 0;
    for (const m of (cuerpo.turnos || []).slice(0, 20)) {
      const fila = actual.entidades[m.entidad], t = fila && fila.turnos[m.codigo];
      if (!t || !t.dueno || !huellas.includes(t.dueno)) continue;
      const datos = cifrar({ suscripcion: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, lang: cuerpo.lang === "en" ? "en" : "es" });
      q("INSERT OR REPLACE INTO suscripciones VALUES (?, ?, ?, ?, ?)").run(s.endpoint, m.entidad, m.codigo, datos, "[]");
      n++;
    }
    notificar();
    return { estadoHttp: 200, cuerpo: { ok: true, turnos: n } };
  }

  // ---------- Archivos estáticos ----------
  const PUBLICOS = /^\/((index|turnos|admin|pantalla)\.html|manifest\.json|sw\.js|robots\.txt|sitemap\.xml|css\/[\w-]+\.css|js\/[\w-]+\.js|img\/[\w-]+\.(png|webp|svg)|fonts\/[\w-]+\.woff2|tests\/(queue\.test\.html|pruebas\.js))$/;
  const TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/manifest+json",
    ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml" };

  // La CSP admite solo los scripts en línea que ya están en las páginas (por su huella)
  const enLinea = new Set();
  for (const f of ["index", "turnos", "admin", "pantalla"]) {
    const html = fs.readFileSync(path.join(RAIZ, f + ".html"), "utf8");
    for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) enLinea.add("'sha256-" + crypto.createHash("sha256").update(m[1]).digest("base64") + "'");
  }
  const CSP = [
    "default-src 'self'",
    "script-src 'self' https://unpkg.com " + [...enLinea].join(" "),
    "style-src 'self' 'unsafe-inline' https://unpkg.com",
    "img-src 'self' data: https://*.tile.openstreetmap.org https://unpkg.com",
    "connect-src 'self' https://api.open-meteo.com https://router.project-osrm.org",
    "object-src 'none'", "base-uri 'none'", "frame-ancestors 'self'", "form-action 'self'"
  ].join("; ");

  function cabeceras(res) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "geolocation=(self), camera=(), microphone=()");
  }
  function responder(req, res, codigo, tipo, cuerpo, cache) {
    res.statusCode = codigo;
    res.setHeader("Content-Type", tipo);
    res.setHeader("Cache-Control", cache || "no-store");
    let datos = Buffer.from(cuerpo);
    if (datos.length > 1024 && /text|json|javascript|xml|svg/.test(tipo) && /\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
      datos = zlib.gzipSync(datos);
      res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Vary", "Accept-Encoding");
    }
    res.setHeader("Content-Length", datos.length);
    res.end(req.method === "HEAD" ? undefined : datos);
  }
  const json = (req, res, codigo, obj) => responder(req, res, codigo, "application/json; charset=utf-8", JSON.stringify(obj));

  function leerCuerpo(req) {
    return new Promise((ok, mal) => {
      let txt = "";
      req.on("data", (d) => { txt += d; if (txt.length > 20000) { mal(new Error("grande")); req.destroy(); } });
      req.on("end", () => { try { ok(JSON.parse(txt || "{}")); } catch (e) { mal(e); } });
      req.on("error", mal);
    });
  }

  async function atender(req, res) {
    cabeceras(res);
    const url = new URL(req.url, "http://local");
    let ruta = url.pathname;
    // X-Forwarded-For solo es fiable si hay un proxy propio delante
    const ip = (process.env.TY_PROXY === "1" && String(req.headers["x-forwarded-for"] || "").split(",").pop().trim()) || req.socket.remoteAddress;

    if (ruta.startsWith("/api/")) {
      if (req.method === "GET") {
        if (ruta === "/api/estado") return json(req, res, 200, paquete(req));
        if (ruta === "/api/push/clave") return json(req, res, 200, { clave: vapid.publica });
        if (ruta === "/api/eventos") {
          if (oyentes.size >= 500) return json(req, res, 503, { ok: false });
          res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" });
          res.write("retry: 3000\n\n");
          oyentes.add(res);
          req.on("close", () => oyentes.delete(res));
          return;
        }
        return json(req, res, 404, { ok: false });
      }
      if (req.method !== "POST") return json(req, res, 405, { ok: false });
      // CSRF: solo JSON y desde el mismo origen
      const origen = req.headers.origin;
      if (!/^application\/json/.test(req.headers["content-type"] || "") || (origen && new URL(origen).host !== req.headers.host)) {
        return json(req, res, 403, { ok: false, error: "Origen no permitido." });
      }
      const cuerpo = await leerCuerpo(req);
      let r;
      if (ruta === "/api/comando") r = comando(req, cuerpo, ip);
      else if (ruta === "/api/login") r = login(req, res, cuerpo, ip);
      else if (ruta === "/api/sala") {
        const s = sesionStaff(req);
        if (s) abrirSesion(req, res, "sala", s.id, 12 * 60 * MIN); // solo permite ver el código de sala
        r = s ? { estadoHttp: 200, cuerpo: { ok: true } } : error(401, "Inicia sesión.");
      }
      else if (ruta === "/api/logout") { cerrarSesion(req, res, "staff"); cerrarSesion(req, res, "sala"); r = { estadoHttp: 200, cuerpo: { ok: true } }; }
      else if (ruta === "/api/usuarios") r = usuarios(req, cuerpo);
      else if (ruta === "/api/ciudadano") r = ciudadano(req, res, cuerpo, ip);
      else if (ruta === "/api/push/suscribir") r = suscribir(req, cuerpo);
      else return json(req, res, 404, { ok: false });
      return json(req, res, r.estadoHttp, r.token ? { ...r.cuerpo, token: r.token } : r.cuerpo);
    }

    if (ruta === "/") ruta = "/index.html";
    if (ruta === "/js/entorno.js") {
      return responder(req, res, 200, TIPOS[".js"], "window.TY = window.TY || {};\nTY.entorno = { servidor: true, demo: " + demo + " };\n", "no-cache");
    }
    if (!PUBLICOS.test(ruta)) return responder(req, res, 404, "text/plain; charset=utf-8", "No encontrado");
    fs.readFile(path.join(RAIZ, ruta), (err, datos) => {
      if (err) return responder(req, res, 404, "text/plain; charset=utf-8", "No encontrado");
      const ext = path.extname(ruta);
      if (ext === ".html" && !ruta.startsWith("/tests/")) res.setHeader("Content-Security-Policy", CSP);
      responder(req, res, 200, TIPOS[ext], datos, /\.(woff2|png|webp|svg)$/.test(ext) ? "public, max-age=86400" : "no-cache");
    });
  }

  const servidor = http.createServer((req, res) => {
    atender(req, res).catch((e) => {
      console.error(e.message);
      if (!res.headersSent) json(req, res, 400, { ok: false, error: "Solicitud no válida." });
    });
  });
  estado();
  const relojes = [setInterval(tick, C.INTERVALO_SIM), setInterval(() => { for (const r of oyentes) r.write(": vivo\n\n"); }, 25000)];

  return {
    servidor,
    codigoSala: () => codigoSala(reloj(), 0),
    notificar,
    cerrar() {
      relojes.forEach(clearInterval);
      for (const r of oyentes) r.end();
      servidor.close();
      servidor.closeAllConnections();
      db.close();
    }
  };
}

module.exports = { crear };

if (require.main === module) {
  const demo = process.argv.includes("--demo") || process.env.TY_DEMO === "1";
  const puerto = +process.env.PORT || 8080;
  const app = crear({ demo });
  app.servidor.listen(puerto, process.env.HOST || "0.0.0.0", () => {
    console.log("TurnoYa en http://localhost:" + puerto + (demo ? "  (modo demostración)" : ""));
  });
}
