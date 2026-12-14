# 1. Definición del problema, investigación de usuarios, competencia y personas

> Documento de soporte para los requisitos **1, 2, 3 y 4** del taller *Proyecto Integrador I / Desarrollo I* (Universidad del Valle · Sede Tuluá).

---

## 1. Definición del problema y usuarios objetivo

### Problema identificado
En Tuluá, los ciudadanos pierden entre 45 minutos y más de 2 horas haciendo filas presenciales de pie en entidades de alta demanda (registro académico universitario, bancos, EPS, hospitales, laboratorios clínicos y atención municipal). Quienes madrugan deben esperar sin saber cuántas personas reales hay delante ni cuánto falta para su atención; además, las personas con prioridad legal (adultos mayores, embarazadas, personas con discapacidad o con niños en brazos) frecuentemente enfrentan confusión sobre su orden de llamado, y las entidades carecen de visibilidad en tiempo real para balancear sus módulos.

### Solución propuesta (TurnoYa)
Una aplicación web progresiva y accesible que permite:
1. Consultar la espera estimada y ubicación de cada entidad en Tuluá antes de salir de casa.
2. Solicitar un turno virtual inmediato o reservar una franja horaria del día.
3. Confirmar la llegada al entrar a la entidad mediante un código rotativo de sala (4 dígitos), evitando turnos fantasma sin congestionar la fila presencial.
4. Brindar a los funcionarios una consola operativa con llamado por prioridad justa, transferencia entre servicios, pantalla de sala con voz y tablero de métricas.

### Grupo de usuarios objetivo
- **Ciudadanos en Tuluá (18–75+ años):** estudiantes universitarios, trabajadores con tiempo limitado, pacientes de EPS/hospital y ciudadanos con trámites municipales.
- **Población con prioridad y baja visión/accesibilidad:** adultos mayores, personas con discapacidad o movilidad reducida.
- **Personal de ventanilla y coordinadores de sede:** funcionarios que atienden módulos, recepcionistas de kiosco y supervisores de calidad de servicio.

---

## 2. Investigación de usuarios (Instrumentos listos para trabajo de campo)

> [!IMPORTANT]
> Para mantener la integridad académica del proyecto, esta sección contiene la **encuesta estructurada, el guion de entrevista y la matriz de registro** listos para aplicar con personas reales en Tuluá, sin inventar ni simular respuestas humanas.

### 2.1 Encuesta cuantitativa (Google Forms / presencial)
1. Edad y ocupación principal (`Estudiante`, `Trabajador`, `Independiente`, `Adulto mayor / Pensionado`, `Otro`).
2. ¿Con qué frecuencia realizas trámites presenciales en bancos, EPS, alcaldía o universidad en Tuluá? (`Semanal`, `Mensual`, `Trimestral`, `Esporádica`).
3. En tu último trámite, ¿cuánto tiempo esperaste aproximadamente antes de ser atendido? (`< 15 min`, `15–30 min`, `30–60 min`, `> 1 hora`).
4. ¿Cuál es tu mayor molestia al hacer fila presencial? (selección múltiple: `No saber cuánto falta`, `Perder el turno si salgo un momento`, `Falta de claridad en turnos preferenciales`, `Madrugar para alcanzar cupo`).
5. ¿Desde qué dispositivo accedes principalmente a internet? (`Celular Android`, `iPhone`, `Computador`, `No uso internet habitualmente`).
6. Si pudieras pedir el turno desde el celular y llegar 10 minutos antes de tu llamado, ¿qué tan útil te parecería? (escala `1` a `5`).
7. ¿Qué medio prefieres para recibir el aviso cuando falte poco para tu turno? (`Notificación en pantalla/navegador`, `Sonido/voz en sala`, `Código QR impreso en kiosco`).

### 2.2 Guion de entrevista semiestructurada (5–10 minutos)
- *Contexto:* Cuéntame sobre la última vez que tuviste que esperar mucho tiempo en una entidad en Tuluá.
- *Dolor:* ¿Qué hiciste mientras esperabas? ¿Tuviste miedo de perder el turno?
- *Accesibilidad:* Si tú o un familiar tienen dificultad para leer letras pequeñas o pantallas lejanas, ¿qué necesitarías en una app o pantalla de sala?
- *Confianza:* ¿Qué información mínima aceptarías compartir para pedir un turno por internet?

### 2.3 Matriz de registro para completar con hallazgos reales

| # | Participante (iniciales / perfil) | Medio (Encuesta / Entrevista) | Entidad frecuente | Hallazgo clave | Decisión de diseño aplicada en TurnoYa |
|---|---|---|---|---|---|
| 1 | *[Completar tras aplicación]* | | | | |
| 2 | *[Completar tras aplicación]* | | | | |
| 3 | *[Completar tras aplicación]* | | | | |
| 4 | *[Completar tras aplicación]* | | | | |
| 5 | *[Completar tras aplicación]* | | | | |

---

## 3. Análisis de competencia

Se analizaron cuatro referencias del mercado colombiano e internacional que abordan la gestión de turnos y filas:

| Criterio | Digiturno / Ciel (Colombia) | QLess | Waitwhile | Sistemas internos EPS / Bancos locales | **TurnoYa (Nuestra solución)** |
|---|---|---|---|---|---|
| **Enfoque principal** | Hardware kiosco + software corporativo on-premise | Fila virtual SMS/app para comercios | Agendamiento y lista de espera SaaS | Agendamiento web cerrado por entidad | **Web unificada multi-entidad local + kiosco + sala** |
| **Reserva inmediata y por hora** | Predomina turno presencial en sitio | Fila virtual, citas limitadas | Fuerte en citas y lista | Solo citas médicas con días de espera | **Ambas modalidades en un flujo y cola unificada** |
| **Confirmación física (anti-fantasma)** | El usuario ya está en sitio | Check-in por SMS | Check-in manual del staff | Validación por cédula en recepción | **Código de sala rotativo de 4 dígitos (30 min)** |
| **Accesibilidad integrada** | Limitada a voz básica en sala | Dependiente del lector del teléfono | Interfaz estándar sin controles propios | Sin controles de baja visión | **Panel WCAG flotante (escala 137.5%, alto contraste, Atkinson)** |
| **Mapa y distancia local** | No | Parcial según sede | No | Buscador de sedes estático | **Mapa OpenStreetMap + fallback vectorial offline + Haversine** |
| **Costo de despliegue** | Alto (licencias + servidores + tótem) | Suscripción empresarial en USD | Suscripción mensual por sede | Desarrollo propietario por institución | **Web estática sin servidor complejo; gratuita para ciudadanos** |
| **Idioma ES / EN** | Generalmente monolingüe | Inglés / Español | Multilenguaje | Español únicamente | **Cambio en vivo ES / EN incluyendo voz de sala** |

### Fortalezas y oportunidades aprovechadas
- **Debilidad de la competencia detectada:** Los sistemas tradicionales obligan a ir físicamente para sacar el papelito, mientras que las apps de citas puras dejan morir los cupos cuando alguien no llega.
- **Innovación implementada en TurnoYa:** El motor de prioridad ([js/queue.js](../js/queue.js)) unifica walk-ins, virtuales y citas con ventana de check-in y tope antinanición de 40 minutos; además, el código QR Versión 2-L y el código de sala garantizan que nadie acapare turnos virtuales sin presentarse.

---

## 4. Personas y escenarios de uso (4 perfiles)

### Persona 1: Camila Vargas — Estudiante de Ingeniería (21 años)
- **Contexto:** Cursa quinto semestre en la Universidad del Valle Sede Tuluá. Entre clases solo tiene ventanas de 25 minutos para pedir certificados académicos o resolver pagos en Tesorería.
- **Necesidades:** Saber desde el salón cuánta gente hay en la fila de *Certificados* y reservar una hora exacta sin perder clase.
- **Escenario en TurnoYa:** Abre `turnos.html` desde su celular, busca `Universidad del Valle`, elige `Certificados` y selecciona `Escoger una hora` (`10:30`). Descarga el evento `.ics` en su calendario y activa las notificaciones push. Al terminar su clase a las 10:15, entra al bloque de Registro Académico, mira el código de 4 dígitos en la pantalla de sala e ingresa `Confirmar llegada` para pasar puntual.
- **Valor encontrado:** Cero tiempo perdido de pie y visibilidad real de cuántos minutos faltan.

### Persona 2: Don Hernando Rojas — Comerciante pensionado (68 años)
- **Contexto:** Tiene presbicia moderada y acude al Banco Andino y a EPS Vida Sana en el centro de Tuluá. Le cuesta leer letras pequeñas o pantallas con poco contraste.
- **Necesidades:** Letra grande, alto contraste, botones claros sin tecnicismos y respeto transparente de su turno preferencial de *Adulto mayor*.
- **Escenario en TurnoYa:** Al llegar a la recepción usa el modo `Kiosco` (`turnos.html?modo=kiosco`) o abre el botón flotante de **Accesibilidad**, activa `A+` (125%) y `Letra para baja visión` (Atkinson Hyperlegible). Selecciona su trámite, marca *Atención preferencial · Adulto mayor* y recibe un código grande con etiquetas claras. En la sala escucha el anuncio de voz por parlante y ve su turno en grande en `pantalla.html`.
- **Valor encontrado:** Autonomía total sin depender de terceros para leer la pantalla.

### Persona 3: Andrés Felipe Muñoz — Trabajador independiente (34 años)
- **Contexto:** Trabaja haciendo diligencias en moto por toda Tuluá y necesita ir a la Alcaldía Municipal (*Ventanilla única*) y al Laboratorio Vital.
- **Necesidades:** Ubicar qué sede le queda más cerca en su ruta y pedir turno mientras se desplaza para no esperar al llegar.
- **Escenario en TurnoYa:** En `turnos.html` cambia a la vista `Mapa`, pulsa `Usar mi ubicación` para ver la distancia en kilómetros y minutos de cada entidad, abre `Cómo llegar` hacia OpenStreetMap y pide un turno *Lo antes posible*. Cuando llega a la Alcaldía a los 12 minutos, valida el código de sala y solo espera el último turno antes del suyo.
- **Valor encontrado:** Optimiza su ruta laboral evitando filas dobles.

### Persona 4: Ana María Gómez — Coordinadora de Atención al Ciudadano (42 años)
- **Contexto:** Supervisa los 4 módulos de atención y requiere evidencias de cumplimiento de tiempos de espera, control de franjas saturadas y trazabilidad de cambios de personal.
- **Necesidades:** Llamar turnos ordenadamente sin discusiones sobre prioridades, transferir trámites entre módulos, revisar métricas de satisfacción y exportar reportes para su jefatura.
- **Escenario en TurnoYa:** Inicia sesión en `admin.html` (`admin` / `turnoya`), monitorea la pestaña `Operación` para reactivar ausentes o transferir casos, cierra una franja horaria en `Agenda` cuando un funcionario entra a capacitación y al final de la jornada abre `Métricas` para revisar la tasa de atención, el cumplimiento SLA (`<= 15 min`), el promedio CSAT y descargar el reporte CSV. En `Usuarios y seguridad` crea cuentas de operador y audita accesos.
- **Valor encontrado:** Trazabilidad operativa, métricas objetivas y gestión segura de cuentas.
