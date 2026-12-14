/* Pruebas del motor de la cola y de la agenda. Se ejecutan abriendo queue.test.html
   o con Node: node tests/ejecutar.js */
(function () {
  var C = TY.config, Q = TY.queue, A = TY.agenda, MIN = C.MIN;
  var resultados = [];

  function prueba(nombre, fn) {
    var guardado = {};
    ["FRANJA_MIN", "CUOTA_CITAS", "ANTELACION_MIN"].forEach(function (k) { guardado[k] = C[k]; });
    try { fn(); resultados.push({ nombre: nombre, ok: true }); }
    catch (e) { resultados.push({ nombre: nombre, ok: false, error: e.message }); }
    for (var k in guardado) C[k] = guardado[k];
  }
  function igual(a, b, msg) {
    if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || "") + " esperado " + JSON.stringify(b) + " y fue " + JSON.stringify(a));
  }
  function cierto(v, msg) { if (!v) throw new Error(msg || "se esperaba verdadero"); }

  // 12 de diciembre de 2026, a la hora indicada
  function h(hh, mm) { return new Date(2026, 11, 12, hh, mm || 0, 0).getTime(); }
  // Fila de un solo servicio «C» con horario 07:00–17:00 y franjas de 15 min
  function fila(letras) {
    C.FRANJA_MIN = 15; C.ANTELACION_MIN = 20;
    var servicios = (letras || ["C"]).map(function (l) { return { letra: l, nombre: l }; });
    return Q.crearFila({ servicios: servicios }, { abre: h(7), cierra: h(17) });
  }
  function sala(f, letra, ahora, pref, ms) { var t = Q.pedirPresencial(f, letra, pref || null, ms); return t; }

  prueba("Ejemplo del plan: orden de una fila mezclada", function () {
    var f = fila(), n = {};
    n.C011 = Q.pedirVirtual(f, "C", null, h(9, 30)); Q.checkIn(f, n.C011.codigo, h(9, 40));
    n.C012 = Q.pedirPresencial(f, "C", null, h(9, 50));
    n.C013 = Q.pedirPresencial(f, "C", "embarazo", h(9, 55));
    n.C014 = Q.pedirVirtual(f, "C", "adulto-mayor", h(9, 50)); Q.checkIn(f, n.C014.codigo, h(9, 58));
    n.C015 = Q.pedirPresencial(f, "C", null, h(9, 30));
    n.C016 = Q.pedirVirtual(f, "C", null, h(9, 40));                       // en camino: no es elegible
    n.C017 = Q.pedirPresencial(f, "C", null, h(10, 0));
    var nombre = {}; Object.keys(n).forEach(function (k) { nombre[n[k].codigo] = k; });
    var orden = Q.enOrden(f, ["C"], h(10, 0), true).map(function (t) { return nombre[t.codigo]; });
    igual(orden, ["C013", "C015", "C014", "C011", "C012", "C017"]);
  });

  prueba("Sin inanición: pasada la ventana de 40 min nadie adelanta al turno normal", function () {
    var f = fila();
    var v = Q.pedirVirtual(f, "C", null, h(9, 40)); Q.checkIn(f, v.codigo, h(9, 40));
    var pref1 = Q.pedirPresencial(f, "C", "embarazo", h(10, 15));      // clave 9:35 → lo adelanta
    var pref2 = Q.pedirPresencial(f, "C", "embarazo", h(10, 20));      // clave 9:40 → empata y pierde el desempate
    var orden = Q.enOrden(f, ["C"], h(10, 20), true).map(function (t) { return t.codigo; });
    igual(orden, [pref1.codigo, v.codigo, pref2.codigo]);
  });

  prueba("Capacidad: 15 min / 1 módulo / 5 min = 3 cupos y 1 para citas; con cuota 0 sigue habiendo 1", function () {
    var f = fila();
    igual(A.capacidad(f, "C"), { total: 3, citas: 1 });
    C.CUOTA_CITAS = 0;
    igual(A.capacidad(f, "C").citas, 1);
    cierto(A.capacidad(fila(), "C").citas < A.capacidad(fila(), "C").total, "la cuota debe dejar cupo a quien llega sin cita");
  });

  prueba("Franjas: no se ofrecen pasadas, antes de la antelación ni la que termina después del cierre", function () {
    var f = fila(), ahora = h(10, 0);
    var l = A.listar(f, "C", ahora);
    cierto(l.every(function (x) { return x.inicio >= ahora; }), "hay franjas pasadas");
    igual(l.filter(function (x) { return x.ok; })[0].inicio, h(10, 30), "primera franja");
    igual(l[l.length - 1].inicio, h(16, 45), "última franja");
    igual(A.ofrecible(f, "C", h(10, 15), ahora).motivo, "pronto");
  });

  prueba("Franja llena no se ofrece; al cancelar vuelve a ofrecerse", function () {
    var f = fila(), ahora = h(9, 0);
    var r = A.reservar(f, "C", h(10, 0), null, ahora);
    cierto(r.ok);
    igual(A.ofrecible(f, "C", h(10, 0), ahora).motivo, "llena");
    cierto(Q.cancelar(f, r.turno.codigo, ahora).ok);
    cierto(A.ofrecible(f, "C", h(10, 0), ahora).ok);
  });

  prueba("Módulo cerrado: sin franjas; en pausa: siguen ofreciéndose", function () {
    var f = fila(), ahora = h(9, 0);
    Q.estadoModulo(f, 1, "pausa", ahora);
    cierto(A.ofrecible(f, "C", h(10, 0), ahora).ok, "en pausa debe ofrecerse");
    Q.estadoModulo(f, 1, "cerrado", ahora);
    cierto(A.listar(f, "C", ahora).every(function (x) { return !x.ok; }), "cerrado no debe ofrecer nada");
  });

  prueba("Factibilidad: con 12 en sala no se ofrece una hora que la cola no alcanza", function () {
    var f = fila(), ahora = h(10, 0);
    for (var i = 0; i < 12; i++) Q.pedirPresencial(f, "C", null, ahora - i * MIN);
    var primera = A.listar(f, "C", ahora).filter(function (x) { return x.ok; })[0].inicio;
    cierto(primera >= ahora + (12 * Q.promedio(f, "C") - C.HOLGURA_BACKLOG) * MIN, "primera franja demasiado pronto");
  });

  prueba("Check-in de cita: ventana, puntual, tarde y no llegó", function () {
    function cita(pref) { var f = fila(); var t = A.reservar(f, "C", h(10, 0), pref || null, h(9, 0)).turno; return { f: f, t: t }; }
    var a = cita(); var r = Q.checkIn(a.f, a.t.codigo, h(9, 29));
    cierto(!r.ok && r.abre === h(9, 30), "a −31 debe rechazarse");
    [h(9, 30), h(10, 0), h(10, 10)].forEach(function (c) {
      var x = cita(); cierto(Q.checkIn(x.f, x.t.codigo, c).ok); igual(x.t.clave, h(10, 0) - C.BONO_CITA, "clave a " + new Date(c).getMinutes());
    });
    [h(10, 11), h(10, 30)].forEach(function (c) {
      var x = cita(); Q.checkIn(x.f, x.t.codigo, c); cierto(x.t.tarde, "debe ser tarde"); igual(x.t.clave, c - C.BONO_PRESENCIAL);
    });
    var z = cita(); cierto(!Q.checkIn(z.f, z.t.codigo, h(10, 31)).ok, "a +31 vence");
    Q.barrido(z.f, h(10, 31)); igual(z.t.estado, "no-llego");
    var p = cita("adulto-mayor"); Q.checkIn(p.f, p.t.codigo, h(9, 50)); igual(p.t.clave, h(10, 0) - 45 * MIN, "cita preferencial");
  });

  prueba("Una cita en sala no se llama antes de 5 min de su hora; llegar temprano no da ventaja", function () {
    var a = fila(); var t = A.reservar(a, "C", h(10, 0), null, h(9, 0)).turno;
    Q.checkIn(a, t.codigo, h(9, 35));
    cierto(!Q.llamable(t, h(9, 54)), "9:54 aún no"); cierto(Q.llamable(t, h(9, 55)), "9:55 sí");
    var b = fila(); var u = A.reservar(b, "C", h(10, 0), null, h(9, 0)).turno;
    Q.checkIn(b, u.codigo, h(10, 0)); igual(u.clave, t.clave, "temprano = puntual");
  });

  prueba("Reprogramar: conserva el código y respeta límites", function () {
    var f = fila(), ahora = h(9, 0);
    var t = A.reservar(f, "C", h(10, 0), null, ahora).turno, codigo = t.codigo;
    cierto(A.reprogramar(f, codigo, h(10, 15), ahora).ok); igual(t.codigo, codigo); igual(t.cita.inicio, h(10, 15));
    cierto(A.reprogramar(f, codigo, h(10, 30), ahora).ok);
    cierto(!A.reprogramar(f, codigo, h(10, 45), ahora).ok, "la tercera se rechaza");
    var g = fila(), u = A.reservar(g, "C", h(10, 0), null, ahora).turno;
    cierto(!A.reprogramar(g, u.codigo, h(10, 15), h(9, 31)).ok, "dentro del corte de 30 min se rechaza");
    Q.checkIn(g, u.codigo, h(9, 40));
    cierto(!A.reprogramar(g, u.codigo, h(10, 15), h(9, 41)).ok, "después del check-in se rechaza");
  });

  prueba("Cancelar: no después de la llamada ni dentro del corte", function () {
    var f = fila(), t = Q.pedirPresencial(f, "C", null, h(10, 0));
    Q.siguiente(f, 1, h(10, 1));
    cierto(!Q.cancelar(f, t.codigo, h(10, 2)).ok, "llamado no se cancela");
    var g = fila(), c = A.reservar(g, "C", h(10, 0), null, h(9, 0)).turno;
    cierto(!Q.cancelar(g, c.codigo, h(9, 45)).ok, "dentro de 30 min no se cancela");
    cierto(Q.cancelar(g, c.codigo, h(9, 45), true).ok, "el operador sí puede forzarlo");
  });

  prueba("Reactivar ausente: recupera su clave, una vez y dentro de 15 min", function () {
    var f = fila(), t = Q.pedirPresencial(f, "C", "embarazo", h(10, 0)), clave = t.clave;
    Q.pedirPresencial(f, "C", null, h(10, 1));
    Q.siguiente(f, 1, h(10, 2)); Q.cerrar(f, 1, "ausente", h(10, 5));
    cierto(Q.reactivar(f, t.codigo, h(10, 8)).ok); igual(t.clave, clave); igual(t.llamadas, 0);
    Q.siguiente(f, 1, h(10, 9)); Q.cerrar(f, 1, "ausente", h(10, 10));
    cierto(!Q.reactivar(f, t.codigo, h(10, 12)).ok, "solo una vez");
    var g = fila(), u = Q.pedirPresencial(g, "C", null, h(10, 0));
    Q.siguiente(g, 1, h(10, 1)); Q.cerrar(g, 1, "ausente", h(10, 2));
    cierto(!Q.reactivar(g, u.codigo, h(10, 18)).ok, "pasados 15 min no");
    var v = A.reservar(g, "C", h(12, 0), null, h(10, 0)).turno; Q.barrido(g, h(12, 31));
    cierto(!Q.reactivar(g, v.codigo, h(12, 32)).ok, "no-llego no se reactiva");
  });

  prueba("Transferir: conserva código, clave, prioridad e historial", function () {
    var f = fila(["A", "B"]), t = Q.pedirPresencial(f, "A", "discapacidad", h(10, 0)), clave = t.clave;
    Q.siguiente(f, 1, h(10, 1));
    cierto(Q.transferir(f, 1, "B", h(10, 3)).ok);
    igual(t.servicio, "B"); igual(t.clave, clave); igual(t.preferencial, "discapacidad"); igual(t.estado, "en-sala");
    cierto(t.historial.some(function (e) { return e.e === "transferido" && e.de === "A" && e.a === "B"; }));
    igual(f.modulos[0].turno, null);
    igual(Q.siguiente(f, 2, h(10, 4)).turno.codigo, t.codigo);
  });

  prueba("Módulos: no se pausa con un turno en curso y solo el disponible recibe turnos", function () {
    var f = fila(); Q.pedirPresencial(f, "C", null, h(10, 0));
    Q.estadoModulo(f, 1, "pausa", h(10, 0));
    cierto(!Q.siguiente(f, 1, h(10, 1)).ok, "en pausa no llama");
    Q.estadoModulo(f, 1, "disponible", h(10, 1));
    Q.siguiente(f, 1, h(10, 2));
    cierto(!Q.estadoModulo(f, 1, "cerrado", h(10, 3)).ok, "con turno en curso no se cierra");
  });

  prueba("Rellamar hasta el máximo", function () {
    var f = fila(); Q.pedirPresencial(f, "C", null, h(10, 0)); Q.siguiente(f, 1, h(10, 1));
    cierto(Q.repetir(f, 1, h(10, 2)).ok); cierto(Q.repetir(f, 1, h(10, 3)).ok);
    cierto(!Q.repetir(f, 1, h(10, 4)).ok, "a la cuarta no");
  });

  prueba("Secuencia completa con citas, preferenciales y tarde (un módulo, un llamado cada 5 min)", function () {
    var f = fila(), n = {}, ev = [];
    function cita(nom, ini, pref) { n[nom] = A.reservar(f, "C", ini, pref || null, h(9, 0)).turno; }
    cita("C1", h(10, 0)); cita("C2", h(10, 15), "adulto-mayor"); cita("C3", h(10, 30)); cita("C4", h(10, 45));
    ev.push([h(9, 45), function () { Q.checkIn(f, n.C1.codigo, h(9, 45)); }]);
    ev.push([h(9, 52), function () { n.W1 = Q.pedirPresencial(f, "C", null, h(9, 52)); }]);
    ev.push([h(9, 55), function () { n.V1 = Q.pedirVirtual(f, "C", null, h(9, 55)); Q.checkIn(f, n.V1.codigo, h(9, 55)); }]);
    ev.push([h(10, 1), function () { n.W2 = Q.pedirPresencial(f, "C", null, h(10, 1)); }]);
    ev.push([h(10, 3), function () { n.P1 = Q.pedirPresencial(f, "C", "embarazo", h(10, 3)); }]);
    ev.push([h(10, 20), function () { Q.checkIn(f, n.C2.codigo, h(10, 20)); n.W3 = Q.pedirPresencial(f, "C", null, h(10, 20)); }]);
    ev.push([h(10, 42), function () { Q.checkIn(f, n.C3.codigo, h(10, 42)); }]);
    var nombre = function (cod) { return Object.keys(n).filter(function (k) { return n[k].codigo === cod; })[0]; };
    var llamados = [];
    for (var min = 9 * 60 + 45; min <= 11 * 60 + 20; min++) {
      var ahora = h(Math.floor(min / 60), min % 60);
      ev.forEach(function (e) { if (e[0] === ahora) e[1](); });
      if (min >= 10 * 60 && (min - 600) % 5 === 0) {
        if (f.modulos[0].turno) Q.cerrar(f, 1, "atendido", ahora - MIN);
        var r = Q.siguiente(f, 1, ahora);
        if (r.turno) llamados.push(nombre(r.turno.codigo));
      }
      Q.barrido(f, ahora);
    }
    igual(llamados, ["W1", "P1", "C1", "W2", "C2", "V1", "W3", "C3"]);
    igual(n.C4.estado, "no-llego");
  });

  prueba("ETA de quien llega sin cita incluye las citas con mejor clave (× 0,85)", function () {
    var f = fila(); A.reservar(f, "C", h(10, 15), null, h(9, 0));
    var w = Q.pedirPresencial(f, "C", null, h(10, 20));      // clave 10:10 > cita 10:15 − 15 = 10:00
    igual(Q.eta(f, w, h(10, 20)).delante, 1);
  });

  prueba("Reservas simultáneas: la segunda de la última plaza se rechaza", function () {
    var f = fila(), ahora = h(9, 0);
    cierto(A.reservar(f, "C", h(10, 0), null, ahora).ok);
    cierto(!A.reservar(f, "C", h(10, 0), null, ahora).ok);
  });

  prueba("Métricas: cuentan atendidos, ausentes y espera promedio", function () {
    var f = fila(); Q.pedirPresencial(f, "C", null, h(10, 0)); Q.pedirPresencial(f, "C", null, h(10, 1));
    Q.siguiente(f, 1, h(10, 4)); Q.cerrar(f, 1, "atendido", h(10, 6));
    Q.siguiente(f, 1, h(10, 6)); Q.cerrar(f, 1, "ausente", h(10, 9));
    var m = Q.metricas(f);
    igual([m.atendidos, m.ausentes], [1, 1]);
    cierto(m.esperaMin > 4 && m.esperaMin < 6, "espera promedio ~ 4,5 min y fue " + m.esperaMin);
    igual(m.tasaAtencion, 50);
    igual(m.cumplimientoSla, 100);
  });

  prueba("Calificación post-atención y búsqueda de turno", function () {
    var f = fila(), t1 = Q.pedirVirtual(f, "C", null, h(10, 0));
    Q.checkIn(f, t1.codigo, h(10, 1));
    cierto(!Q.calificar(f, t1.codigo, 5, "Bien", h(10, 2)).ok, "no se califica antes de atender");
    Q.siguiente(f, 1, h(10, 3)); Q.cerrar(f, 1, "atendido", h(10, 6));
    cierto(Q.calificar(f, t1.codigo, 5, "Excelente atención", h(10, 7)).ok);
    var m = Q.metricas(f);
    igual(m.satisfaccionProm, 5);
    igual(m.satisfaccionCount, 1);
    igual(m.tasaVirtual, 100);
    var enc = Q.buscarTurno({ univalle: f }, t1.codigo.toLowerCase());
    cierto(enc && enc.entidadId === "univalle" && enc.turno.codigo === t1.codigo);
    igual(Q.buscarTurno({ univalle: f }, "Z999"), null);
  });

  prueba("Verificación de prioridad: validar y revocar recalcula la clave sin bono", function () {
    var f = fila();
    var normal = Q.pedirPresencial(f, "C", null, h(10, 0));
    var pref = Q.pedirPresencial(f, "C", "discapacidad", h(10, 10), null, { estado: "pendiente-recepcion", metodo: "recepcion", ref: "", archivo: "" });
    igual(Q.enOrden(f, ["C"], h(10, 11), false).map(function (x) { return x.codigo; }), [pref.codigo, normal.codigo]);
    cierto(Q.validarPrioridad(f, pref.codigo, true, h(10, 11)).ok);
    igual(pref.verificacion.estado, "verificado");
    cierto(Q.validarPrioridad(f, pref.codigo, false, h(10, 12)).ok);
    igual(pref.preferencial, null);
    igual(pref.verificacion.estado, "rechazada");
    igual(Q.enOrden(f, ["C"], h(10, 12), false).map(function (x) { return x.codigo; }), [normal.codigo, pref.codigo]);
  });

  if (TY.seguridad) {
    prueba("Seguridad: SHA-256 NIST, hash con sal, enmascarado PII y gestión de usuarios", function () {
      var S = TY.seguridad;
      igual(S.sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
      var salt = S.generarSalt(), h1 = S.hashClave("claveSegura1", salt);
      cierto(S.verificarClave("claveSegura1", salt, h1));
      cierto(!S.verificarClave("otraClave", salt, h1));
      igual(S.enmascararDocumento("1116248910"), "••••8910");
      igual(S.enmascararTelefono("3105554521"), "310 ••• 4521");
      var authOk = S.autenticar("admin", "turnoya");
      cierto(authOk.ok && authOk.sesion.rol === "admin");
      cierto(S.tienePermiso("usuarios"));
      var creado = S.crearUsuario({ nombre: "Prueba Ops", usuario: "ops_test_" + Date.now(), clave: "password9", rol: "operador", entidad: "univalle" });
      cierto(creado.ok);
      cierto(S.eliminarUsuario(creado.usuario.id).ok);
      S.cerrarSesion();
    });

    prueba("Seguridad: bloqueo tras 5 intentos fallidos de inicio de sesión", function () {
      var S = TY.seguridad;
      for (var i = 0; i < 4; i++) {
        var fail = S.autenticar("admin", "incorrecta-" + i);
        cierto(!fail.ok && !fail.bloqueadoSeg);
      }
      var quinto = S.autenticar("admin", "incorrecta-4");
      cierto(!quinto.ok && quinto.bloqueadoSeg > 0, "debe bloquearse en el quinto intento");
      try { localStorage.removeItem("ty-lockout-v1"); } catch (e) { /* noop */ }
    });
  }

  if (TY.i18n) {
    prueba("Internacionalización: traducción ES/EN e interpolación de variables", function () {
      var I = TY.i18n, previo = I.lang();
      I.setLang("en");
      igual(I.t("state_called", { mod: 2 }), "Proceed to Desk 2");
      I.setLang("es");
      igual(I.t("state_called", { mod: 2 }), "Pasa al Módulo 2");
      I.setLang(previo);
    });
  }

  if (TY.apis) {
    prueba("APIs externas e integridad de agenda optimizada O(S + T)", function () {
      var es = TY.apis.interpretarClima(61, 21.4, 1.2, "es");
      cierto(es.lluvia && es.texto.indexOf("21°C") >= 0);
      var en = TY.apis.interpretarClima(0, 26.2, 0, "en");
      cierto(!en.lluvia && en.texto.indexOf("Clear") >= 0);

      var f = fila(), ahora = h(9, 30);
      A.reservar(f, "C", h(10, 0), null, h(9, 0));
      A.cerrarFranja(f, h(10, 30), true);
      var lista = A.listar(f, "C", ahora);
      cierto(lista.every(function (item) {
        var ref = A.ofrecible(f, "C", item.inicio, ahora);
        return item.ok === ref.ok && item.motivo === ref.motivo;
      }), "listar() debe coincidir exactamente con ofrecible()");
    });

    prueba("Sedes multiciudad (Cali, Buga, Zarzal) y clima por ciudad", function () {
      igual(TY.ENTIDADES.length, 24, "deben existir 24 sedes (6 entidades × 4 ciudades)");
      igual(TY.GRUPOS.length, 6, "deben existir 6 grupos de entidades");
      ["univalle", "banco-andino", "hospital-central", "eps-vida-sana", "alcaldia", "laboratorio-vital"].forEach(function (grp) {
        var gObj = TY.grupo(grp);
        cierto(gObj && gObj.sedes.length === 4, grp + " debe agrupar 4 sedes");
        var ciudadesGrp = TY.sedesDe(grp).map(function (e) { return e.ciudadId; });
        ["tulua", "cali", "buga", "zarzal"].forEach(function (c) {
          cierto(ciudadesGrp.indexOf(c) >= 0, "falta sede de " + grp + " en " + c);
        });
      });
      var cali = TY.entidad("univalle-cali"), tulua = TY.entidad("univalle");
      cierto(cali && tulua && cali.lat !== tulua.lat && cali.lng !== tulua.lng, "coordenadas distintas por ciudad");
      var clCali = TY.apis.interpretarClima(61, 27, 1.5, "es", "Cali");
      var clBuga = TY.apis.interpretarClima(61, 25, 1.0, "en", "Buga");
      cierto(clCali.recomendacion.indexOf("Cali") >= 0, "recomendación debe nombrar Cali");
      cierto(clBuga.recomendacion.indexOf("Buga") >= 0, "recommendation must name Buga");
    });
  }

  if (TY.comandos) {
    var estadoDe = function () {
      var est = { entidades: {}, serie: {} };
      ["univalle", "univalle-cali"].forEach(function (id) {
        est.entidades[id] = Q.crearFila(TY.entidad(id), { abre: h(7), cierra: h(17) });
      });
      return est;
    };
    var ctx = function (extra) {
      var c = { now: h(10), servidor: false, validarCodigoSala: function (x) { return x === "1234"; } };
      for (var k in extra) c[k] = extra[k];
      return c;
    };

    prueba("Comandos: los códigos no se repiten entre sedes", function () {
      var est = estadoDe();
      var a = TY.comandos.ejecutar(est, "pedirVirtual", { entidad: "univalle", servicio: "A" }, ctx());
      var b = TY.comandos.ejecutar(est, "pedirVirtual", { entidad: "univalle-cali", servicio: "A" }, ctx());
      cierto(a.ok && b.ok && a.turno.codigo !== b.turno.codigo, "códigos repetidos");
    });

    prueba("Comandos: fuera del horario no se emiten turnos", function () {
      var r = TY.comandos.ejecutar(estadoDe(), "pedirVirtual", { entidad: "univalle", servicio: "A" }, ctx({ now: h(23, 30) }));
      igual(r.ok, false);
    });

    prueba("Comandos: roles y entidad asignada", function () {
      var est = estadoDe(), operador = { rol: "operador", entidad: "univalle" };
      igual(TY.comandos.ejecutar(est, "cerrarFranja", { entidad: "univalle", inicio: h(11), cerrar: true }, ctx({ sesion: operador })).ok, false, "operador no cierra franjas");
      igual(TY.comandos.ejecutar(est, "llamar", { entidad: "univalle-cali", modulo: 1 }, ctx({ sesion: operador })).ok, false, "otra entidad");
      igual(TY.comandos.ejecutar(est, "llamar", { entidad: "univalle", modulo: 1 }, ctx({ sesion: operador })).ok, true);
      igual(TY.comandos.ejecutar(est, "llamar", { entidad: "univalle", modulo: 1 }, ctx()).ok, false, "sin sesión");
    });

    prueba("Comandos: la referencia de prioridad exige 4 números y no se confía en el navegador", function () {
      var r = TY.comandos.ejecutar(estadoDe(), "pedirVirtual", { entidad: "univalle", servicio: "A", preferencial: "adulto-mayor",
        verificacion: { estado: "verificado", metodo: "digital", ref: "XXXXX" } }, ctx());
      igual(r.turno.verificacion.estado, "pendiente-recepcion");
    });
  }

  TY.resultadosPruebas = resultados;
})();
