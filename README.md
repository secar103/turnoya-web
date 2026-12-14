# TurnoYa — Gestión de turnos ciudadanos sin hacer fila

Proyecto integrador para **Universidad del Valle · Sede Tuluá** (Programa: Ingeniería de Sistemas · Curso: Proyecto Integrador I & Desarrollo I).

TurnoYa permite a los ciudadanos de Tuluá solicitar turnos virtuales inmediatos o reservar citas por franja horaria en seis entidades locales, consultar tiempos de espera reales, ubicar sedes en un mapa interactivo y confirmar llegada mediante código de sala, mientras los funcionarios operan módulos de atención, pantallas de sala y métricas de servicio.

---

## URL Pública y Ejecución rápida

- **Aplicación web en línea (GitHub Pages):** https://secar103.github.io/turnoya-web/
- **Repositorio GitHub:** https://github.com/secar103/turnoya-web

El proyecto utiliza JavaScript clásico (`window.TY`) sin compilación ni dependencias de instalación, por lo que funciona tanto desde un servidor local como abriendo los archivos HTML directamente:

```bash
# Opción recomendada (habilita Service Worker, PWA y notificaciones push en localhost)
python3 -m http.server 8765
```

- **Portada:** `index.html`
- **Portal del ciudadano:** `turnos.html`
- **Kiosco presencial:** `turnos.html?modo=kiosco`
- **Pantalla de sala:** `pantalla.html`
- **Panel de funcionarios:** `admin.html`
- **Pruebas unitarias y rendimiento:** `tests/queue.test.html`

### Cuentas de demostración (`admin.html`)
Las contraseñas se almacenan con hash SHA-256 iterado y sal única por usuario en [js/seguridad.js](js/seguridad.js):
- `admin` / `turnoya` — Administrador general (acceso completo, gestión de usuarios y reinicio)
- `supervisor` / `super123` — Supervisor de calidad (operación, agenda y métricas)
- `operador1` / `modulo123` — Operador de módulo (restringido a Universidad del Valle)

---

## Estructura del proyecto

```text
proyecto_integrador/
├── index.html                      # Portada, buscador de turno y directorio en vivo
├── turnos.html                     # Portal ciudadano (lista, mapa Tuluá, reserva, pase QR, perfil)
├── admin.html                      # Consola de funcionarios (operación, agenda, métricas, usuarios)
├── pantalla.html                   # Tablero de sala de espera con voz y sonido Web Audio
├── manifest.json / sw.js           # Manifiesto PWA y Service Worker offline/notificaciones
├── robots.txt / sitemap.xml        # Directivas de indexación SEO
├── css/
│   ├── base.css                    # Variables, tipografía local, botones, formularios, impresión
│   ├── accesibilidad.css           # Panel flotante y modos WCAG (contraste, texto, Atkinson)
│   └── app.css                     # Estilos de vistas, boleto perforado, tablero oscuro y consola
├── js/
│   ├── config.js                   # Parámetros del motor y catálogo de 6 entidades en Tuluá
│   ├── i18n.js                     # Internacionalización ES / EN y formato regional
│   ├── seguridad.js                # SHA-256 puro, bloqueo fuerza bruta, RBAC, PII y Ley 1581
│   ├── notificaciones.js           # Registro de Service Worker y notificaciones Web Push
│   ├── apis.js                     # APIs REST externas: Open-Meteo (clima Tuluá) y OSRM (rutas)
│   ├── mapa.js                     # Mapa OpenStreetMap (Leaflet) + respaldo SVG y Haversine
│   ├── queue.js / agenda.js        # Motor de prioridad justa, citas y métricas
│   ├── simulador.js / store.js     # Simulación de demanda y persistencia multi-pestaña
│   ├── ui.js / accesibilidad.js    # Iconos SVG, generador QR v2-L, exportación .ics y accesibilidad
│   ├── inicio.js / ciudadano.js    # Controladores de portada y portal ciudadano
│   └── admin.js / pantalla.js      # Controladores de consola operativa y tablero de sala
├── img/
│   ├── logo-marca.svg              # Logo vectorial rediseñado (cobalto bitono + ámbar)
│   ├── logo.webp / logo-icono*.webp
├── fonts/                          # Fuentes locales Inter, Poppins y Atkinson Hyperlegible (.woff2)
├── tests/
│   ├── queue.test.html             # Runner visual de pruebas unitarias + benchmark
│   ├── pruebas.js                  # 25 pruebas unitarias (cola, agenda, seguridad, i18n, APIs)
│   └── ejecutar.js                 # Runner CLI para Node.js
└── docs/
    ├── 01-investigacion-competencia-y-personas.md
    ├── 02-arquitectura-wireframes-y-guia-estilo.md
    ├── 03-pruebas-usabilidad-funcionales-y-rendimiento.md
    └── 04-marketing-sostenibilidad-y-agil.md
```

---

## Matriz de cumplimiento del PDF (23 requisitos y rúbrica)

| # | Requisito del PDF | Estado | Evidencia en el repositorio |
|---|-------------------|--------|---------------------------|
| 1 | Definición del problema y usuarios objetivo | Completo | [docs/01-investigacion-competencia-y-personas.md](docs/01-investigacion-competencia-y-personas.md) |
| 2 | Investigación de usuarios | Plantilla lista para campo * | Instrumentos y matriz de síntesis en [docs/01-investigacion-competencia-y-personas.md](docs/01-investigacion-competencia-y-personas.md) |
| 3 | Análisis de competencia | Completo | Comparativa Digiturno, QLess, Waitwhile y EPS locales en `docs/01-...md` |
| 4 | Al menos 4 personas y escenarios de uso | Completo | 4 perfiles detallados con flujos en `docs/01-...md` |
| 5 | Arquitectura de información (sitemap y wireframes) | Completo | Sitemap Mermaid y wireframes en [docs/02-arquitectura-wireframes-y-guia-estilo.md](docs/02-arquitectura-wireframes-y-guia-estilo.md) |
| 6 | Prototipado rápido (Figma / Adobe XD) | Completo | [Prototipo Interactivo en Figma](https://www.figma.com/design/EAlCxIoYpeDtIFak7X9J8t) (7 pantallas conectadas + Sistema de Diseño, enlazado en `docs/02-...md`) |
| 7 | Pruebas de usabilidad (≥ 5 usuarios + fotos) | Protocolo listo * | Guion de 5 tareas, SUS y tabla de hallazgos en [docs/03-pruebas-usabilidad-funcionales-y-rendimiento.md](docs/03-pruebas-usabilidad-funcionales-y-rendimiento.md) |
| 8 | Accesibilidad e inclusión | Completo | Panel WCAG en `js/accesibilidad.js`, `Atkinson Hyperlegible`, lectores de pantalla y teclado |
| 9 | Desarrollo técnico HTML, CSS y JS responsivo | Completo | 4 vistas funcionales + modo kiosco adaptadas de `390px` a `1440px+` |
| 10 | Pruebas funcionales y de rendimiento | Completo | `tests/pruebas.js` (25 pruebas) + benchmark en `tests/queue.test.html` y `docs/03-...md` |
| 11 | Guía de estilo de diseño | Completo | Tokens, paleta, tipografía y reglas en `docs/02-...md` y `css/base.css` |
| 12 | Plan de marketing básico | Completo | [docs/04-marketing-sostenibilidad-y-agil.md](docs/04-marketing-sostenibilidad-y-agil.md) |
| 13 | Estrategia de sostenibilidad | Completo | Mantenimiento, bucle de retroalimentación CSAT (`#adm-comentarios`) y mejoras en `docs/04-...md` |
| 14 | Seguridad básica | Completo | `js/seguridad.js`: SHA-256 con sal, Web Crypto AES-GCM 256, bloqueo 5 intentos, RBAC y Ley 1581 |
| 15 | Optimización de rendimiento y carga | Completo | Fuentes locales `.woff2` con `preload`, `defer`, SVG livianos, `sw.js` |
| 16 | Monetización (si aplica) | Completo | Modelo B2B institucional gratuito para el ciudadano en `docs/04-...md` |
| 17 | Compatibilidad multiplataforma | Completo | PWA Android/iOS + Web responsiva + guía APK en [docs/05-multiplataforma-y-despliegue-android.md](docs/05-multiplataforma-y-despliegue-android.md) |
| 18 | Localización e internacionalización | Completo | Selector en vivo `ES` / `EN` en `js/i18n.js` y voz localizada en `js/pantalla.js` |
| 19 | Optimización SEO | Completo | Metatags OG/Twitter, JSON-LD, `robots.txt` y `sitemap.xml` |
| 20 | Uso de metodologías ágiles | Completo | Proceso Scrum/Kanban con backlog, 4 sprints y tablero en `docs/04-...md` |
| 21 | Integración con al menos 1 API externa | Completo | OpenStreetMap/Leaflet + Open-Meteo (clima Tuluá) + OSRM (`js/mapa.js` y `js/apis.js`) |
| 22 | Soporte para notificaciones push | Completo | `js/notificaciones.js` + `sw.js` (cerca del turno, llamado y ausente) |
| 23 | Al menos 3 métricas de éxito del proyecto | Completo | 4 KPIs en vivo en `admin.html` + exportación CSV + justificación en `docs/04-...md` |

\* **Nota sobre entregables humanos externos:** La aplicación web, el prototipo interactivo en Figma y toda la documentación técnica están completos; para la entrega académica final, el equipo estudiantil debe adjuntar únicamente sus **evidencias reales de campo** (respuestas reales de encuestas/entrevistas del Req. 2 y fotografías de las 5 sesiones de usabilidad del Req. 7) en las secciones marcadas dentro de `docs/01-...md` y `docs/03-...md`.
