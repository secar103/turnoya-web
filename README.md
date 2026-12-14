# TurnoYa — Gestión de turnos ciudadanos sin hacer fila

Proyecto integrador para **Universidad del Valle · Sede Tuluá** (Programa: Ingeniería de Sistemas · Curso: Proyecto Integrador I & Desarrollo I).

TurnoYa permite a los ciudadanos de Tuluá solicitar turnos virtuales inmediatos o reservar citas por franja horaria en 6 entidades (24 sedes en Tuluá, Cali, Buga y Zarzal), consultar tiempos de espera reales, ubicar sedes en un mapa interactivo y confirmar llegada mediante código de sala, mientras los funcionarios operan módulos de atención, pantallas de sala y métricas de servicio.

---

## Ejecutar

```bash
npm run demo     # servidor con cuentas de demostración en http://localhost:8080
npm start        # servidor real: crea «admin» y muestra la contraseña una sola vez
npm test         # 30 pruebas del motor y 18 del servidor
```

Requiere Node 22.13 o superior. No hay dependencias que instalar.

**Sin servidor** (doble clic en `index.html`, `python3 -m http.server` o [GitHub Pages](https://secar103.github.io/turnoya-web/)) funciona como demostración de un solo navegador: sin datos compartidos, seguridad real ni push.

> Lo publicado en GitHub Pages no incluye estos cambios hasta que se suban al repositorio.

### Cuentas de demostración (`--demo` o sin servidor)

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin` | `turnoya` | Administrador |
| `supervisor` | `super123` | Supervisor |
| `operador1` | `modulo123` | Operador de Universidad del Valle |

### Recorrido para una demostración con servidor

1. En el computador de recepción, inicia sesión en `admin.html` y abre `pantalla.html` (muestra el código de sala).
2. En el celular, pide un turno en `turnos.html` y activa las notificaciones.
3. Escribe el código de sala en el celular.
4. Llama el turno desde el panel.

## Estructura

```text
index · turnos · admin · pantalla (.html)
css/        base, accesibilidad, app
js/         config, queue, agenda, comandos (reglas) · store (datos) · controladores
servidor/   servidor.js y push.js
tests/      pruebas.js, servidor.test.js, queue.test.html
```

## Cumplimiento del PDF

| # | Requisito | Estado |
|---|---|---|
| 1 | Problema y usuarios | Cumplido |
| 2 | Investigación de usuarios | **Pendiente** (instrumentos listos) |
| 3 | Competencia | Cumplido, con fuentes públicas |
| 4 | Personas y escenarios | Parcial: faltan datos que las respalden |
| 5 | Sitemap y wireframes | Cumplido |
| 6 | Prototipo en Figma | Cumplido |
| 7 | Usabilidad con 5 usuarios | **Pendiente** |
| 8 | Accesibilidad | Cumplido (sin validar con usuarios ni lector real) |
| 9 | Desarrollo web responsive | Cumplido |
| 10 | Pruebas funcionales y de rendimiento | Cumplido (rendimiento solo en local) |
| 11 | Guía de estilo | Cumplido |
| 12 | Marketing | Cumplido |
| 13 | Sostenibilidad | Cumplido |
| 14 | Seguridad básica | Cumplido con servidor |
| 15 | Rendimiento | Cumplido |
| 16 | Monetización | Cumplido |
| 17 | Multiplataforma | Parcial: faltan Edge, Safari y celulares |
| 18 | Idiomas | Cumplido |
| 19 | SEO | Cumplido |
| 20 | Metodología ágil | Parcial: completar reuniones y responsables |
| 21 | API externa | Cumplido |
| 22 | Notificaciones push | Parcial: funciona con servidor en web; móvil sin probar |
| 23 | Métricas de éxito | Cumplido |
