# Rediseño de la web: estado y siguiente paso

Última sesión: 2026-12-23. **Todo está en la rama `feat/redesign`, sin publicar.** `main` despliega producción, así que no se fusiona sin el sí de Pirson.

## Qué se pidió

- Rediseñar toda la web antes de publicar.
- La portada enlaza a todo lo que se puede hacer. Los addons no salen en ella: tienen su apartado.
- Herramientas web que enseñen lo que hacen los addons: mapa de Gather Radar, Rotation Guide y el resto.
- Importar los datos de cada addon desde el perfil o desde la propia herramienta.
- Regla de oro: quien entra sabe de un vistazo qué puede ver y qué puede hacer.
- Todas las pruebas se hacen en Chrome (también las de lógica, cargando los módulos en la página), no con scripts aparte.

## Hecho

### Páginas y navegación
| Pieza | Fichero |
| --- | --- |
| Portada: lista de cosas que hacer y mapa de Azeroth que ilumina zonas y mazmorras del nivel elegido (se recuerda en `localStorage['pa-level']`), con las mismas mazmorras y zonas en listas; debajo, el blog | `src/components/Home.astro` |
| Registro único de herramientas: portada, `/tools/`, menú lateral y pie salen de aquí. `soon: true` oculta en todos los sitios una herramienta sin página | `src/lib/tools.ts` |
| Lista de herramientas (portada y `/tools/`) | `src/components/ToolList.astro` |
| `/addons/` y `/es/addons/`: vídeo del juego con barra de acción, catálogo con buscador y filtro por versión, instalar, vídeos, principios | `AddonsHero.astro`, `AddonsSections.astro` (antes `HomeHero` y `HomeSections`), `src/content/docs/{,es/}addons/index.mdx` |
| Cabecera baja de las herramientas, con el enlace a su addon, y cabecera de las demás páginas | `src/components/PageHero.astro` |
| Navegación: Mazmorras, Herramientas, Addons, Blog. «Cómo instalar» pasa a la vista de addons y al pie. El menú lateral enseña herramientas, y los addons solo dentro de `/addons/` | `src/lib/i18n.ts` (`siteNav`), `Header.astro`, `SideNav.astro`, `Footer.astro` |
| Ancho real de 78rem en las páginas con cabecera: la regla anterior no se aplicaba, porque la de Starlight era más específica (se veían a 67,5rem) | `src/styles/custom.css` |

### Herramientas con página
- **Rotaciones** (`/tools/rotations/`): traída de `feat/tools-rotations`. Datos de Rotation Guide 1.13, iconos propios en vez de los de zamimg y confirmación dentro de la página en vez de `confirm()`.
- **Tres en raya** (`/tools/tic-tac-toe/`): traída de `feat/tools-tictactoe`.

### Datos ya generados
| Comando | Qué genera |
| --- | --- |
| `npm run world:maps` | `public/world/<uiMapID>.webp`: 53 mapas de zona de 1002 × 668 |
| `npm run world:data` | `public/world/{kalimdor,eastern}.webp` y `src/data/world.json` (48 zonas con contorno y nivel, 38 entradas) |
| `npm run world:gather` | `public/world/nodes/<uiMapID>.json` (20.836 puntos), `src/data/gather.json` (50 zonas, 82 nodos, 97 objetos) e iconos |
| `npm run rotations:extract` | `src/data/rotations/addon.json`: 27 rotaciones, 90 builds, árboles y cómo se juega cada rama |
| `npm run world:talents` | `src/data/talents/<CLASE>.json` (467 talentos) y `src/data/rotations/spells.json` (268 hechizos) |

- Los `world:*` leen el cliente instalado en este PC (`scripts/atlas/casc.py` y `db2.py`; `WOW_DIR`, por defecto `X:/Juegos/World of Warcraft`), sin red. En Windows se ejecutan con `python -I scripts/world/<fichero>.py`, porque `python3` no existe.
- `rotations:extract` va antes que `world:talents`, que lee su resultado.
- Los addons se leen de `../Addons_WoW` y no se tocan.
- **Formato de un talento:** `[hechizo, rangos, fila, columna, icono, nombre en, nombre es, texto en, texto es, índice del talento que exige o -1]`. En los textos, `{10|20|30}` es un valor por rango.
- **Puntos de recursos:** `{nodo: [x, y, x, y…]}` en décimas de %, de 0 a 1000.

### Empezado, sin usar todavía
- `src/lib/lua.ts`: lee un archivo SavedVariables sin ejecutar nada. Probado en Chrome con un ejemplo y cinco entradas rotas. Falta probarlo con archivos reales.

## Falta, en este orden

1. **Mapa de recursos** (`tools/map`, clave `map`), componente React `src/components/tools/ResourceMap.tsx`:
   - Dos desplegables: «Quiero ir a [zona]» y «Busco [recurso]». Al buscar un recurso, lista de zonas con más puntos.
   - Mapa con un `<path>` SVG por recurso (`M x y h.01`, trazo redondo, `non-scaling-stroke`), nombre al pasar el ratón, zoom y arrastre, entradas de mazmorra como enlaces.
   - Panel con casillas por mineral, hierba, pez y tesoro, con peces apagados al principio. Con un solo recurso, qué da y qué habilidad pide.
   - Rutas: juntar puntos cercanos hasta unas 60 paradas, vecino más próximo y 2-opt, con distancia y tiempo. Copiar `/way #mapa x y nombre`; los formatos están en `src/components/atlas/CopyMenu.astro` y conviene compartirlos.
   - Zoom de 100, 200 y 300 % con desplazamiento nativo. Zona inicial según `pa-level`. Estado en la URL: `?zone=…&node=…`.
   - Velocidades para el tiempo de la ruta: 7 yd/s a pie y 11,2 con montura del 60 %.
   - Zonas sin recursos: Paso de la Muerte, Claro de la Luna, Darnassus, Monte Hyjal y Shen'dralas. Hay que decirlo en vez de enseñar un mapa vacío.
   - Leer `?zone=<uiMapID>`: la portada ya enlaza así cada zona en cuanto se quite `soon`.
   - Decir que son sitios donde *puede* salir, no en vivo. Créditos: GatherMate2_Data (Wowhead), GatherMate2 (GPL v2: kagaro, xinhuan, nevcairiel), AzerothCore para los peces.
   - Los nodos propios de Forever (902xx, 904xx) no tienen posiciones publicadas: invitar a importar las propias. A «Chunk of Amber» (90207) le sale en español «Mineral de cobre», que está mal: corregir en `gather.py`.
2. **Importador** (`tools/import`, clave `import`), también en el perfil y en cada herramienta:
   - Soltar uno o varios `.lua`, o la carpeta `WTF`, y ver un resumen antes de guardar. Todo se lee en el navegador.
   - `src/lib/mine.ts`: Gather Radar (`GatherRadarDB.nodes[tipo][mapa][coord]`, solo los que no estén ya en la web), Rotation Guide (`RotationGuideAccountDB.chars` y `builds`), tres en raya (`ATT_Data.history`) y Dungeon Quest Atlas (`DungeonQuestAtlasCharDB.runLog` y `kills`).
   - Ruta que hay que enseñar: `World of Warcraft\_forever_\WTF\Account\TU_CUENTA\SavedVariables\`. Rotation Guide y Dungeon Quest Atlas guardan además un archivo por personaje, en `<cuenta>\<reino>\<personaje>\SavedVariables\`: por eso conviene aceptar la carpeta `WTF` entera (`webkitGetAsEntry`).
   - Claves de `localStorage`:
     - `pa-mine-gr`: `{nodes: {mapa: {nodo: [x, y…]}}}`. Un punto a menos de 15 yd de uno de la web cuenta como repetido.
     - `pa-mine-rg`: personajes (clase, nivel, rotaciones propias, build) y builds.
     - `att-history`: la que ya usa el tres en raya. Las fechas del archivo vienen como `AAAA-MM-DD HH:MM`. Quitar `character` de la clave de repetidos de `src/lib/tictactoe/history.ts`, o la misma partida importada por código y por archivo saldrá dos veces.
     - `pa-mine-dq`: por personaje, jefes derrotados (`runLog[].bosses` y `kills`) y partidas (mazmorra, inicio, muertes, experiencia, dinero).
   - Dónde se nota lo importado: nodos propios en el mapa, rotaciones y talentos, historial del tres en raya, jefes y partidas en el Atlas, nivel en la portada.
   - **No guardar nombres de otros jugadores** (grupo, tiradas, dueños de botín).
   - Sin cuenta, `localStorage`. Con cuenta, tabla `game_data(user_id, addon, data jsonb, updated_at)` en `src/lib/db.ts` y `/api/data` con GET, PUT y DELETE: sesión obligatoria, lista de addons permitida y unos 512 KB como máximo.
   - Sincronizar al entrar, desde `AccountMenu.astro` y una vez por pestaña (gana lo más reciente, addon por addon). Al cerrar sesión, subir y borrar la copia local; si entra otra cuenta en el mismo navegador, borrar antes los datos de la anterior.
   - Dejar una comprobación pequeña que se pueda ejecutar en Chrome.
3. **Talentos** (`tools/talents`): calculadora con `src/data/talents/`, las 90 builds paso a paso, enlace de Wowhead y código `RG:<clase>:<rama>:<cuerpo>`. El formato está en `RotationGuide/Core/Builds.lua` (`ToWowhead`, `FromWowhead`). 51 puntos, el primero a nivel 10.
   - Enlace: `https://www.wowhead.com/forever/talent-calc/<clase>/vgakgd<puntos>_t0/<orden>`. Alfabetos: `abcdefghjkmnpqrstvwzxyilou468-~!` y `ABCDEFGHJKMNPQRSTVWZXYILOU579_^.`.
   - Texto para el chat, 255 caracteres como máximo: `[RotationGuide: nombre - autor] RG:…`.
4. **Azeroth AI** (`tools/azeroth-ai`) y **traductor** (`tools/translator`): el Lua de cada addon con wasmoon en el navegador, cargado solo al usarlo (unos 420 KB de JS y 270 KB de wasm). La fase de compilación del `Dockerfile` ya instala las devDependencies.
5. **Enlazar** cada guía de addon con su herramienta. Estudiar qué más se puede enseñar: reactivos (Profession Reagents), categorías de DR Tracker, emojis.
6. **Repaso final** en Chrome: EN y ES, varias anchuras, teclado, y la vista de perfil con sesión.

Al terminar cada herramienta: crear su página en `src/content/docs/{,es/}tools/<clave>.mdx` y quitar `soon` en `src/lib/tools.ts`.

### Detalles pendientes
- Rotaciones: en móvil los botones de subir, bajar y quitar miden 28 × 31 px (mejor 44); el nombre del perfil sale en inglés («Arms») con la web en español; las etiquetas del formulario no están alineadas; se pueden enseñar los textos de `guide` de `addon.json`, que ya están extraídos.
- Tres en raya: el importador sigue pidiendo el código `ATT1:`. Hay casillas de 13 × 13 px en móvil.
- Los iconos 626003 y 615099 no están en el cliente de este PC y salen como interrogación.
- 6 talentos salen sin descripción, porque usan fórmulas que `talents.py` no resuelve: Shifting Power, Riposte, Death Mark, Piercing Howl, Prayer of Mending y Demonic Brand.
- `public/world/1414.webp` y `1415.webp` (continentes enteros, 157 KB cada uno) no los usa ninguna página: borrarlos si el mapa de recursos tampoco los necesita.
- El corte de nombres de hechizos en móvil (320 y 360 px) está corregido en `RotationEditor.css`, pero no se ha vuelto a medir.
- Revisar el catálogo en producción: las guías de `azeroth-ai` y `chocolate-xp-bar` no están en la base de datos de prueba y sus enlaces dan 404 en local.
- `docs/att-export.md` describe la versión de la rama; revisarlo cuando exista el importador.

## Comprobado el 2026-12-23

- En Chrome: portada (ratón, teclado y globo del mapa), `/addons/`, `/tools/`, rotaciones, tres en raya, instalar, una guía y 404. Sin desbordes a 320, 360, 414, 768, 1024, 1280 y 1920 px.
- `npm run build` correcto. Sobre lo compilado, los 57 enlaces internos de la portada en inglés responden.
- **Sin ejecutar:** `npm run rotations:check`, `ttt:check`, `atlas:check` y los `*.test.ts` después del rediseño (usan Node, y las pruebas se hacen en Chrome). Tampoco se ha probado una partida completa ni importar un código, ni móviles reales, ni Safari.

## Decisiones que faltan (Pirson)

- Publicar: fusionar `feat/redesign` en `main`.
- Cargar en la base de datos de producción los 42 borradores de guías (`.cache/qa/import-guides.sql`, que sale de `feat/guides-refresh`).
- El mapa de la portada usa datos de AzerothMapsGPS, addon sin publicar. ¿Se puede usar ya?
- Mantener «Pirson's Addons» como nombre de la web ahora que es más que addons.
- RotationGuide: Iron Will (12962) tiene 5 rangos en el addon y 3 en el cliente.
- Falta el banner `public/og/profession-reagents-{en,es}.jpg`.

## Entorno de pruebas local

Copia en `.cache/qa/` (ignorada por git, solo en este PC). Usa una base de datos en memoria: nunca la de producción.

1. En `.cache/qa/`, `npm install` una vez y `node devdb.mjs "<ruta absoluta de .cache/qa>"` (PostgreSQL en `127.0.0.1:55433`, con las guías).
2. `. .cache/qa/env.sh` y `npx astro dev --port 4321`.
3. Medidor de anchuras: copiar `__qa.html` a `public/`, abrir `http://localhost:4321/__qa.html?u=/es/&w=390,768,1280` y borrarlo de `public/` al acabar. `sink.mjs` (puerto 4399) recoge los informes.
4. Vistas con sesión: tablas de Better Auth, registrar las tres cuentas de prueba y después `seed.cjs`.
