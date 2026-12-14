/* Web Push sin dependencias: cifrado aes128gcm (RFC 8291) y firma VAPID (RFC 8292). */
"use strict";
const crypto = require("node:crypto");

const b64 = (buf) => Buffer.from(buf).toString("base64url");
const de64 = (txt) => Buffer.from(String(txt), "base64url");
const hmac = (clave, datos) => crypto.createHmac("sha256", clave).update(datos).digest();

/* Devuelve el cuerpo cifrado. salt y privadaEmisor solo se fijan en las pruebas. */
function cifrar(texto, p256dh, auth, salt, privadaEmisor) {
  const publicaUA = de64(p256dh);
  const ecdh = crypto.createECDH("prime256v1");
  if (privadaEmisor) ecdh.setPrivateKey(de64(privadaEmisor));
  else ecdh.generateKeys();
  const publicaEmisor = ecdh.getPublicKey();
  const secreto = ecdh.computeSecret(publicaUA);
  salt = salt ? de64(salt) : crypto.randomBytes(16);

  const prkClave = hmac(de64(auth), secreto);
  const ikm = hmac(prkClave, Buffer.concat([Buffer.from("WebPush: info\0"), publicaUA, publicaEmisor, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, "Content-Encoding: aes128gcm\0\x01").subarray(0, 16);
  const nonce = hmac(prk, "Content-Encoding: nonce\0\x01").subarray(0, 12);

  const cifrador = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const cifrado = Buffer.concat([cifrador.update(Buffer.concat([Buffer.from(texto), Buffer.from([2])])), cifrador.final(), cifrador.getAuthTag()]);
  const tamano = Buffer.alloc(4);
  tamano.writeUInt32BE(4096);
  return Buffer.concat([salt, tamano, Buffer.from([publicaEmisor.length]), publicaEmisor, cifrado]);
}

function crearClaves() {
  const ecdh = crypto.createECDH("prime256v1");
  ecdh.generateKeys();
  return { publica: b64(ecdh.getPublicKey()), privada: b64(ecdh.getPrivateKey()) };
}

function cabeceraVapid(endpoint, claves, contacto) {
  const publica = de64(claves.publica);
  const llave = crypto.createPrivateKey({
    format: "jwk",
    key: { kty: "EC", crv: "P-256", d: claves.privada, x: b64(publica.subarray(1, 33)), y: b64(publica.subarray(33, 65)) }
  });
  const datos = b64(JSON.stringify({ typ: "JWT", alg: "ES256" })) + "." +
    b64(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: contacto }));
  const firma = crypto.sign("sha256", Buffer.from(datos), { key: llave, dsaEncoding: "ieee-p1363" });
  return "vapid t=" + datos + "." + b64(firma) + ", k=" + claves.publica;
}

// Solo se envía a servicios de push conocidos: el endpoint lo manda el navegador y no se confía en él.
const SERVICIOS = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;
function endpointPermitido(endpoint) {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && SERVICIOS.test(u.hostname);
  } catch (e) { return false; }
}

async function enviar(suscripcion, mensaje, claves, contacto) {
  if (!endpointPermitido(suscripcion.endpoint)) return { ok: false, estado: 0 };
  const res = await fetch(suscripcion.endpoint, {
    method: "POST",
    headers: {
      Authorization: cabeceraVapid(suscripcion.endpoint, claves, contacto),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "3600",
      Urgency: "high"
    },
    body: cifrar(JSON.stringify(mensaje), suscripcion.keys.p256dh, suscripcion.keys.auth),
    signal: AbortSignal.timeout(10000)
  });
  return { ok: res.ok, estado: res.status };
}

module.exports = { cifrar, crearClaves, cabeceraVapid, endpointPermitido, enviar };
