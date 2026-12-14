# Compatibilidad Multiplataforma y Despliegue en Android (Req. 17)

## 1. Arquitectura multiplataforma (Web + PWA + Android / iOS)

TurnoYa funciona sin paso de compilación sobre tecnologías estándar (`HTML5`, `CSS3`, `JavaScript ES5/ES6` y **Progressive Web App**), lo que garantiza compatibilidad inmediata en:

| Plataforma / Dispositivo | Navegador / Entorno | Adaptaciones aplicadas |
|---|---|---|
| **Android** (celulares y tabletas) | Chrome, Edge, Samsung Internet / TWA | `manifest.json` instalable con íconos `192×192` y `512×512` (`any` + `maskable`), barra inferior táctil (`<= 640px`), `beforeinstallprompt` («Instalar app»), caché offline `sw.js`, vibración y notificaciones Web Push. |
| **iOS / iPadOS** (iPhone, iPad) | Safari + «Añadir a pantalla de inicio» | `viewport-fit=cover`, `env(safe-area-inset-*)` para *notch* y barra inferior de gestos, `apple-touch-icon.png` (`180×180`), metadatos `apple-mobile-web-app-*` y entradas `>= 16px` (`1rem`) para evitar zoom automático al escribir. |
| **Escritorio** (Windows, macOS, Linux) | Chrome, Firefox, Edge, Safari | Diseño fluido de `1024px` a `1440px+`, soporte incluso abriendo por `file://` gracias a respaldo en memoria y mapa SVG sin conexión. |
| **TV / Kiosco de sala** | Navegador en pantalla completa | Vista arquitectónica oscura `#0E1020` (`pantalla.html`) y modo kiosco (`turnos.html?modo=kiosco`) sin barra móvil inferior. |

---

## 2. Optimizaciones móviles implementadas

- **Navegación inferior nativa (`#barra-movil`):** visible automáticamente en pantallas `<= 640px` (`index.html`, `turnos.html`, `admin.html`) con 4 accesos directos de `50px` de alto (*Inicio*, *Turnos*, *Sala*, *Panel*).
- **Prevención de desbordamiento y zoom involuntario:** `overflow-x: clip`, `min-height: 100dvh`, `touch-action: manipulation` e inputs de `1rem` (`16px`) para evitar el auto-zoom de Safari iOS.
- **Zonas seguras (*Safe Areas*):** márgenes dinámicos con `env(safe-area-inset-top/bottom/left/right)` en cabecera, barra móvil, botón flotante de accesibilidad y pie de página.
- **Íconos nativos PNG:** `img/icon-192.png`, `img/icon-512.png` y `img/apple-touch-icon.png` servidos también offline desde `sw.js`.

---

## 3. Cómo desplegar TurnoYa como aplicación Android (`.apk` / Google Play)

Sí es posible empaquetar TurnoYa como una app instalable en Android sin reescribir el proyecto en otro framework:

### Opción A — PWABuilder (Trusted Web Activity / APK en 5 minutos, recomendada)
Ideal si el proyecto está publicado en HTTPS gratuito (por ejemplo **GitHub Pages**, **Netlify** o **Cloudflare Pages**):
1. Subir la carpeta `proyecto_integrador` a un hosting HTTPS.
2. Ingresar esa URL en [pwabuilder.com](https://www.pwabuilder.com/).
3. Verificar que `manifest.json`, `sw.js` e íconos `192/512` pasen con puntuación verde.
4. En **Package for stores → Android**, descargar el paquete `.apk` (para instalar directo en celulares Android de prueba) y `.aab` (si se desea publicar en Google Play Store).

### Opción B — Capacitor (APK 100 % empaquetado offline sin servidor)
Si necesitas que el `.apk` contenga todo el HTML/CSS/JS dentro del teléfono sin depender de una URL externa:
```bash
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init TurnoYa co.edu.univalle.turnoya --web-dir .
npx cap add android
npx cap copy android
npx cap open android   # Compila el APK desde Android Studio (Build > Build APK(s))
```

### En iOS (iPhone / iPad)
En iOS Apple exige cuenta de Apple Developer (`$99 USD/año`) y compilación desde Xcode en macOS para publicar en App Store, pero cualquier usuario de iPhone puede **instalarla hoy gratis como app de pantalla completa** abriendo TurnoYa en Safari → botón **Compartir** → **«Añadir a pantalla de inicio»** (usando `img/apple-touch-icon.png` y `apple-mobile-web-app-capable`).
