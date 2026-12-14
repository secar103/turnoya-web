# 4. Plan de marketing, sostenibilidad, monetización, metodología ágil y métricas de éxito

> Documento de soporte para los requisitos **12, 13, 16, 20 y 23** del taller *Proyecto Integrador I / Desarrollo I*.

---

## 1. Plan básico de marketing y lanzamiento (Req. 12)

### Propuesta de valor
- **Para el ciudadano:** *«Haz la fila sin estar en ella»* — visibilidad real de espera en Tuluá, cero instalaciones obligatorias y total gratuidad.
- **Para las entidades locales:** Reducción de congestión física en salas de espera, menor tasa de inasistencia mediante confirmación de llegada y analítica diaria exportable.

### Canales y estrategia de lanzamiento en Tuluá
1. **Despliegue en punto físico (efecto ancla):** Ubicación de carteles con código QR en las salas de espera y recepciones de las entidades piloto (Registro Académico Univalle Tuluá, oficinas del Centro), invitando a los usuarios a escanear para su próximo trámite o usar el modo Kiosco.
2. **Canales institucionales universitarios y comunitarios:** Difusión en portales estudiantiles de la Universidad del Valle Sede Tuluá, redes locales (Instagram, WhatsApp institucional, emisoras comunitarias) con demos en video corto de 30 segundos mostrando el ahorro de tiempo.
3. **Alianza con entidades piloto:** Convenio académico de prueba controlada con 1 o 2 dependencias locales (ej. atención al estudiante y laboratorio clínico) durante 4 semanas para recoger testimonios reales y casos de éxito medidos.

---

## 2. Estrategia de sostenibilidad y mantenimiento a largo plazo (Req. 13)

1. **Bucle continuo de retroalimentación ciudadana:** Cada turno finalizado en `turnos.html` habilita la calificación de 1 a 5 estrellas y comentario opcional (`TY.queue.calificar`), los cuales alimentan en tiempo real el KPI CSAT y la tabla **Retroalimentación reciente de ciudadanos** en `admin.html` para detectar cuellos de botella por servicio.
2. **Mantenimiento técnico modular:** La arquitectura separada por capas (`config` -> `queue`/`agenda` -> `store` -> `ui`/controladores) permite reemplazar únicamente `js/store.js` para conectar una base de datos/API REST institucional (PostgreSQL/Node) sin reescribir la lógica de prioridades ni las vistas.
3. **Estandarización y pruebas automatizadas:** La suite de 23 pruebas unitarias (`tests/pruebas.js`) asegura que cambios en reglas de negocio o tarifas de tiempo no rompan las garantías de orden ni seguridad.
4. **Actualizaciones de accesibilidad y diseño:** Revisión semestral con usuarios reales (incluyendo adultos mayores y usuarios de lector de pantalla) y actualización de tokens centralizados en `css/base.css`.

---

## 3. Modelo de monetización (Req. 16)

El uso para el **ciudadano siempre es 100 % gratuito** y libre de publicidad invasiva. La sostenibilidad financiera se apoya en un modelo **B2B / SaaS institucional** escalonado para entidades en Tuluá y el Valle del Cauca:

| Plan | Público objetivo | Capacidad incluida | Modelo |
|---|---|---|---|
| **Plan Cívico / Educativo** | Universidades públicas, colegios, juntas locales | Hasta 4 módulos y pantalla de sala | Convenio académico / gratuito base |
| **Plan Pyme / Clínica** | Laboratorios, consultorios, cooperativas | Hasta 10 módulos, citas, mapa, reportes CSV | Suscripción mensual accesible en COP |
| **Plan Institucional / Red** | Bancos, EPS, Alcaldías multi-sede | Módulos ilimitados, API de integración, soporte SLA | Licencia anual por sede + soporte |

---

## 4. Metodología ágil utilizada — Scrum + Tablero Kanban (Req. 20)

El desarrollo del proyecto se organizó aplicando un marco ágil híbrido **Scrum (Sprints semanales)** acompañado de un **tablero Kanban** (por hacer, en progreso, en pruebas, terminado) gestionable en Trello o Jira:

### Roles del equipo
- **Product Owner:** Define prioridades de valor ciudadano y criterios de aceptación frente al PDF.
- **Scrum Master:** Coordina ceremonias, despeja bloqueos técnicos y verifica cumplimiento de definición de terminado (*DoD*).
- **Equipo de Desarrollo / UX:** Implementa lógica de colas, interfaces accesibles, pruebas unitarias y documentación.

### Planificación por Sprints (4 iteraciones)

| Sprint | Objetivo del incremento | Historias de usuario clave | Entregable verificado |
|---|---|---|---|
| **Sprint 1** | Motor de colas, citas y vistas base | Solicitud presencial/virtual, regla anti-inanición, citas por franja, modo kiosco | `queue.js`, `agenda.js`, `turnos.html`, primeras 17 pruebas |
| **Sprint 2** | Operación, sala y accesibilidad WCAG | Panel de funcionarios, pantalla de sala con voz, panel flotante de accesibilidad | `admin.html`, `pantalla.html`, `accesibilidad.js` |
| **Sprint 3** | Seguridad, API externa, Push, i18n y SEO | Login SHA-256, gestión de usuarios, mapa OpenStreetMap, notificaciones PWA, `ES/EN`, SEO | `seguridad.js`, `mapa.js`, `notificaciones.js`, `i18n.js`, `sw.js` |
| **Sprint 4** | Analítica, diseño visual y pruebas finales | KPIs de éxito + gráfica SVG + CSV, rediseño frío + logo SVG + eslogan en `<h1>`, 23 pruebas y docs | `css/app.css`, `img/logo-marca.svg`, `tests/queue.test.html`, `docs/` |

### Ceremonias aplicadas
1. **Sprint Planning:** Selección de historias del Backlog según prioridad de rúbrica y estimación en puntos.
2. **Daily Check-in (15 min):** Revisión de avance en el tablero Kanban y bloqueos de integración.
3. **Sprint Review:** Demostración funcional en vivo sobre `localhost` validando cero errores en consola.
4. **Sprint Retrospective:** Registro de hallazgos visuales y de usabilidad para convertirlos en mejoras concretas en el siguiente ciclo.

---

## 5. Métricas de éxito del proyecto (Req. 23)

En la pestaña **Métricas** de `admin.html` se calculan y visualizan en tiempo real **cuatro métricas clave** (superando el mínimo de tres exigido por el PDF), exportables a CSV:

1. **Tasa de atención efectiva (%)**
   - *Fórmula:* `Atendidos / (Atendidos + Ausentes + No llegaron + Cancelados) × 100`.
   - *Justificación:* Mide si el mecanismo de reserva y confirmación por código de sala realmente reduce las citas perdidas frente a una fila tradicional.
2. **Cumplimiento de SLA de espera (`<= 15 min`, %)**
   - *Fórmula:* Porcentaje de turnos cuyo `esperaMs` (entre elegibilidad en sala y llamado) es menor o igual a `15 minutos` (`TY.config.SLA_ESPERA_MIN`).
   - *Justificación:* Evalúa la promesa central de TurnoYa: reducir la espera presencial y balancear adecuadamente los módulos activos.
3. **Satisfacción ciudadana (CSAT, escala 1–5 ★)**
   - *Fórmula:* Promedio aritmético de las calificaciones enviadas al finalizar la atención + número de respuestas y comentarios cualitativos.
   - *Justificación:* Mide la percepción directa de calidad, claridad del llamado y facilidad de uso desde el punto de vista del ciudadano.
4. **Tasa de adopción virtual (%)**
   - *Fórmula:* `Turnos virtuales (inmediatos + citas) / Total de turnos del día × 100`.
   - *Justificación:* Indica qué proporción de ciudadanos adopta el canal digital frente al turno presencial tradicional en sala o kiosco.
