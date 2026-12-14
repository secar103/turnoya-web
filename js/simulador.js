/* TurnoYa · simulador (modo de pruebas)
   Siembra cada entidad con historial previo del día, gente en fila y citas, y mueve la sala: llegan
   personas, los virtuales hacen check-in, las citas llegan puntuales, tarde o nunca y, si se activa
   «atender automáticamente», los módulos llaman y cierran turnos solos. */
TY.simulador = (function () {
  var C = TY.config, MIN = C.MIN, Q = TY.queue, A = TY.agenda;
  var TIPOS = Object.keys(TY.PREFERENCIAL);
  var NOMBRES = ["María F.", "Carlos R.", "Camila V.", "Julián M.", "Sofía P.", "Andrés L.", "Valentina G.", "Mateo C."];
  var COMENTARIOS = ["Atención rápida y ordenada.", "Muy claro el aviso en pantalla.", "Me ahorró la fila presencial.", "Buen trato en el módulo."];

  function azar(n) { return Math.floor(Math.random() * n); }
  function servicioAlAzar(ent) { return ent.servicios[azar(ent.servicios.length)].letra; }
  function prefAlAzar() { return Math.random() < 0.18 ? TIPOS[azar(TIPOS.length)] : null; }
  function ciudadanoAzar() {
    if (Math.random() > 0.6) return null;
    var nom = NOMBRES[azar(NOMBRES.length)];
    var ult = String(1000 + azar(9000));
    return { nombre: nom, docMask: "••••" + ult };
  }

  // Decide qué hará una cita simulada: 80 % puntual, 12 % tarde, 8 % no llega
  function destinoCita(t) {
    var r = Math.random(), ini = t.cita.inicio;
    if (r < 0.8) t.simCheck = ini - azar(16) * MIN;
    else if (r < 0.92) t.simCheck = ini + (12 + azar(14)) * MIN;
    else t.simCheck = null;
    t.sim = true;
  }

  function sembrar(est, now) {
    est.serie = est.serie || {};
    Q.conSerie(est.serie, function () { sembrarFilas(est, now); });
  }
  function paso(est, now) {
    est.serie = est.serie || {};
    Q.conSerie(est.serie, function () { mover(est, now); });
  }

  function sembrarFilas(est, now) {
    TY.ENTIDADES.forEach(function (ent, k) {
      var fila = est.entidades[ent.id];

      // Turnos ya atendidos hoy (historial realista para analítica, SLA y satisfacción)
      ent.servicios.forEach(function (s, n) {
        var atendidosSrv = 2 + ((k + n) % 2);
        for (var j = 0; j < atendidosSrv; j++) {
          var fin = now - (20 + azar(90)) * MIN;
          var dur = (3 + azar(5)) * MIN;
          var espera = (4 + azar(14)) * MIN;
          var pedido = fin - dur - espera;
          var tHist = Math.random() < 0.55
            ? Q.pedirVirtual(fila, s.letra, prefAlAzar(), pedido - 5 * MIN, ciudadanoAzar())
            : Q.pedirPresencial(fila, s.letra, prefAlAzar(), pedido, ciudadanoAzar());
          if (tHist.estado === "en-camino") Q.checkIn(fila, tHist.codigo, pedido);
          tHist.estado = "atendido";
          tHist.modulo = n + 1;
          tHist.llamadas = 1;
          tHist.horaLlamado = fin - dur;
          tHist.horaFin = fin;
          tHist.esperaMs = espera;
          if (Math.random() < 0.7) {
            var com = Math.random() < 0.45 ? COMENTARIOS[azar(COMENTARIOS.length)] : "";
            tHist.calificacion = { estrellas: Math.random() < 0.72 ? 5 : 4, comentario: com, ts: fin + 2 * MIN };
          }
        }
      });

      // Un ausente reciente en algunas entidades
      if (k % 2 === 0) {
        var aus = Q.pedirPresencial(fila, ent.servicios[0].letra, null, now - 22 * MIN, ciudadanoAzar());
        aus.estado = "ausente"; aus.modulo = 1; aus.llamadas = 3; aus.horaLlamado = now - 16 * MIN;
        aus.horaFin = now - 10 * MIN; aus.ausenteEn = now - 10 * MIN; aus.esperaMs = 6 * MIN;
      }

      // Cada módulo atendiendo a alguien en este momento
      ent.servicios.forEach(function (s, n) {
        var t = Q.pedirPresencial(fila, s.letra, null, now - (8 + azar(8)) * MIN, ciudadanoAzar());
        var mod = fila.modulos[n];
        t.estado = "llamado"; t.llamadas = 1; t.modulo = mod.numero; t.horaLlamado = now - azar(3) * MIN;
        t.esperaMs = t.horaLlamado - t.elegibleDesde;
        mod.turno = t.codigo;
        if (n === 0) fila.ultimoLlamado = { codigo: t.codigo, servicio: t.servicio, modulo: mod.numero, llamadas: 1, ts: now, seq: 1 };
      });

      // Gente en la sala (presenciales y virtuales ya registrados) y algunos en camino
      var cuantos = 3 + (k % 3);
      for (var i = 0; i < cuantos; i++) {
        var antes = now - (2 + azar(20)) * MIN, letra = servicioAlAzar(ent);
        if (Math.random() < 0.6) Q.pedirPresencial(fila, letra, prefAlAzar(), antes, ciudadanoAzar());
        else { var v = Q.pedirVirtual(fila, letra, prefAlAzar(), antes - 5 * MIN, ciudadanoAzar()); Q.checkIn(fila, v.codigo, antes); }
      }
      var enCamino = Q.pedirVirtual(fila, servicioAlAzar(ent), null, now - azar(5) * MIN, ciudadanoAzar());
      enCamino.sim = true; enCamino.simCheck = now + (1 + azar(3)) * MIN;

      // Citas ya tomadas en franjas futuras
      ent.servicios.forEach(function (s) {
        A.listar(fila, s.letra, now).forEach(function (f) {
          if (f.ok && f.inicio >= now + 20 * MIN && f.inicio <= now + 3 * 60 * MIN && Math.random() < 0.3) {
            var r = A.reservar(fila, s.letra, f.inicio, prefAlAzar(), now - azar(60) * MIN, ciudadanoAzar());
            if (r.ok) destinoCita(r.turno);
          }
        });
      });
    });
  }

  function mover(est, now) {
    TY.ENTIDADES.forEach(function (ent) {
      var fila = est.entidades[ent.id];
      Q.lista(fila).forEach(function (t) {
        if (!t.sim || t.simCheck == null || now < t.simCheck) return;
        if (t.estado !== "agendado" && t.estado !== "en-camino") { delete t.simCheck; return; }
        var r = Q.checkIn(fila, t.codigo, now);
        if (r.ok || !r.abre) delete t.simCheck;
      });
      var m = Q.metricas(fila), esperando = m.enSala + m.enCamino;
      if (esperando < 3 || (esperando < 8 && Math.random() < 0.4)) {
        var letra = servicioAlAzar(ent);
        if (Math.random() < 0.6) Q.pedirPresencial(fila, letra, prefAlAzar(), now, ciudadanoAzar());
        else { var v = Q.pedirVirtual(fila, letra, prefAlAzar(), now, ciudadanoAzar()); v.sim = true; v.simCheck = now + (1 + azar(3)) * MIN; }
      }
      if (est.automatico && Math.random() < 0.85) {
        var mod = fila.modulos[azar(fila.modulos.length)];
        if (mod.turno) Q.cerrar(fila, mod.numero, Math.random() < 0.9 ? "atendido" : "ausente", now);
        if (mod.estado === "disponible") Q.siguiente(fila, mod.numero, now);
      }
    });
  }

  return { sembrar: sembrar, paso: paso };
})();
