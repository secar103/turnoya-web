// Pruebas de integración del servidor y de las reglas:  node --test tests/servidor.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { crear } = require("../servidor/servidor");
const push = require("../servidor/push");

const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), "turnoya-"));
const enviados = [];
let desfase = 0;
// Reloj fijado a las 10:00 (dentro del horario de atención) que puede adelantarse
const base = new Date(); base.setHours(10, 0, 0, 0);
const inicio = Date.now();
const reloj = () => base.getTime() + (Date.now() - inicio) + desfase;

let app, url;
function arrancar() {
  app = crear({ datos: carpeta, claveAdmin: "Clave-segura-1", reloj, enviarPush: (s, m) => { enviados.push(m); return { ok: true, estado: 201 }; } });
  return new Promise((ok) => app.servidor.listen(0, "127.0.0.1", () => { url = "http://127.0.0.1:" + app.servidor.address().port; ok(); }));
}

function cliente() {
  let cookie = "";
  const turnos = [];
  async function pedir(ruta, cuerpo, cabeceras) {
    const h = { "X-Turnos": turnos.join(","), Cookie: cookie, ...cabeceras };
    if (cuerpo) h["Content-Type"] = h["Content-Type"] || "application/json";
    const r = await fetch(url + ruta, { method: cuerpo ? "POST" : "GET", headers: h, body: cuerpo && JSON.stringify(cuerpo) });
    const nueva = r.headers.getSetCookie()[0];
    if (nueva) cookie = nueva.split(";")[0];
    const tipo = r.headers.get("content-type") || "";
    const datos = tipo.includes("json") ? await r.json() : await r.text();
    if (datos && datos.token) turnos.push(datos.token);
    return { http: r.status, datos, cabeceras: r.headers };
  }
  pedir.orden = async (nombre, args) => (await pedir("/api/comando", { nombre, args })).datos;
  pedir.estado = async () => (await pedir("/api/estado")).datos;
  return pedir;
}

const anonimo = cliente(), ciudadano = cliente(), otro = cliente(), admin = cliente(), operador = cliente();
let codigo;

test.before(arrancar);
test.after(() => { app.cerrar(); fs.rmSync(carpeta, { recursive: true, force: true }); });

test("un turno pedido en un dispositivo aparece en otro", async () => {
  const r = await ciudadano.orden("pedirVirtual", { entidad: "univalle", servicio: "A", ciudadano: { nombre: "Marta Prueba", docMask: "1112223334", telMask: "3154802291" } });
  assert.equal(r.ok, true);
  codigo = r.turno.codigo;
  const visto = (await otro.estado()).estado.entidades.univalle.turnos[codigo];
  assert.equal(visto.estado, "en-camino");
  assert.equal(visto.ciudadano, undefined, "otra persona no ve datos personales");
  const mio = (await ciudadano.estado()).estado.entidades.univalle.turnos[codigo];
  assert.equal(mio.mio, true);
  assert.equal(mio.ciudadano.docMask, "••••3334");
  assert.equal(mio.ciudadano.telMask, "••• 2291");
});

test("los códigos no se repiten entre sedes", async () => {
  const a = await otro.orden("pedirVirtual", { entidad: "univalle-cali", servicio: "A" });
  const b = await otro.orden("pedirVirtual", { entidad: "univalle-buga", servicio: "A" });
  assert.equal(new Set([codigo, a.turno.codigo, b.turno.codigo]).size, 3);
});

test("con sesión de funcionario en el mismo navegador el turno sigue siendo propio", async () => {
  const mixto = cliente();
  await mixto("/api/login", { usuario: "admin", clave: "Clave-segura-1" });
  const r = await mixto.orden("pedirVirtual", { entidad: "banco-andino", servicio: "C" });
  assert.equal((await mixto.estado()).estado.entidades["banco-andino"].turnos[r.turno.codigo].mio, true);
});

test("sin sesión no se puede operar ni ver usuarios ni el código de sala", async () => {
  for (const nombre of ["llamar", "cerrarTurno", "validarPrioridad", "cerrarFranja", "pedirPresencial"]) {
    const r = await anonimo.orden(nombre, { entidad: "univalle", modulo: 1, servicio: "A" });
    assert.equal(r.ok, false, nombre);
  }
  assert.equal((await anonimo.orden("reiniciar", {})).ok, false);
  const d = await anonimo.estado();
  assert.equal(d.usuarios, undefined);
  assert.equal(d.codigoSala, undefined);
});

test("solo quien pidió el turno puede cancelarlo o hacer check-in", async () => {
  const r = await otro.orden("cancelar", { entidad: "univalle", codigo });
  assert.equal(r.ok, false);
  const mal = await ciudadano.orden("checkIn", { entidad: "univalle", codigo, codigoSala: "0000" });
  assert.equal(mal.ok, false);
});

test("login: credenciales, cookie protegida y bloqueo", async () => {
  const atacante = cliente();
  let r;
  for (let i = 0; i < 5; i++) r = await atacante("/api/login", { usuario: "admin", clave: "mala" });
  assert.equal(r.http, 429);
  assert.equal((await atacante("/api/login", { usuario: "admin", clave: "Clave-segura-1" })).http, 429, "bloqueado aunque acierte");
  desfase += 31000;
  r = await admin("/api/login", { usuario: "admin", clave: "Clave-segura-1" });
  assert.equal(r.datos.ok, true);
  assert.match(r.cabeceras.getSetCookie()[0], /HttpOnly; SameSite=Strict/);
  const d = await admin.estado();
  assert.match(d.codigoSala, /^\d{4}$/);
  assert.equal(d.usuarios.length, 1);
  assert.equal(d.usuarios[0].hash, undefined);
});

test("roles: el operador solo opera su entidad", async () => {
  const alta = await admin("/api/usuarios", { accion: "crear", datos: { usuario: "oper", nombre: "Operario", clave: "modulo123", rol: "operador", entidad: "univalle" } });
  assert.equal(alta.datos.ok, true);
  await operador("/api/login", { usuario: "oper", clave: "modulo123" });
  assert.equal((await operador.orden("llamar", { entidad: "banco-andino", modulo: 1 })).ok, false);
  assert.equal((await operador.orden("cerrarFranja", { entidad: "univalle", inicio: reloj(), cerrar: true })).ok, false);
  assert.equal((await operador("/api/usuarios", { accion: "crear", datos: { usuario: "intruso", nombre: "x", clave: "123456", rol: "admin" } })).http, 403);
  assert.equal((await operador.estado()).auditoria, undefined);
});

test("flujo completo: check-in, llamado con push, atención y calificación", async () => {
  const sala = app.codigoSala();
  assert.equal((await ciudadano.orden("checkIn", { entidad: "univalle", codigo, codigoSala: sala })).ok, true);
  const alta = await ciudadano("/api/push/suscribir", { suscripcion: { endpoint: "https://updates.push.services.mozilla.com/wpush/v2/x", keys: { p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" } }, turnos: [{ entidad: "univalle", codigo }] });
  assert.equal(alta.datos.turnos, 1);
  const l = await operador.orden("llamar", { entidad: "univalle", modulo: 1 });
  assert.equal(l.turno.codigo, codigo);
  const llamados = () => enviados.filter((m) => m.tag.startsWith("llamado-") && m.tag.endsWith(codigo)).length;
  assert.equal(llamados(), 1, "debe enviar el push del llamado");
  // tras transferirlo, el nuevo llamado también avisa (antes se perdía)
  desfase += 1000;
  await operador.orden("transferir", { entidad: "univalle", modulo: 1, destino: "B" });
  for (let i = 0; i < 30; i++) {
    const r = await operador.orden("llamar", { entidad: "univalle", modulo: 2 });
    if (!r.turno || r.turno.codigo === codigo) break;
    await operador.orden("cerrarTurno", { entidad: "univalle", modulo: 2, resultado: "atendido" });
  }
  assert.equal(llamados(), 2, "segundo llamado tras transferir");
  await operador.orden("transferir", { entidad: "univalle", modulo: 2, destino: "A" });
  await operador.orden("llamar", { entidad: "univalle", modulo: 1 });
  assert.equal((await operador.orden("cerrarTurno", { entidad: "univalle", modulo: 1, resultado: "atendido" })).ok, true);
  assert.equal((await ciudadano.orden("calificar", { entidad: "univalle", codigo, estrellas: 5, comentario: "Bien" })).ok, true);
});

test("push solo hacia servicios conocidos (evita SSRF)", async () => {
  const r = await ciudadano("/api/push/suscribir", { suscripcion: { endpoint: "https://127.0.0.1/x", keys: { p256dh: "a", auth: "b" } }, turnos: [] });
  assert.equal(r.http, 400);
});

test("los datos quedan cifrados en disco y persisten al reiniciar", async () => {
  for (const f of fs.readdirSync(carpeta).filter((f) => f.startsWith("turnoya.db"))) {
    assert.equal(fs.readFileSync(path.join(carpeta, f)).includes("Marta Prueba"), false, f);
  }
  app.cerrar();
  await arrancar();
  const d = await ciudadano.estado();
  assert.equal(d.estado.entidades.univalle.turnos[codigo].ciudadano.nombre, "Marta Prueba");
});

test("cuenta ciudadana y borrado de datos", async () => {
  const reg = await ciudadano("/api/ciudadano", { accion: "registro", datos: { nombre: "Marta Prueba", documento: "1112223334", correo: "marta@example.com", clave: "secreta1" } });
  assert.equal(reg.datos.ok, true);
  assert.equal((await ciudadano.estado()).ciudadano.documentoMask, "••••3334");
  assert.equal((await ciudadano("/api/ciudadano", { accion: "borrar" })).datos.ok, true);
  const d = await ciudadano.estado();
  assert.equal(d.ciudadano, null);
  await admin("/api/login", { usuario: "admin", clave: "Clave-segura-1" });
  assert.equal(JSON.stringify((await admin.estado()).estado).includes("Marta Prueba"), false);
});

test("fuera del horario no se emiten turnos", async () => {
  const guardado = desfase;
  desfase += 13 * 3600000; // 23:00 del mismo día
  const r = await anonimo.orden("pedirVirtual", { entidad: "univalle", servicio: "A" });
  desfase = guardado;
  assert.equal(r.ok, false);
  assert.match(r.error, /cerrada/);
});

test("CSRF, archivos privados y cabeceras", async () => {
  const csrf = await anonimo("/api/comando", { nombre: "llamar", args: {} }, { Origin: "https://otro.example" });
  assert.equal(csrf.http, 403);
  for (const ruta of ["/servidor/servidor.js", "/servidor/datos/clave.key", "/.git/config", "/README.md", "/js/..%2fservidor%2fpush.js"]) {
    assert.equal((await anonimo(ruta)).http, 404, ruta);
  }
  const pagina = await anonimo("/turnos.html");
  assert.match(pagina.cabeceras.get("content-security-policy"), /script-src 'self'/);
  assert.match((await anonimo("/js/entorno.js")).datos, /servidor: true/);
});

test("Web Push: coincide con el ejemplo del RFC 8291", () => {
  const cuerpo = push.cifrar("When I grow up, I want to be a watermelon",
    "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", "BTBZMqHH6r4Tts7J_aSIgg",
    "DGv6ra1nlYgDCS1FRnbzlw", "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw");
  assert.equal(cuerpo.toString("base64url"),
    "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
});

test("el motivo de la prioridad no es público y no se aceptan claves heredadas", async () => {
  const dueno = cliente(), ajeno = cliente();
  const r = await dueno.orden("pedirVirtual", { entidad: "eps-vida-sana", servicio: "A", preferencial: "embarazo" });
  const id = r.turno.codigo;
  assert.equal((await dueno.estado()).estado.entidades["eps-vida-sana"].turnos[id].preferencial, "embarazo");
  assert.equal((await ajeno.estado()).estado.entidades["eps-vida-sana"].turnos[id].preferencial, "reservada");
  const raro = await ajeno.orden("pedirVirtual", { entidad: "eps-vida-sana", servicio: "A", preferencial: "constructor" });
  assert.equal(raro.turno.preferencial, null);
});

test("borrar datos sin nada que borrar no llena la auditoría", async () => {
  await admin("/api/login", { usuario: "admin", clave: "Clave-segura-1" });
  const antes = (await admin.estado()).auditoria.length;
  const ajeno = cliente();
  for (let i = 0; i < 6; i++) await ajeno("/api/ciudadano", { accion: "borrar" });
  assert.equal((await ajeno("/api/ciudadano", { accion: "borrar" })).http, 429);
  assert.equal((await admin.estado()).auditoria.length, antes);
});

test("la sesión de sala solo permite ver el código y las lecturas no renuevan la de funcionario", async () => {
  const pantalla = cliente();
  await pantalla("/api/login", { usuario: "admin", clave: "Clave-segura-1" });
  const sala = await pantalla("/api/sala", {});
  const cookieSala = sala.cabeceras.getSetCookie()[0].split(";")[0];
  const d = (await cliente()("/api/estado", null, { Cookie: cookieSala })).datos;
  assert.match(d.codigoSala, /^\d{4}$/);
  assert.equal(d.sesion, null);
  desfase += 40 * 60000;
  await pantalla.estado();
  desfase += 25 * 60000;
  assert.equal((await pantalla.estado()).sesion, null, "caduca aunque la página siga leyendo");
  desfase -= 65 * 60000;
});

test("una base de demostración no se puede abrir en modo real", () => {
  const otra = fs.mkdtempSync(path.join(os.tmpdir(), "turnoya-demo-"));
  crear({ datos: otra, demo: true, reloj }).cerrar();
  assert.throws(() => crear({ datos: otra, reloj }), /demostración/);
  fs.rmSync(otra, { recursive: true, force: true });
});
