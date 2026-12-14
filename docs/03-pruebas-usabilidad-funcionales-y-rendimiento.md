# 3. Pruebas de usabilidad, funcionales y de rendimiento

> Documento de soporte para los requisitos **7, 10 y 17** del taller *Proyecto Integrador I / Desarrollo I*.

---

## 1. Protocolo de pruebas de usabilidad con usuarios (≥ 5 usuarios — Req. 7)

> [!IMPORTANT]
> Las pruebas de usabilidad deben realizarse con **al menos cinco participantes reales** del público objetivo, documentando observaciones, tiempos, tasa de éxito y **evidencia fotográfica**. A continuación se entrega el protocolo exacto adaptado a TurnoYa y la plantilla lista para registrar los resultados de sus sesiones reales.

### 1.1 Tareas evaluadas durante la sesión (15 minutos por usuario)
1. **T1 — Ubicación y selección:** Encontrar la entidad *Universidad del Valle* en `turnos.html` (usando búsqueda o vista Mapa) y verificar cuántas personas esperan.
2. **T2 — Solicitud virtual y código QR:** Pedir un turno inmediato en *Matrículas* o *Certificados*, activar las notificaciones y ubicar el código de turno en el pase perforado.
3. **T3 — Reserva con hora y calendario:** Reservar una cita en una franja horaria futura y descargar el archivo `.ics` (o usar `Cambiar hora`).
4. **T4 — Check-in con código de sala:** Consultar el código rotativo en `pantalla.html` (o kiosco) e ingresarlo en el formulario *Confirmar llegada* del pase.
5. **T5 — Accesibilidad e idioma:** Abrir el panel flotante de Accesibilidad, aumentar el tamaño de letra a `125 %` o activar `Alto contraste`, y cambiar el idioma a `EN` y de vuelta a `ES`.

### 1.2 Registro de sesiones y cuestionario SUS (completar con usuarios reales)

| Usuario | Perfil / Edad | T1 | T2 | T3 | T4 | T5 | Puntaje SUS (0–100) | Dificultades observadas | Foto evidencia (archivo) |
|---|---|---|---|---|---|---|---|---|---|
| U1 | *[Nombre / edad]* | | | | | | | | `evidencias/u1.jpg` |
| U2 | *[Nombre / edad]* | | | | | | | | `evidencias/u2.jpg` |
| U3 | *[Nombre / edad]* | | | | | | | | `evidencias/u3.jpg` |
| U4 | *[Nombre / edad]* | | | | | | | | `evidencias/u4.jpg` |
| U5 | *[Nombre / edad]* | | | | | | | | `evidencias/u5.jpg` |

### 1.3 Ajustes de diseño realizados tras inspecciones iterativas
Durante las verificaciones iterativas de interfaz ya ejecutadas en el desarrollo se detectaron y corrigieron los siguientes puntos de usabilidad:
1. **Lectura en pantalla de sala (`pantalla.html`):** El botón activo del selector `ES / EN` tenía contraste insuficiente y el texto del pie rozaba el botón flotante de accesibilidad; se corrigió el contraste y se reservó margen derecho (`76px`).
2. **Separación de pines en mapa (`turnos.html`):** Los pines `BA` y `AM` en el centro de Tuluá se superponían en el zoom inicial; se ajustó el encuadre (`fitBounds`, `maxZoom: 15`) para que los 6 marcadores sean seleccionables individualmente.
3. **Estabilidad de ingreso en consola (`admin.html`):** El refresco de 1 segundo reiniciaba los campos de login si se pausaba la escritura; se corrigió manteniendo la entrada intacta hasta el envío.
4. **Visibilidad de marca y eslogan (`index.html`):** Se rediseñó el logotipo vectorial (`img/logo-marca.svg`) y se promovió el eslogan a titular principal (`<h1>`) sobre la paleta moderna fría (`#F6F8FC`).

---

## 2. Pruebas funcionales automatizadas (Req. 10)

La suite en [tests/pruebas.js](../tests/pruebas.js) ejecuta **25 pruebas unitarias deterministas** (visibles en [tests/queue.test.html](../tests/queue.test.html) o vía CLI con `node tests/ejecutar.js`):

| Bloque | # Pruebas | Cobertura verificada |
|---|---|---|
| Motor de cola y prioridades | 4 | Orden mixto (presencial/virtual/preferencial), anti-inanición a 40 min, ETA con citas futuras, métricas |
| Agenda y capacidad | 7 | Cuota de citas, ventanas de franja, llenado y liberación, cierre de módulo, factibilidad por backlog, reprogramación y cancelación |
| Operación de módulos | 6 | Check-in puntual/tarde/vencido, llamado de citas `-5 min`, reactivación única en `15 min`, transferencia entre servicios, pausa/cierre, rellamado máximo |
| Calificación, búsqueda y prioridad | 2 | `TY.queue.calificar`, `TY.queue.buscarTurno` y `TY.queue.validarPrioridad` (validar/revocar sin bono) |
| Seguridad y criptografía | 2 | Vector NIST SHA-256 (`abc`), hash con sal, verificación, enmascarado PII, RBAC, CRUD usuarios y bloqueo tras 5 intentos fallidos |
| Internacionalización (`i18n`) | 1 | Traducción `ES`/`EN` e interpolación dinámica de parámetros |
| APIs externas y agenda optimizada | 1 | `TY.apis.interpretarClima` (WMO ES/EN) y equivalencia de `TY.agenda.listar` en $O(S + T)$ |
| **Total** | **25** | **25 de 25 pruebas correctas (0 fallos)** |

### Casos de prueba funcionales End-to-End verificados en navegador
- **Flujo ciudadano completo:** Búsqueda de código en portada (`C011` -> navegación directa al pase), cambio a vista Mapa, emisión de turno virtual (`A011`), validación de llegada con código de sala leído desde `pantalla.html` y verificación en móvil (`390×844`) sin desbordamiento horizontal.
- **Flujo operativo de funcionarios:** Autenticación `admin / turnoya`, navegación en las 5 pestañas (`Operación`, `Agenda`, `Métricas`, `Usuarios y seguridad`, `Simulador`), creación de usuario `@lperez` con medidor de fuerza de contraseña, registro en auditoría y exportación CSV.
- **Modo kiosco (`turnos.html?modo=kiosco`):** Ocultación de barra de perfil/notificaciones personales y emisión directa de turno presencial con visualización de código de sala.

---

## 3. Pruebas de rendimiento y compatibilidad multiplataforma (Req. 10, 15 y 17)

Los tiempos medidos directamente en el navegador mediante `tests/queue.test.html` (`performance.now()` y `PerformanceNavigationTiming`) se registran a continuación:

| Métrica de rendimiento | Resultado medido (Chromium / localhost) | Criterio objetivo |
|---|---|---|
| 1.000 operaciones de cola (emisión + orden + ETA) | **22,70 ms** | < 100 ms |
| 100 consultas de agenda y franjas ($O(S+T)$) | **11,80 ms** | < 50 ms |
| 50 hashes SHA-256 iterados con sal (64 rondas c/u) | **26,80 ms** | < 150 ms |
| 50 generaciones de códigos QR Versión 2-L SVG | **7,20 ms** | < 150 ms |
| Carga total (`tests/queue.test.html` en localhost) | **179 ms** | < 500 ms |

### Matriz de compatibilidad multiplataforma
- **Navegadores objetivo:** Chromium / Chrome, Firefox, Edge y Safari móvil (CSS Grid/Flexbox estándar, SVG en línea, sin dependencias ES6 incompatibles ni bundler obligatorio).
- **Resoluciones validadas:** Escritorio `1440×900` y Móvil `390×844`.
- **Resiliencia sin conexión:** Fuentes `.woff2` locales, Service Worker `sw.js` y mapa SVG vectorial de Tuluá activo aun cuando no haya conexión a OpenStreetMap.
