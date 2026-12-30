<div align="center">
  <img src="ICO-splash.jpg" alt="Explorador Neo-Riemanniano" width="180" style="border-radius: 50%;" />
  <h1>✦ Explorador Neo-Riemanniano</h1>
  <p><strong>La geometría de las relaciones armónicas.</strong></p>
  <p>
    <a href="https://juanmiguel0927.github.io/TeoriaNeo-Riemanniana/">🌐 Abrir Aplicación en Vivo (GitHub Pages)</a>
  </p>
</div>

---

## Descripción

**Explorador Neo-Riemanniano** es una aplicación web interactiva y PWA (100% funcional offline y lista para empaquetar como APK) diseñada para el estudio, visualización y audición de la **Teoría Transformacional y Neo-Riemanniana**.

Permite explorar tríadas mayores y menores a través del **Tonnetz**, los **Ciclos Hexatónicos (`L/P`)** y las **Regiones de Weitzmann (`R/N`)**, con conducción de voces parsimoniosa en tiempo real, partituras grabadas con fuente musical profesional **SMuFL (Bravura)**, entrenamiento auditivo y soporte para teclado MIDI físico.

---

## Características principales

- **Tonnetz Interactivo con Rastro de Transformación:**
  - Triángulos interactivos diferenciados para tríadas Mayores y menores.
  - **Rastro direccional** numerado con flechas y etiquetas de operaciones (`L`, `P`, `R`, `N`, `S`, `H`).
  - Modo **Solo Recorrido** (auto-zoom sobre los triángulos utilizados, al estilo de los diagramas de *Audacious Euphony*).
- **Círculo Hexatónico y Regiones de Weitzmann:**
  - Alternancia inmediata entre ciclos `L/P` y regiones `R/N`, con navegación directa al tocar cualquier acorde.
- **Partituras Profesionales SMuFL (Bravura):**
  - Pentagrama interactivo en vivo con líneas de conducción de voces y notas comunes.
  - Generador automático de sistema de piano (*Grand Staff*, Clave de Sol y Clave de Fa) con arcos de transformación para los análisis guiados.
  - Visor con **Zoom** para las partituras de repertorio (`Liszt.png`, `Schubert.png`).
- **Análisis Guiado, Análisis Libre y Buscador de Ruta Más Corta:**
  - Repertorio integrado: **Liszt**, **Schubert**, **Beethoven (Sinfonía Nº 9)**, **Wagner (Tarnhelm / Parsifal)**, **Brahms (Concierto Doble)** y **Música de Cine**.
  - **Buscador visual de ruta más corta** sobre el Tonnetz entre cualquier par de tríadas.
  - **Análisis libre** de progresiones escritas por el usuario (ej. `C Am F Fm C`).
- **Motor de Audio, MIDI y Exportación:**
  - 4 timbres seleccionables (Piano Eléctrico, Órgano/Pad, Cuerdas Synth, Clavecín) y control de velocidad de arpegio.
  - Piano SVG táctil/clicable y **soporte para teclado MIDI físico (Web MIDI API)**.
  - Reproducción completa del historial y exportación a **MIDI (`.mid`)** y **texto (`.txt`)**.
- **Entrenamiento Teórico y Auditivo (Quiz):**
  - Modo Teórico y **Modo Auditivo Puro** (adivinar la operación escuchada), con niveles Básico (`L, P, R`) y Avanzado (`L, P, R, N, S, H`), puntuación y récord persistente.
- **100% Offline & PWA:**
  - Dependencias locales (`Tone.js`, `tailwindcss.js`, `Bravura.woff2`), `manifest.json` y `service-worker.js`, tema claro/oscuro y persistencia en `localStorage`.

---

## Estructura del proyecto

```text
TeoriaNeo-Riemanniana/
├── index.html
├── manifest.json
├── service-worker.js
├── ICO.gif / ICO-splash.jpg / ICO.jpeg
├── Liszt.png / Schubert.png
├── icons/
│   ├── icon-192.png
│   └── icon-512.png
├── css/
│   ├── intro.css
│   └── styles.css
├── js/
│   ├── tailwind-config.js
│   ├── intro.js
│   ├── theory.js
│   ├── audio.js
│   ├── staff.js
│   ├── midi-input.js
│   ├── visualizations.js
│   ├── analysis.js
│   └── app.js
└── vendor/
    ├── Tone.js
    ├── tailwindcss.js
    └── fonts/
        └── Bravura.woff2
```

---

## Atajos de teclado

| Tecla | Acción |
| :--- | :--- |
| `L`, `P`, `R`, `N`, `S`, `H` | Aplicar transformación Neo-Riemanniana |
| `Espacio` / `A` | Reproducir acorde / Arpegio |
| `M` | Silenciar audio (Mute) |
| `E` | Alternar enarmonía (`♯` / `♭`) |
| `V` | Cambiar vista Círculo Hexatónico (`L/P`) ↔ Weitzmann (`R/N`) |
| `D` | Alternar tema Claro / Oscuro |
| `←` / `→` | Paso anterior / siguiente en Análisis Guiado |
| `Esc` | Cerrar modal o salir del Análisis Guiado |
| `Backspace` | Reiniciar exploración |

---

## Bibliografía de referencia

- **Calabrese, A. (2025).** *Armonía de los Siglos XIX al XXI: Claves para navegar el espacio cromático*. Ombú Ediciones Musicales.
- **Cohn, R. (2012).** *Audacious Euphony: Chromaticism and the Triad's Second Nature*. Oxford University Press.
- **Cohn, R. (1996).** "Maximally Smooth Cycles, Hexatonic Systems, and the Analysis of Late-Romantic Triadic Progressions." *Music Analysis*, 15(1), 9–40.
- **Lewin, D. (1987).** *Generalized Musical Intervals and Transformations*. Yale University Press.
- **Hyer, B. (1995).** "Reimag(in)ing Riemann." *Journal of Music Theory*, 39(1), 101–138.
- **Douthett, J., & Steinbach, P. (1998).** "Parsimonious Graphs." *Journal of Music Theory*, 42(2), 241–263.
- **Lehman, F. (2018).** *Hollywood Harmony: Musical Wonder and the Sound of Cinema*. Oxford University Press.

---

## Autor y Licencia

Desarrollado por **Juan Miguel Ríos Redondo**.  
Distribuido bajo licencia **MIT** (ver [LICENSE](LICENSE)). La tipografía musical **Bravura (SMuFL)** se distribuye bajo licencia **SIL Open Font License 1.1**.
