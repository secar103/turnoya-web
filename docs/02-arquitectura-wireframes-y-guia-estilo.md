# 2. Arquitectura de información, wireframes, guía de estilo y arquitectura técnica

> Documento de soporte para los requisitos **5, 6, 8, 9, 11, 14, 15, 17, 18, 19, 21 y 22** del taller *Proyecto Integrador I / Desarrollo I*.

---

## 1. Arquitectura de información (Sitemap)

```mermaid
flowchart TD
    A["index.html — Portada pública"] --> B["turnos.html — Portal del ciudadano"]
    A --> C["turnos.html?modo=kiosco — Kiosco presencial"]
    A --> D["pantalla.html — Pantalla de sala"]
    A --> E["admin.html — Consola de funcionarios"]
    A --> F["Modal Privacidad / Ley 1581"]

    B --> B1["Directorio: Búsqueda, Filtros y Mapa Tuluá"]
    B --> B2["Perfil ciudadano opcional (modal)"]
    B --> B3["Vista de entidad: Tablero + Solicitud de turno"]
    B3 --> B4["Pase perforado QR + Check-in + .ics + Calificación"]

    E --> E1["Login SHA-256 + Bloqueo"]
    E1 --> E2["Operación (Módulos, Cola, Ausentes, Recepción)"]
    E1 --> E3["Agenda (Citas y Franjas visuales)"]
    E1 --> E4["Métricas (KPIs, Gráfica SVG, Comentarios, CSV)"]
    E1 --> E5["Usuarios y Auditoría de seguridad"]
    E1 --> E6["Simulador de pruebas"]
```

---

## 2. Wireframes estructurales y prototipado rápido (Req. 5 y 6)

### 2.1 Portada (`index.html`)
- **Cabecera superior (`60px`):** Enlaces directos (`Inicio`, `Pedir turno`, `Pantalla de sala`, `Funcionarios`) + selector `ES / EN` (y menú hamburguesa en móvil).
- **Hero asimétrico (2 columnas en escritorio):**
  - *Columna izquierda:* Marca (`img/logo-marca.svg` `84×58` + `TurnoYa`), eslogan protagonista en `<h1>` (*«Haz la fila sin estar en ella»*) con acento lateral ámbar, subtítulo operativo, CTA primario (`Pedir turno ahora`), CTA secundario (`Ver entidades en Tuluá`) y buscador rápido por código de turno.
  - *Columna derecha:* Vista previa en vivo del pase perforado de turno con código tabular y QR escaneable.
- **Bloques inferiores:** Grilla de 6 entidades con módulos activos y espera estimada -> flujo en 3 pasos -> accesos a Kiosco, Pantalla y Funcionarios -> pie con acceso a Privacidad.

### 2.2 Portal ciudadano (`turnos.html`)
- **Barra de utilidades (oculta en `?modo=kiosco`):** Botón `Mi perfil`, botón `Activar notificaciones` (+ `Probar aviso`) y buscador rápido por código.
- **Vista 1 (Selección de entidad):** Buscador textual + conmutador `Lista / Mapa` + filtros por categoría (`Todas`, `Bancos`, `Salud`, `Educación`, `Gobierno`). La vista `Mapa` muestra el mapa interactivo de Tuluá (OpenStreetMap + respaldo SVG) y botón `Usar mi ubicación`.
- **Vista 2 (Entidad seleccionada):** Barra con regreso, dirección + enlace `Cómo llegar` y reloj -> tablero oscuro de llamados en vivo -> grilla 2 columnas: formulario en 3 pasos + datos opcionales a la izquierda, y pase perforado con barra de progreso de 4 etapas, QR SVG, check-in, copiar/imprimir/`.ics` y calificación de estrellas a la derecha.

### 2.3 Pantalla de sala (`pantalla.html`)
- Fondo oscuro arquitectónico (`#0E1020` / `#121426`) de alto contraste para televisores en sala de espera.
- Barra superior con entidad, reloj tabular, selector `ES / EN`, botón `Activar sonido` (campanada Web Audio + síntesis de voz `es-CO`/`en-US`) y `Pantalla completa`.
- Cuerpo principal 60/40: tarjeta gigante del último turno llamado (código en ámbar `#F5A623` + módulo) a la izquierda, listas de `Últimos llamados` y `Próximas citas` a la derecha, y código rotativo de sala en el pie.

### 2.4 Consola de funcionarios (`admin.html`)
- Shell de escritorio con barra lateral fija (`260px`) y área fluida de trabajo: selector de entidad, código rotativo de sala, navegación de 5 pestañas (`Operación`, `Agenda`, `Métricas`, `Usuarios y seguridad`, `Simulador`) e indicador de sesión/simulador.

> **Prototipo Interactivo en Figma (Req. 6 — Completo):** [TurnoYa — Prototipo Interactivo en Figma](https://www.figma.com/design/EAlCxIoYpeDtIFak7X9J8t) — Incluye página **Sistema de Diseño** (variables de color y radio en *TurnoYa Tokens* + 8 componentes reutilizables) y página **Prototipo Interactivo** con **7 pantallas editables** (`01 · Portada`, `02 · Portal Ciudadano (Lista)`, `02b · Portal Ciudadano (Mapa)`, `03 · Solicitud y Prioridad`, `04 · Pase Activo y Seguimiento`, `05 · Pantalla de Sala`, `06 · Panel de Funcionarios`) conectadas mediante 46 interacciones navegables desde el flujo **Present (`▶`)**.

---

## 3. Guía de estilo de diseño (Req. 11)

### 3.1 Identidad y logotipo
- **Logotipo:** [img/logo-marca.svg](../img/logo-marca.svg) (`64×44` viewBox). Representa un boleto cívico horizontal bitono en cobalto (`#2F3CC4` y `#232FA1`) con muescas laterales, visto bueno blanco de confirmación y línea vertical perforada de 4 segmentos en ámbar (`#F5A623`).
- **Reglas de uso:** Mantener proporción `64:44`, sin sombras neón ni degradados arcoíris; en cabeceras internas se usa a `46×32 px` (`38×26 px` en móvil) y en portada a `84×58 px`.

### 3.2 Paleta de colores (tokens en `css/base.css`)

| Rol | Token CSS | Valor Hex / RGBA | Uso |
|---|---|---|---|
| Fondo de página | `--superficie-pagina` | `#F6F8FC` | Lienzo general claro y fresco |
| Tarjeta / Boleto | `--superficie-tarjeta` | `#FFFFFF` | Contenedores, tarjetas y pase de turno |
| Superficie elevada | `--superficie-elevada` | `#EEF2F8` | Cabeceras de tabla, segmentos, cajas internas |
| Acento principal | `--acento` | `#2F3CC4` | Botón primario, foco activo, marca |
| Acento hover | `--acento-hover` | `#232FA1` | Estado hover del botón primario |
| Acento secundario | `--ambar` | `#F5A623` | Costura de boleto, llamado en pantalla, barra eslogan |
| Texto primario | `--texto-primario` | `#0F172A` | Títulos y cuerpo principal (contraste > 15:1 sobre blanco) |
| Texto secundario | `--texto-secundario` | `#475569` | Subtítulos, etiquetas de formulario (contraste > 7:1) |
| Tablero oscuro | `--noche-fondo` / `--noche-superficie` | `#0E1020` / `#121426` | Pantalla de sala y tablero de llamados |
| Semánticos | `--exito`, `--aviso`, `--peligro` | `#16794B`, `#9A5B00`, `#C2272D` | Estados operativos, SLA y alertas |

### 3.3 Tipografía y escala
- **Títulos y marca:** `Poppins` (`500`, `600`), alojada localmente en `fonts/`.
- **Cuerpo e interfaz:** `Inter` (`400`, `500`), alojada localmente en `fonts/`.
- **Números y códigos:** `ui-monospace` con `font-variant-numeric: tabular-nums` para códigos (`A011`), relojes, KPIs y códigos de sala.
- **Modo baja visión:** `Atkinson Hyperlegible` (`400`, `700`) activable desde el panel flotante de accesibilidad.

### 3.4 Espaciado, radios, iconos y movimiento
- **Retícula de 4 px:** `--esp-1` (`4px`) hasta `--esp-16` (`64px`).
- **Radios anidados:** `6px` etiquetas, `8px` botones/campos, `14px` tarjetas, `18px` modales y tableros.
- **Iconos:** SVG en línea unificados en `js/ui.js` con trazo de `1.5px` (`stroke-linecap: round`).
- **Movimiento:** Curva única `cubic-bezier(0.22, 1, 0.36, 1)` a `150ms` para interacción, respetando `prefers-reduced-motion: reduce`.

---

## 4. Arquitectura técnica y cumplimiento (Req. 8, 9, 14, 15, 17, 18, 19, 21, 22)

- **Motor de cola sin inanición (`js/queue.js`):** Ordena por `clave = elegibleDesde − bonos` (preferencial `-30 min`, presencial `-10 min`, cita puntual `-15 min`). Dado que las llegadas normales esperan a ritmo uniforme, ningún turno normal puede ser adelantado indefinidamente más allá de una ventana máxima de `40 min`.
- **Accesibilidad (`js/accesibilidad.js`, `css/accesibilidad.css`):** Botón flotante persistente en `localStorage` con escala de texto (`100%` a `137.5%`), alto contraste puro negro/blanco, subrayado de enlaces, interlineado amplio y tipografía `Atkinson Hyperlegible`. Atajos `Escape` para cerrar panel y modales, regiones `aria-live` y enlace `Saltar al contenido principal`.
- **Seguridad y privacidad (`js/seguridad.js`):** SHA-256 puro (FIPS 180-4) con 64 rondas y sal aleatoria por usuario; cifrado `Web Crypto AES-GCM 256` cuando `crypto.subtle` está disponible (con respaldo local para `file://`); bloqueo por 30 s tras 5 intentos fallidos; sesión con expiración de 60 min; control de acceso por rol (`admin`, `supervisor`, `operador`); sanitización de entradas, enmascaramiento de documento (`••••8910`) y cumplimiento de minimización / supresión de datos (Ley 1581 de 2012).
- **Rendimiento y multiplataforma:** Fuentes `.woff2` locales con `preload`, scripts con `defer`, SVG vectoriales ligeros, cero frameworks pesados y funcionamiento tanto en `http://localhost` como en `file://`.
- **SEO, APIs externas, Push e i18n:** Metatags Open Graph / Twitter, JSON-LD (`WebApplication` e `ItemList`), `robots.txt` y `sitemap.xml`; mapa OpenStreetMap vía Leaflet + respaldo SVG offline (`js/mapa.js`), clima en vivo de Tuluá vía Open-Meteo y rutas OSRM (`js/apis.js`); Service Worker (`sw.js`) + `manifest.json` + Web Push (`js/notificaciones.js`); traducción completa `ES / EN` con unidades regionales `km` / `mi` (`js/i18n.js`).
