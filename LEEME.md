# 🌍 Geomanía

Juego para practicar países, banderas, capitales y mapas. Funciona sin internet y se instala en el iPhone.

## Probarlo en el ordenador
1. Abre la carpeta del juego en el Explorador de archivos.
2. Haz clic en la barra de direcciones (arriba), escribe `cmd` y pulsa Enter. Se abre una ventana negra.
3. Escribe esto y pulsa Enter:
   ```
   python -m http.server 8000
   ```
4. Abre el navegador y ve a **http://localhost:8000**
5. Para pararlo, vuelve a la ventana negra y pulsa `Ctrl + C`.

(También puedes hacer doble clic en `index.html`: el juego funciona, pero el modo sin internet solo se activa con el paso anterior o ya publicado.)

## Si cambias algo del juego
Abre `sw.js` y sube el número de `VERSION` (por ejemplo `geomania-v2`). Si no, los móviles seguirán usando la versión vieja guardada.

## Qué hay en cada archivo
| Archivo | Para qué sirve |
|---|---|
| `index.html` | La página con todas las pantallas |
| `css/styles.css` | Colores, tamaños, animaciones, modo claro y oscuro |
| `js/data.js` | Países: nombre, nombres alternativos, capitales, continente y vecinos |
| `js/world.js` | Siluetas del mapa (Natural Earth) |
| `js/quiz.js` | Modos de juego, preguntas y opciones falsas |
| `js/ui.js` | Pantallas, partida, puntos, rachas, resultados y estadísticas |
| `js/map.js` | Mapa con zoom y toques |
| `js/store.js` | Récords, estadísticas y fallos guardados en el dispositivo |
| `js/fx.js` | Sonidos y confeti |
| `sw.js` + `js/filelist.js` | Guardan todo para jugar sin internet |
| `manifest.json` + `icons/` | Nombre e icono de la app en el iPhone |

## Créditos
- Mapa: [Natural Earth](https://www.naturalearthdata.com/) (dominio público) vía world-atlas.
- Banderas: [flag-icons](https://github.com/lipis/flag-icons) (MIT) y Wikimedia Commons (Somalilandia, Chipre del Norte, Abjasia, Osetia del Sur, Transnistria).
- Vecinos de cada país: [mledoze/countries](https://github.com/mledoze/countries) (ODbL).
- Librerías: D3 y topojson-client (ISC).
