/* TurnoYa · seguridad, gestión de usuarios, protección de PII y auditoría
   Implementación pura de SHA-256 (FIPS 180-4) para funcionar tanto en HTTPS/localhost como
   al abrir archivos locales (file://). Sin contraseñas en texto plano en almacenamiento. */
TY.seguridad = (function () {
  var CLAVE_USUARIOS = "ty-usuarios-v1";
  var CLAVE_AUDITORIA = "ty-auditoria-v1";
  var CLAVE_BLOQUEO = "ty-lockout-v1";
  var CLAVE_SESION_ADM = "ty-admin-sesion";
  var CLAVE_CIUDADANOS = "ty-ciudadanos-v1";
  var CLAVE_SESION_CIU = "ty-ciudadano-sesion";
  var SESION_EXPIRA_MS = 60 * 60 * 1000; // 60 minutos
  var MAX_INTENTOS = 5;
  var BLOQUEO_MS = 30 * 1000;
  var CLAVE_LOCAL = "TurnoYa-Tuluá-2026-Key";

  var memLocal = {}, memSesion = {};

  function leerLocal(k) {
    var txt = null;
    try { txt = localStorage.getItem(k); } catch (e) { txt = memLocal[k] || null; }
    try { return txt ? JSON.parse(txt) : null; } catch (e) { return null; }
  }
  function escribirLocal(k, v) {
    var txt = JSON.stringify(v);
    memLocal[k] = txt;
    try { localStorage.setItem(k, txt); } catch (e) { /* solo memoria */ }
  }
  function leerSesion(k) {
    var txt = null;
    try { txt = sessionStorage.getItem(k); } catch (e) { txt = memSesion[k] || null; }
    try { return txt ? JSON.parse(txt) : null; } catch (e) { return null; }
  }
  function escribirSesion(k, v) {
    if (v == null) {
      delete memSesion[k];
      try { sessionStorage.removeItem(k); } catch (e) { /* noop */ }
      return;
    }
    var txt = JSON.stringify(v);
    memSesion[k] = txt;
    try { sessionStorage.setItem(k, txt); } catch (e) { /* noop */ }
  }

  // ---------- SHA-256 en JavaScript puro (UTF-8 → hex) ----------
  var K256 = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  function rotr(n, x) { return (x >>> n) | (x << (32 - n)); }
  function utf8Bytes(str) {
    var s = unescape(encodeURIComponent(String(str))), out = [];
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }
  function sha256(str) {
    var bytes = utf8Bytes(str), bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    var hi = Math.floor(bitLen / 0x100000000), lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff);
    bytes.push((lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff);

    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var W = new Array(64);
    for (var off = 0; off < bytes.length; off += 64) {
      for (var i = 0; i < 16; i++) {
        W[i] = (bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3];
      }
      for (var j = 16; j < 64; j++) {
        var s0 = rotr(7, W[j - 15]) ^ rotr(18, W[j - 15]) ^ (W[j - 15] >>> 3);
        var s1 = rotr(17, W[j - 2]) ^ rotr(19, W[j - 2]) ^ (W[j - 2] >>> 10);
        W[j] = (W[j - 16] + s0 + W[j - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (var r = 0; r < 64; r++) {
        var S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
        var ch = (e & f) ^ ((~e) & g);
        var t1 = (h + S1 + ch + K256[r] + W[r]) | 0;
        var S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map(function (v) { return (v >>> 0).toString(16).padStart(8, "0"); }).join("");
  }

  function generarSalt() {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      var arr = new Uint8Array(8);
      crypto.getRandomValues(arr);
      return Array.prototype.map.call(arr, function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    }
    return Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-6);
  }

  function hashClave(clave, salt) {
    var acc = salt + ":" + String(clave);
    for (var i = 0; i < 64; i++) acc = sha256(acc + ":" + salt);
    return acc;
  }

  function verificarClave(clave, salt, hash) {
    return hashClave(clave, salt) === hash;
  }

  function fuerzaClave(clave) {
    var c = String(clave || ""), p = 0;
    if (c.length >= 6) p++;
    if (c.length >= 10) p++;
    if (/[a-z]/.test(c) && /[A-Z]/.test(c)) p++;
    if (/\d/.test(c) && /[^A-Za-z0-9]/.test(c)) p++;
    var es = ["Muy débil", "Débil", "Aceptable", "Buena", "Fuerte"];
    var en = ["Very weak", "Weak", "Fair", "Good", "Strong"];
    var lang = TY.i18n ? TY.i18n.lang() : "es";
    return { puntaje: p, etiqueta: (lang === "en" ? en : es)[p], valida: c.length >= 6 };
  }

  // ---------- Protección de PII ----------
  function sanitizar(str) {
    return String(str || "").replace(/[<>]/g, "").trim();
  }
  function enmascararDocumento(doc) {
    var s = String(doc || "").replace(/\s+/g, "");
    if (!s) return "";
    if (s.length <= 4) return "••••";
    return "••••" + s.slice(-4);
  }
  function enmascararTelefono(tel) {
    var s = String(tel || "").replace(/\D/g, "");
    if (s.length < 4) return "•••";
    return s.slice(0, 3) + " ••• " + s.slice(-4);
  }
  function cifrarLocal(str) {
    var b = utf8Bytes(str || ""), k = utf8Bytes(CLAVE_LOCAL), out = "";
    for (var i = 0; i < b.length; i++) out += String.fromCharCode(b[i] ^ k[i % k.length]);
    try { return btoa(out); } catch (e) { return out; }
  }
  function descifrarLocal(enc) {
    if (!enc) return "";
    try {
      var raw = atob(enc), k = utf8Bytes(CLAVE_LOCAL), bytes = [];
      for (var i = 0; i < raw.length; i++) bytes.push(raw.charCodeAt(i) ^ k[i % k.length]);
      return decodeURIComponent(escape(String.fromCharCode.apply(null, bytes)));
    } catch (e) { return ""; }
  }

  // ---------- Auditoría ----------
  function registrarEvento(actor, accion, detalle, resultado) {
    var lista = leerLocal(CLAVE_AUDITORIA) || [];
    lista.unshift({
      ts: Date.now(),
      actor: sanitizar(actor || "sistema"),
      accion: sanitizar(accion),
      detalle: sanitizar(detalle),
      resultado: resultado || "ok"
    });
    escribirLocal(CLAVE_AUDITORIA, lista.slice(0, 60));
  }
  function listarAuditoria() {
    return leerLocal(CLAVE_AUDITORIA) || [];
  }

  // ---------- Usuarios del sistema ----------
  function semillaUsuarios() {
    var now = Date.now();
    function crearRegistro(id, usuario, nombre, clave, rol, entidad) {
      var salt = generarSalt();
      return {
        id: id, usuario: usuario, nombre: nombre, rol: rol, entidad: entidad,
        salt: salt, hash: hashClave(clave, salt), activo: true, creadoEn: now, ultimoAcceso: null
      };
    }
    var iniciales = [
      crearRegistro("u-1", "admin", "Ana María Gómez", "turnoya", "admin", "todas"),
      crearRegistro("u-2", "operador1", "Carlos Andrés Mejía", "modulo123", "operador", "univalle"),
      crearRegistro("u-3", "supervisor", "Laura Sofía Restrepo", "super123", "supervisor", "todas")
    ];
    escribirLocal(CLAVE_USUARIOS, iniciales);
    return iniciales;
  }

  function obtenerUsuariosRaw() {
    var u = leerLocal(CLAVE_USUARIOS);
    if (!u || !u.length) u = semillaUsuarios();
    return u;
  }

  function listarUsuarios() {
    return obtenerUsuariosRaw().map(function (u) {
      return {
        id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol,
        entidad: u.entidad, activo: u.activo, creadoEn: u.creadoEn, ultimoAcceso: u.ultimoAcceso
      };
    });
  }

  function crearUsuario(datos) {
    var usuario = sanitizar(datos.usuario).toLowerCase();
    var nombre = sanitizar(datos.nombre);
    var clave = String(datos.clave || "");
    var rol = datos.rol || "operador";
    var entidad = datos.entidad || "todas";
    if (!usuario || usuario.length < 3) return { ok: false, error: "El usuario debe tener al menos 3 caracteres." };
    if (!nombre) return { ok: false, error: "Ingresa el nombre completo." };
    if (clave.length < 6) return { ok: false, error: "La contraseña debe tener al menos 6 caracteres." };
    if (["admin", "operador", "supervisor"].indexOf(rol) < 0) return { ok: false, error: "Rol no válido." };

    var lista = obtenerUsuariosRaw();
    if (lista.some(function (u) { return u.usuario === usuario; })) {
      return { ok: false, error: "Ese nombre de usuario ya existe." };
    }
    var salt = generarSalt();
    var nuevo = {
      id: "u-" + Date.now(), usuario: usuario, nombre: nombre, rol: rol, entidad: entidad,
      salt: salt, hash: hashClave(clave, salt), activo: true, creadoEn: Date.now(), ultimoAcceso: null
    };
    lista.push(nuevo);
    escribirLocal(CLAVE_USUARIOS, lista);
    var ses = sesionActual();
    registrarEvento(ses ? ses.usuario : "admin", "crear_usuario", nuevo.usuario + " (" + rol + ")", "ok");
    return { ok: true, usuario: nuevo };
  }

  function actualizarUsuario(id, cambios) {
    var lista = obtenerUsuariosRaw();
    var idx = -1;
    for (var i = 0; i < lista.length; i++) if (lista[i].id === id) idx = i;
    if (idx < 0) return { ok: false, error: "Usuario no encontrado." };
    var u = lista[idx];
    if (cambios.activo === false && u.rol === "admin") {
      var adminsActivos = lista.filter(function (x) { return x.rol === "admin" && x.activo; }).length;
      if (adminsActivos <= 1) return { ok: false, error: "Debe permanecer al menos un administrador activo." };
    }
    if (cambios.nombre) u.nombre = sanitizar(cambios.nombre);
    if (cambios.rol) u.rol = cambios.rol;
    if (cambios.entidad) u.entidad = cambios.entidad;
    if (typeof cambios.activo === "boolean") u.activo = cambios.activo;
    if (cambios.clave && cambios.clave.length >= 6) {
      u.salt = generarSalt();
      u.hash = hashClave(cambios.clave, u.salt);
    }
    escribirLocal(CLAVE_USUARIOS, lista);
    var ses = sesionActual();
    registrarEvento(ses ? ses.usuario : "admin", "actualizar_usuario", u.usuario, "ok");
    return { ok: true };
  }

  function eliminarUsuario(id) {
    var lista = obtenerUsuariosRaw();
    var target = lista.filter(function (u) { return u.id === id; })[0];
    if (!target) return { ok: false, error: "Usuario no encontrado." };
    var ses = sesionActual();
    if (ses && ses.id === target.id) return { ok: false, error: "No puedes eliminar tu propia sesión activa." };
    if (target.rol === "admin") {
      var admins = lista.filter(function (x) { return x.rol === "admin" && x.activo; }).length;
      if (admins <= 1) return { ok: false, error: "No se puede eliminar el último administrador." };
    }
    escribirLocal(CLAVE_USUARIOS, lista.filter(function (u) { return u.id !== id; }));
    registrarEvento(ses ? ses.usuario : "admin", "eliminar_usuario", target.usuario, "ok");
    return { ok: true };
  }

  // ---------- Autenticación y bloqueo por fuerza bruta ----------
  function autenticar(usuario, clave) {
    var now = Date.now();
    var blq = leerLocal(CLAVE_BLOQUEO) || { intentos: 0, hasta: 0 };
    if (blq.hasta && now < blq.hasta) {
      var seg = Math.ceil((blq.hasta - now) / 1000);
      return { ok: false, bloqueadoSeg: seg, error: "Demasiados intentos. Espera " + seg + " s." };
    }
    var userClean = sanitizar(usuario).toLowerCase();
    var lista = obtenerUsuariosRaw();
    var encontrado = null;
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].usuario === userClean) { encontrado = lista[i]; break; }
    }
    if (!encontrado || !encontrado.activo || !verificarClave(String(clave || ""), encontrado.salt, encontrado.hash)) {
      blq.intentos = (blq.intentos || 0) + 1;
      if (blq.intentos >= MAX_INTENTOS) {
        blq.hasta = now + BLOQUEO_MS;
        blq.intentos = 0;
        escribirLocal(CLAVE_BLOQUEO, blq);
        registrarEvento(userClean || "desconocido", "login_bloqueado", "Exceso de intentos fallidos", "alerta");
        return { ok: false, bloqueadoSeg: Math.ceil(BLOQUEO_MS / 1000), error: "Cuenta bloqueada temporalmente." };
      }
      escribirLocal(CLAVE_BLOQUEO, blq);
      registrarEvento(userClean || "desconocido", "login_fallido", "Credenciales inválidas", "error");
      return { ok: false, error: "Usuario o contraseña incorrectos." };
    }

    escribirLocal(CLAVE_BLOQUEO, { intentos: 0, hasta: 0 });
    encontrado.ultimoAcceso = now;
    escribirLocal(CLAVE_USUARIOS, lista);
    var sesion = {
      id: encontrado.id, usuario: encontrado.usuario, nombre: encontrado.nombre,
      rol: encontrado.rol, entidad: encontrado.entidad, expira: now + SESION_EXPIRA_MS
    };
    escribirSesion(CLAVE_SESION_ADM, sesion);
    registrarEvento(encontrado.usuario, "login_exitoso", "Rol: " + encontrado.rol, "ok");
    return { ok: true, sesion: sesion };
  }

  function sesionActual() {
    var s = leerSesion(CLAVE_SESION_ADM);
    if (!s) return null;
    if (Date.now() > s.expira) {
      escribirSesion(CLAVE_SESION_ADM, null);
      return null;
    }
    s.expira = Date.now() + SESION_EXPIRA_MS;
    escribirSesion(CLAVE_SESION_ADM, s);
    return s;
  }

  function cerrarSesion() {
    var s = leerSesion(CLAVE_SESION_ADM);
    if (s) registrarEvento(s.usuario, "logout", "Cierre de sesión manual", "ok");
    escribirSesion(CLAVE_SESION_ADM, null);
  }

  function tienePermiso(accion) {
    var s = sesionActual();
    if (!s) return false;
    if (s.rol === "admin") return true;
    if (accion === "usuarios" || accion === "reiniciar") return false;
    if (accion === "metricas" || accion === "franjas") return s.rol === "supervisor";
    return true;
  }

  // ---------- Cuenta opcional del ciudadano ----------
  function registrarCiudadano(datos) {
    var nombre = sanitizar(datos.nombre);
    var doc = sanitizar(datos.documento);
    var correo = sanitizar(datos.correo).toLowerCase();
    var clave = String(datos.clave || "");
    if (!nombre || !correo) return { ok: false, error: "Completa nombre y correo." };
    if (clave.length < 6) return { ok: false, error: "La contraseña debe tener al menos 6 caracteres." };
    var lista = leerLocal(CLAVE_CIUDADANOS) || [];
    if (lista.some(function (c) { return c.correo === correo; })) {
      return { ok: false, error: "Ya existe una cuenta con ese correo." };
    }
    var salt = generarSalt();
    var perfil = {
      id: "c-" + Date.now(),
      nombre: nombre,
      documentoCif: cifrarLocal(doc),
      documentoMask: enmascararDocumento(doc),
      correo: correo,
      preferencial: datos.preferencial || null,
      salt: salt,
      hash: hashClave(clave, salt),
      creadoEn: Date.now()
    };
    lista.push(perfil);
    escribirLocal(CLAVE_CIUDADANOS, lista);
    escribirLocal(CLAVE_SESION_CIU, { id: perfil.id, nombre: perfil.nombre, correo: perfil.correo, documentoMask: perfil.documentoMask, preferencial: perfil.preferencial });
    return { ok: true, ciudadano: ciudadanoActual() };
  }

  function loginCiudadano(correo, clave) {
    var mail = sanitizar(correo).toLowerCase();
    var lista = leerLocal(CLAVE_CIUDADANOS) || [];
    var c = lista.filter(function (x) { return x.correo === mail; })[0];
    if (!c || !verificarClave(String(clave || ""), c.salt, c.hash)) {
      return { ok: false, error: "Correo o contraseña incorrectos." };
    }
    escribirLocal(CLAVE_SESION_CIU, { id: c.id, nombre: c.nombre, correo: c.correo, documentoMask: c.documentoMask, preferencial: c.preferencial });
    return { ok: true, ciudadano: ciudadanoActual() };
  }

  function ciudadanoActual() { return leerLocal(CLAVE_SESION_CIU); }
  function logoutCiudadano() {
    delete memLocal[CLAVE_SESION_CIU];
    try { localStorage.removeItem(CLAVE_SESION_CIU); } catch (e) { /* noop */ }
  }
  function actualizarPreferenciaCiudadano(datos) {
    var actual = ciudadanoActual();
    if (!actual) return null;
    var lista = leerLocal(CLAVE_CIUDADANOS) || [];
    lista.forEach(function (c) {
      if (c.id === actual.id) {
        if (datos.nombre) { c.nombre = sanitizar(datos.nombre); actual.nombre = c.nombre; }
        if (datos.preferencial !== undefined) { c.preferencial = datos.preferencial || null; actual.preferencial = c.preferencial; }
      }
    });
    escribirLocal(CLAVE_CIUDADANOS, lista);
    escribirLocal(CLAVE_SESION_CIU, actual);
    return actual;
  }

  function borrarTodosDatosLocales() {
    var claves = ["ty-mis-turnos-v2", CLAVE_CIUDADANOS, CLAVE_SESION_CIU, "ty-notif-on"];
    claves.forEach(function (k) {
      delete memLocal[k];
      try { localStorage.removeItem(k); } catch (e) { /* noop */ }
    });
    registrarEvento("ciudadano", "borrado_datos_locales", "Ejercicio de derecho de supresión (Ley 1581)", "ok");
  }

  function webCryptoDisponible() {
    return typeof crypto !== "undefined" && !!crypto.subtle && typeof TextEncoder === "function";
  }

  function obtenerClaveAES() {
    var raw = utf8Bytes(sha256(CLAVE_LOCAL)).slice(0, 32);
    return crypto.subtle.importKey("raw", new Uint8Array(raw), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  }

  function cifrarAES(texto) {
    if (!webCryptoDisponible()) return Promise.resolve("v1:" + cifrarLocal(texto));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var datos = new TextEncoder().encode(String(texto || ""));
    return obtenerClaveAES().then(function (key) {
      return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, datos);
    }).then(function (buf) {
      var arr = new Uint8Array(buf), out = new Uint8Array(12 + arr.length);
      out.set(iv, 0); out.set(arr, 12);
      var bin = "";
      for (var i = 0; i < out.length; i++) bin += String.fromCharCode(out[i]);
      return "aes:" + btoa(bin);
    }).catch(function () {
      return "v1:" + cifrarLocal(texto);
    });
  }

  function descifrarAES(payload) {
    var s = String(payload || "");
    if (s.indexOf("aes:") !== 0 || !webCryptoDisponible()) {
      return Promise.resolve(descifrarLocal(s.replace(/^v1:/, "")));
    }
    try {
      var bin = atob(s.slice(4)), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var iv = bytes.slice(0, 12), data = bytes.slice(12);
      return obtenerClaveAES().then(function (key) {
        return crypto.subtle.decrypt({ name: "AES-GCM", iv: iv }, key, data);
      }).then(function (plain) {
        return new TextDecoder().decode(plain);
      }).catch(function () { return ""; });
    } catch (e) {
      return Promise.resolve("");
    }
  }

  function resumenSeguridad() {
    return {
      algoritmoHash: "SHA-256 (64 rondas + sal)",
      cifrado: webCryptoDisponible() ? "Web Crypto AES-GCM 256" : "Local XOR+Base64 (file://)",
      bloqueoIntentos: MAX_INTENTOS,
      expiracionMin: Math.round(SESION_EXPIRA_MS / 60000)
    };
  }

  return {
    sha256: sha256, generarSalt: generarSalt, hashClave: hashClave, verificarClave: verificarClave, fuerzaClave: fuerzaClave,
    sanitizar: sanitizar, enmascararDocumento: enmascararDocumento, enmascararTelefono: enmascararTelefono,
    cifrarLocal: cifrarLocal, descifrarLocal: descifrarLocal,
    webCryptoDisponible: webCryptoDisponible, cifrarAES: cifrarAES, descifrarAES: descifrarAES, resumenSeguridad: resumenSeguridad,
    listarUsuarios: listarUsuarios, crearUsuario: crearUsuario, actualizarUsuario: actualizarUsuario, eliminarUsuario: eliminarUsuario,
    autenticar: autenticar, sesionActual: sesionActual, cerrarSesion: cerrarSesion, tienePermiso: tienePermiso,
    registrarEvento: registrarEvento, listarAuditoria: listarAuditoria,
    registrarCiudadano: registrarCiudadano, loginCiudadano: loginCiudadano,
    ciudadanoActual: ciudadanoActual, logoutCiudadano: logoutCiudadano,
    actualizarPreferenciaCiudadano: actualizarPreferenciaCiudadano, borrarTodosDatosLocales: borrarTodosDatosLocales
  };
})();
