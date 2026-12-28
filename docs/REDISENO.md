# Rediseño de la web: estado y siguiente paso

**Publicado el 2026-12-28** (`e69de74`), con el sí de Pirson. `main` despliega producción: cada cambio que se fusione ahí sale a la web.

## Por dónde seguir

En otro PC: `git fetch`, `git switch feat/redesign`, `git pull` y `npm install`. Cómo arrancarla sin base de datos: al final, en «Entorno de pruebas local».

**En marcha, decidido con Pirson el 2026-12-28** (detalle en «Comunidad y personajes»): las rutas de farmeo y los personajes están publicados. Los comandos del juego que nombran, `/gr route` y `/pirson`, llegan con Gather Radar 1.11 (rama `feat/routes`, sin publicar: falta probarla en el juego). Mientras tanto la web añade a esos textos que la 1.11 sale pronto; se quita solo cuando la sincronización diaria trae esa versión (`GR_SOON` en `astro.config.mjs`).

El repaso de todas las vistas en Chrome está hecho (ver «Comprobado el 2026-12-28»). Quedan estas cosas de Pirson:

1. **Ilustraciones de los 9 eventos**, lo único sin arte grande en el juego. Los textos para la IA de imágenes están en `docs/ILUSTRACIONES-EVENTOS.md`, con el tamaño, el nombre de cada archivo y dónde se enseñan. Falta que Pirson adjunte las imágenes.
2. **Limpieza, con el sí de Pirson:** 118 piezas de `public/atlas/ui` (418 KB) eran del marco antiguo y no las usa nadie. En uso: `boss-*`, `icon-*`, `event-icon-*`, `quest-available`, `quest-active`, `status-repeat`, `crest-*`, `faction-*`, `lfg-raid` y `pet-lock`.
3. **Permiso de Santiago Reyes:** sus planos (los de las mazmorras nuevas y las bandas) llevan ya su nombre y su enlace, pero el permiso que consta es para el addon. Confirmar con él que vale también para la web.

Después, «Falta, en este orden».

## Qué se pidió

- Rediseñar toda la web antes de publicar.
- La portada enlaza a todo lo que se puede hacer. Los addons no salen en ella: tienen su apartado.
- Herramientas web que enseñen lo que hacen los addons: mapa de Gather Radar, Rotation Guide y el resto.
- Importar los datos de cada addon desde el perfil o desde la propia herramienta.
- Regla de oro: quien entra sabe de un vistazo qué puede ver y qué puede hacer.
- Todas las pruebas se hacen en Chrome (también las de lógica, cargando los módulos en la página), no con scripts aparte.
- Toda la web en armonía: mismo marco, mismos márgenes y mismos tamaños en todas las vistas, cuidando cada detalle.
- Los addons se ofrecen siempre por los tres sitios: CurseForge, Wago y descarga directa desde la web.
- Mazmorras, bandas y campos de batalla llevan las ilustraciones originales del juego, no las hechas por nosotros.
- Todos los hechizos con su retrato, y la barra de nivel de los talentos siempre del mismo tamaño.

## Hecho

### Páginas y navegación
| Pieza | Fichero |
| --- | --- |
| Portada: lista de cosas que hacer y mapa de Azeroth que ilumina zonas y mazmorras del nivel elegido (se recuerda en `localStorage['pa-level']`), con las mismas mazmorras y zonas en listas; debajo, el blog | `src/components/Home.astro` |
| Registro único de herramientas: portada, `/tools/`, menú lateral y pie salen de aquí. `soon: true` oculta en todos los sitios una herramienta sin página | `src/lib/tools.ts` |
| Lista de herramientas de la portada, y página `/tools/` con una puerta por herramienta (pantallas de carga del juego, campo `art` del registro) | `ToolList.astro`, `ToolCards.astro` |
| `/addons/` y `/es/addons/`: vídeo del juego con barra de acción, catálogo con buscador y filtro por versión, las tres formas de conseguirlos, vídeos, principios | `AddonsHero.astro`, `AddonsSections.astro` (antes `HomeHero` y `HomeSections`), `src/content/docs/{,es/}addons/index.mdx` |
| Navegación: Mazmorras, Mapa, Herramientas, Addons, Blog. «Cómo instalar» pasa a la vista de addons y al pie. El menú lateral enseña herramientas, y los addons solo dentro de `/addons/` | `src/lib/i18n.ts` (`siteNav`), `Header.astro`, `SideNav.astro`, `Footer.astro` |
| Ancho real de 78rem en las páginas con cabecera: la regla anterior no se aplicaba, porque la de Starlight era más específica (se veían a 67,5rem) | `src/styles/custom.css` |

### Una sola web: el marco común
| Pieza | Fichero |
| --- | --- |
| Cabecera: nombre, «Ir a…», sitios principales, redes, idioma y cuenta. La misma en el atlas, que está fuera de Starlight | `Header.astro`, `LangMenu.astro`, `SocialIcons.astro` |
| Cabeza de página: dibujo, título y una línea que dice qué se hace ahí; a la derecha, lo mismo dentro del juego. Con ilustración, esta ocupa todo el ancho | `PageHead.astro`. La usan `PageHero` (herramientas, instalar, 404), `PageTitle` (blog, privacidad, cuenta), `AddonHero`, `AddonsHero` y las vistas del atlas |
| Pie | `SiteFoot.astro` |
| Colores, márgenes y tamaños (`--sl-text-h2`, `--sl-text-h3`…). El atlas usa los mismos | `src/styles/custom.css`, `atlas.css` |
| La línea de cada sección del atlas en 10 idiomas, y las palabras sueltas comunes | `TODO` en `src/lib/atlas/i18n.ts`, `src/lib/words.ts` |
| Cuenta: entrar, registro, recuperar y perfil, con «Para qué sirve la cuenta» | `src/components/account/` |
| Descargas: CurseForge, Wago y zip. `/download/<slug>/` lleva al zip de la última versión en GitHub | `AddonHero.astro`, `AddonsSections.astro`, `InstallGuide.astro`, `src/pages/download/[slug].ts` |

- El título biselado es solo de la portada. En móvil, las migas enseñan los tres últimos pasos en una línea.
- Quitado: la cinta de capturas en movimiento de `/addons/` y las apariciones al bajar.

### Llegar a todo desde cualquier página
- **«Ir a…»** (`src/components/GoTo.astro`, botón, Ctrl+K o `/`): en todas las páginas. Vacío enseña el mapa del sitio; al escribir busca secciones, herramientas, mazmorras, bandas, jefes, clases, zonas, reputaciones, eventos, addons, misiones y objetos (`/atlas/search-<idioma>.json`, se pide al abrirlo) y, en la web compilada, el texto de las guías (Pagefind). Sustituye al buscador de Starlight. La búsqueda es `src/lib/find.ts` (`node src/lib/find.test.ts`), la misma de la página Buscar.
- El atlas lleva encima una franja con el resto de la web; el pie de las demás páginas lleva las secciones del atlas. Las listas de sitios salen de `src/lib/i18n.ts`.
- Migas en herramientas, páginas sueltas y guías de addon (`src/components/Crumbs.astro`).
- Cada punto con coordenadas del atlas abre el mapa del mundo en ese sitio: `/tools/map/?go=<uiMapID>,x,y&as=<nombre>`.
- El navegador adelanta la página cuando el puntero se para en su enlace (`speculationrules`, en `GoTo.astro`).

### Atlas con la organización de Dungeon Quest Atlas 5.0 (10 idiomas)
Pirson pidió adaptarlo a la ventana nueva del addon «solo en la organización»: las mismas secciones, marcapáginas y pasos, con los paneles, los colores y la letra de la web.

- **Siete secciones y la ayuda** (`src/lib/atlas/marks.ts`): Inicio, Mazmorras, Bandas, Misiones, Botín, Colección y Personaje. Lo de dentro de cada una va en marcapáginas a la derecha (`Book.astro`), una fila que se desliza en pantallas estrechas. Un marcapáginas lleva a otra página, abre una pestaña o filtra la lista.
- **Nivel y facción** (`src/lib/atlas/me.ts`): se dicen una vez y todo el atlas los sigue. Se guardan en `pa-level` (el de la portada) y `pa-side`; el evento `pa-me` de la ventana avisa del cambio. De ahí salen «Para tu nivel», la experiencia que dan las misiones de una mazmorra y el nivel al que te dejan, con las cuentas del addon (`UI/Plan.lua`, `Core/QuestStatus.lua`).

| Vista | Fichero (`src/components/atlas/`) |
| --- | --- |
| Inicio (`/es/atlas/`): la mazmorra que más te da a tu nivel con sus cuatro pasos y flechas a las otras, eventos y reales de hoy, bandas y lo que viene | `Start` |
| Mazmorras: para tu nivel, más adelante y superadas; en tarjetas o en lista (`pa-view`) | `Dungeons` |
| Mazmorra: resumen, misiones, jefes y botín, mapa y conjuntos. Arriba, la anterior, la siguiente y la lista. Enlaces directos: `#quests`, `#bosses`, `#boss-N`, `#map`, `#sets` y `#loot` | `DungeonPage`, `BossTabs`, `Jump` |
| Mapa: la lista de lo que hay marcado, que lo señala en el plano. Los planos de las mazmorras nuevas y de las bandas son de Santiago Reyes y llevan su nombre y su enlace: es la condición de su permiso | `Floors` |
| Bandas: carteles, conjuntos de tier 1, legendario y lo anunciado para 2027 | `Raids`, `RaidPage`, `Gate`, `Legendary` |
| Misiones: de mazmorra y banda, por sitios; de clase; de eventos | `Quests`, `Classes`, `ClassPage`, `Events`, `EventPage` |
| Ficha de misión, en el orden de la ventana del addon | `QuestSheet`, `QuestFacts`, `Person`, `Reward`, `Steps`, `QuestList` |
| Botín (`/es/botin/`): por ranura del personaje, estadística, clase y armadura; lo más cercano a tu nivel, primero. Favoritos con la estrella (`#fav`, `pa-loot`). Conjuntos de mazmorra y de tier | `Loot`, `Tiers`, `ClassSets` |
| Colección: monturas, mascotas, juguetes, útiles y reales (`#reals`) | `Collection`, `Reals` |
| Personaje: reputaciones, JcJ y partidas de mazmorra (las que trae el importador) | `Journeys`, `ReputationPage`, `Pvp`, `Runs` |
| Ayuda: los pasos de la visita guiada del addon | `Tutorials` |

- **Datos del botín:** `/atlas/loot-<idioma>.json` (unos 110 KB comprimido), que la página pide al abrirse. La ranura, la clase y las estadísticas salen de la ficha en inglés (`src/lib/atlas/gear.ts`), con las reglas de `UI/BossPanel.lua` y `UI/LootSearch.lua`.
- **Fuera a propósito:** lo que solo sabe el juego (tu registro de misiones, tus próximos pasos, el probador y «solo mejoras»).
- **Ilustraciones:** cada mazmorra, banda y campo de batalla usa la pantalla de carga del juego, sin marco ni logotipo, en tres tamaños: ficha (640 px), cabecera (1600 px) e icono (96 px). Las saca `npm run atlas:art` y las sirve `art()`, en `lib/atlas/view.ts`. Las nuestras se han borrado (siguen en el historial de git); solo queda la del saco de dormir.
- **Eventos:** ordenados por su próxima fecha (`eventWhen`, en `view.ts`).
- **Fichas de objeto sin traducir:** unas 1.900 solo existen en inglés. `src/lib/atlas/phrases.ts` aprende las frases de las que sí están en los dos idiomas y traduce con ellas cerca del 90 % del texto. Los nombres de unos 830 objetos siguen en inglés: el juego los recibe del servidor y no hay fuente oficial.
- **Las cadenas son las del addon** (`ns.Chains`, 301): la web ya no las reconstruye. `numberSteps`, en `data.ts`, las numera sin contar las misiones de paso ni las de la otra facción.
- **Caras de PNJ:** las de Wowhead por su `display`; las cinco que no tiene (Sylvanas, Nathanos y tres más) son nuestras. Los que el addon trae sin `display` llevan el icono de saludo.
- **Deathless Marrow y Primeval Elemental** (La Ciudad Sumergida) no llevan modelo: el suyo es casi todo partículas, que un `.glb` no guarda. Los quita `extract.mjs`.
- **Modelos y retratos:** 457 modelos 3D: todos los jefes con modelo conocido y la colección. Los retratos son nuestros, sacados de esos modelos con la cámara de retrato del juego. Los 13 jefes que el addon trae sin `display` están en `DISPLAYS`, en `scripts/atlas/extract.mjs`.
- **Wowhead solo se consulta desde Chrome**, nunca con scripts: `atlas:names` abre una página local que hace las peticiones.

### Herramientas con página
- **Talentos** (`/tools/talents/<clase>/`) y **rotaciones** (`/tools/rotations/<clase>/`), con datos de Rotation Guide 1.13. Las portadas enseñan las nueve clases con sus ramas (`ClassCards.astro`); cada clase es una página (`ClassTool.astro`) y las dos herramientas se pasan la build por la dirección: `?s=<rama>&b=<build del addon>` o `?s=<rama>&t=<puntos en el formato de Wowhead>`.
  - `src/lib/rotations/talents.ts`: reglas del árbol, código `RG:`, texto para el chat y enlace de Wowhead. `engine.ts`: qué hechizo toca y por qué. Las dos hacen lo mismo que el Lua del addon, y `npm run rotations:check` lo compara (en el PC de Linux, con `RG_DIR=../RotationGuide`). `data.ts` junta los datos y solo se usa al compilar.
  - `Talents.tsx`: tres árboles, builds del addon y propias, regla de niveles, orden de subida, rotación que sale con esos puntos, compartir y abrir. Regla: la barra de nivel mide siempre lo mismo; sus botones se apagan, no desaparecen.
  - `Rotations.tsx`: cómo se juega, lista con motivos (`Priority.tsx`), muñeco para explorar o ponerse a prueba (`Trainer.tsx`), barras de acción y editor (`RotationEditor.tsx`, `#edit` lo abre). Textos en `rotations.text.ts`, estilos en `rotations.css`.
  - En el navegador quedan `pa-mine-rg` (`builds`, con la forma de `RotationGuideAccountDB.builds`), `rg-drafts` (rotaciones editadas) y `pa-best:<rotación>` (mejor racha).
- **Tres en raya** (`/tools/tic-tac-toe/`): traída de `feat/tools-tictactoe`.
- **Mapa de Azeroth** (`/tools/map/`): el mundo entero en un lienzo por el que te mueves (arrastre con inercia, rueda, pellizco, teclado, vuelos a un sitio).
  - `src/lib/map/view.ts` mueve, `tiles.ts` pinta la imagen, `scene.ts` pinta lo de encima y sabe qué hay bajo el puntero. `src/components/tools/WorldMap.tsx` lo junta con el panel; textos en `WorldMap.text.ts`.
  - **Rendimiento, regla de Pirson:** solo se piden y se pintan los recursos, misiones y servicios de la zona que está en el centro. De lejos no se pide nada: con un recurso elegido, cada zona se tiñe según cuántos tiene (`gather.json`). Las teselas se piden cuando el zoom se para, y los recursos van en una capa ya pintada que se desplaza.
  - Capas: misiones de mazmorra y de clase, mazmorras, vuelos con sus destinos, barcos y zepelines, posadas, bancos, subastas, establos, instructores y ángeles. Buscador, ruta de hasta 60 paradas (`src/lib/route.ts`), copia para TomTom (`src/lib/waypoint.ts`).
  - Dirección: `?at=x,y,zoom&node=…` (enlace a la vista) y `?zone=<uiMapID>`. En el navegador quedan `pa-map` (vista y filtros), `pa-pins` (marcas propias) y `pa-level` (el de la portada).
  - Comprobación de la ruta, en la consola de Chrome con el servidor de desarrollo: `(await import('/src/lib/route.check.ts')).default`.

- **Importar tus datos** (`/tools/import/`), hecho el 2026-12-28, **sin publicar**. Enlazado desde la portada, el perfil, el mapa, el editor de rotaciones, el tres en raya y la ficha de cada mazmorra.
  - `src/components/tools/Import.tsx`: archivos sueltos o la carpeta `WTF`, elegidos o soltados en cualquier punto de la página; solo abre los de nuestros addons y enseña un resumen antes de guardar.
  - `src/lib/mine-read.ts` lee los archivos (con `lua.ts`) y junta lo nuevo con lo que hubiera. No coge nombres ajenos (grupo, botín, autor de una build); el rival del tres en raya sí, porque es el historial.
  - `src/lib/mine.ts` guarda. Claves: `pa-mine-gr`, `pa-mine-rg`, `att-history`, `pa-mine-dq`, y `pa-mine` (de quién es la copia y qué falta por subir). Quien lo enseñe escucha el evento `pa-mine` de la ventana.
  - Con cuenta: `/api/data` y la tabla `game_data`, 512 KB por addon. **No gana lo más reciente, como se pensó al principio:** cada escritura dice qué versión sustituye y, si otro dispositivo guardó antes, se juntan las dos. Así, entrar por primera vez desde un ordenador nuevo no borra lo que ya había en la cuenta.
  - Se nota en: sitios con aro blanco en el mapa (cuentan para la ruta), rotaciones y builds, historial del tres en raya, partidas y jefes derrotados en cada mazmorra, y nivel en la portada.
  - Fuera por ahora: los recursos propios de Forever que aprende Gather Radar (`GatherRadarDB.learned`), porque la web no tiene su nombre ni su dibujo.
  - Comprobación, en la consola de Chrome con el servidor de desarrollo: `(await import('/src/lib/mine.check.ts')).default`.

### Misiones por colores en el mapa del mundo
- `questType` (`src/lib/atlas/data.ts`) da a cada misión **un** tipo: montura, mascota o juguete; evento; clase; mazmorra o banda; reputación. En ese orden, y los pasos anteriores a una montura o a una mazmorra cuentan como suyos. Quien da misiones de varios tipos sale partido en sus colores.
- Los colores (`QUEST_TINTS`, `src/lib/map/scene.ts`) se distinguen también con daltonismo: al cambiar uno, hay que volver a comprobar todos los pares. El tipo se lee además al pasar por encima y en la ficha.
- El addon no dice qué misiones de clase dan montura, salvo las épicas de paladín: están a mano en `CLASS_MOUNTS`.

### Datos ya generados
| Comando | Qué genera |
| --- | --- |
| `npm run atlas:art` | `public/atlas/art/<id de la instancia>{,-wide,-icon}.webp`: 37 ilustraciones en tres tamaños. Las descarga de wago.tools (versión del cliente en `BUILD`, `scripts/atlas/wago.py`) |
| `npm run atlas:maps` | `public/atlas/maps/<planta>.webp`: 77 plantas del addon. Ya salen derechas (el addon lo arregló en la 4.20), pero sus `.blp` están comprimidos: las 25 de mazmorras nuevas y bandas se quedan con la versión anterior, sacada de los `.tga`, que se ve algo mejor. Ejecutarlo solo si el addon cambia algún mapa |
| `npm run world:maps` | `public/world/<uiMapID>.webp`: 53 mapas de zona de 1002 × 668 |
| `npm run world:data` | `public/world/{kalimdor,eastern}.webp` y `src/data/world.json` (48 zonas con contorno y nivel, 38 entradas) |
| `npm run world:gather` | `public/world/nodes/<uiMapID>.json` (20.836 puntos), `src/data/gather.json` (50 zonas, 82 nodos, 97 objetos) e iconos |
| `npm run world:tiles` | `public/world/tiles/<z>/<x>_<y>.webp` (306 teselas de 510 px, 10 MB), `public/world/{places,served,towns}.json` y `src/data/world-map.json`. Lee `../Addons_WoW/AzerothMapsGPS` (o `ADDONS_DIR`) y no necesita el cliente. Va después de `world:maps` y `world:data` |
| `npm run rotations:extract` | `src/data/rotations/addon.json`: 27 rotaciones, 90 builds, árboles y cómo se juega cada rama |
| `npm run world:talents` | `src/data/talents/<CLASE>.json` (467 talentos) y `src/data/rotations/spells.json` (268 hechizos) |

- Los `world:*` leen el cliente instalado en el PC de Windows (`scripts/atlas/casc.py` y `db2.py`; `WOW_DIR`, por defecto `X:/Juegos/World of Warcraft`), sin red. En Windows se ejecutan con `python -I scripts/world/<fichero>.py`, porque `python3` no existe.
- `rotations:extract` va antes que `world:talents`, que lee su resultado.
- Los addons se leen de `../Addons_WoW` y no se tocan.
- **Formato de un talento:** `[hechizo, rangos, fila, columna, icono, nombre en, nombre es, texto en, texto es, índice del talento que exige o -1]`. En los textos, `{10|20|30}` es un valor por rango.
- **Puntos de recursos:** `{nodo: [x, y, x, y…]}` en décimas de %, de 0 a 1000.

### Empezado, sin usar todavía
- `src/lib/lua.ts`: lee un archivo SavedVariables sin ejecutar nada. Probado en Chrome con un ejemplo y cinco entradas rotas. Falta probarlo con archivos reales.

## Panel, seguridad y miniaturas (2026-12-28)

### Panel de control (`/admin/`)
| Pieza | Fichero |
| --- | --- |
| **Clics**: se elige página, de quién (todos, con cuenta, sin cuenta, un usuario o un visitante), pantalla y periodo. Pinta el calor sobre la página de verdad, encima de lo que se pulsó. Al lado, lo más pulsado, los clics en vano y lo que ya no se puede pintar | `src/pages/admin/clicks/`, `src/lib/clicks.ts` |
| El clic guarda el elemento y el punto dentro de él (`q`, `rx`, `ry`), no solo un punto de la pantalla: por eso cae en su sitio a cualquier ancho. Los de antes de esta fecha se buscan por su enlace y su texto | `src/components/Tracker.astro` |
| **Accesos**: cuentas que entran desde varios países o ciudades y todos los inicios de sesión, con búsqueda por nombre, IP, ciudad o país. Marca «país nuevo» y las IP que comparten varias cuentas | `src/pages/admin/logins/`, `src/lib/logins.ts` |
| **Usuarios**: lista con búsqueda, y una ficha por cuenta (`/admin/users/<id>/`) con sus lugares, IP, accesos y lo que se puede hacer con ella | `src/pages/admin/users/` |
| **Registro**: lo que hace el equipo en el panel (solo admin) | `src/pages/admin/log/`, `logStaff` en `src/lib/db.ts` |
| Resumen con comparación con el periodo anterior y avisos de la semana; Visitas con los mismos filtros que Clics | `src/pages/admin/index.astro`, `visits/` |

Un moderador ve Usuarios, Accesos, Comentarios, Reportes y Baneos, y nunca el correo, la IP ni los accesos del equipo.

### Seguridad
- **Verificación en dos pasos** (aplicación de códigos y 10 códigos de respaldo), en «Tu cuenta». Obligatoria para admin y moderador: sin ella el panel manda a activarla. Vale para todas las formas de entrar, también Google y Battle.net: `src/lib/second-factor.ts`. A los 10 códigos malos se bloquea 15 minutos.
- **Quien pierda el móvil** entra con un código de respaldo. Sin ellos, un admin se la quita desde su ficha (se avisa por correo). Si es el único admin, por SQL: ver `apps-coolify.md` en el repositorio `servidor`.
- **Sesiones** en «Tu cuenta»: últimos 5 accesos, «Ver más» y cerrar una sola. Tabla `login`, 12 meses.
- **Cabeceras** en todas las respuestas, también en las páginas estáticas: `server.mjs`, que es lo que arranca el `Dockerfile`. Si se añade un script de otra web, hay que ponerlo en su `content-security-policy` o el navegador lo bloqueará.
- Arreglado: el mapa de clics podía cargar otra web; un visitante podía romper el panel con datos inventados (`src/lib/event.ts`); un moderador podía saltarse sus límites llamando a `/api/auth/admin/*` (cerrado); se podía registrar el correo provisional de otro jugador de Battle.net; los accesos de Google y Battle.net se guardaban sin cifrar; las ciudades con acentos se guardaban mal (se corrigen solas al arrancar); aceptar las cookies dos veces contaba doble y rechazarlas no paraba hasta cambiar de página.
- La librería 3D externa lleva `integrity`: al cambiar de versión hay que cambiar también el hash (`BossTabs.astro`, `Collection.astro`).
- Sin hacer, a propósito: llaves de acceso (passkeys), correo al entrar desde un país nuevo, registro de intentos fallidos y CSP sin `unsafe-inline`.

**Comprobado en Chrome** el 2026-12-28, con cuentas inventadas y una base de datos en memoria: activar los dos pasos (QR, clave y respaldo), entrar con contraseña y con un Battle.net de mentira, código malo, bloqueo, código de respaldo gastado, cerrar una sesión suelta, límites del moderador (también con rutas disfrazadas) y todas las páginas del panel a 390, 820 y 1366 px. Compilación completa (69.013 páginas) servida con `server.mjs`: modelos 3D, vídeo, buscador, mapa y herramientas cargan con las cabeceras puestas, y un script de otra web se bloquea. **Sin probar:** una aplicación de códigos real, entrar con Google (usa el mismo camino que Battle.net), Safari y móviles reales.

### Miniaturas de los addons
`python3 scripts/covers.py` dibuja `public/covers/<id>.webp`: escena original del juego, luz del color de su calidad y el logotipo del addon. Un addon nuevo necesita su línea en `ART`.

### Guías y textos de los addons (2026-12-28)
- Las 48 guías (24 addons, es y en) se rehicieron desde los README de la **versión publicada**: las de la base de datos iban varias versiones por detrás. Instalación con las tres fuentes en todas, capturas guardadas en `public/images/addons/` y enlaces entre guías. El SQL está en `.cache/qa/import-guides-2026-12-28.sql`: deja lo anterior en `page_revision` y se para si alguna guía ha cambiado. Sustituye a los 42 borradores de `feat/guides-refresh`.
- Donde el README se queda corto, la guía va por delante: marcos de grupo y perfiles (Health Bar Text), addons que lee Azeroth AI, nombres oficiales de las mazmorras (HandyNotes).
- Azeroth Tic-Tac-Toe: la guía es la de la 1.09. El README ya cuenta la 2.00 (Azeroth Tavern Games, con damas): rehacerla cuando se publique, con el nombre, el repositorio y la carpeta nuevos.
- **Los textos cortos no se cambian aquí**: `npm run sync` los trae del catálogo del repositorio `Pirson-s-Addons/.github` (`ADDONS` y `ONE` en `scripts/build.mjs`), y la sincronización diaria pisa lo que se escriba en `addons.json`.

## Comunidad y personajes (decidido el 2026-12-28)

- **Rutas de farmeo** (`tools/routes`, `src/lib/farm.ts`): un usuario registrado publica la suya y sale **al momento**, con límite de 10 al día, botón de denunciar y ocultar desde el panel (`/admin/routes/`). Los demás la votan, la comentan y se la llevan al juego con Gather Radar. Se dibujan en el mapa o se graban en el juego. El código `GR1:` lo leen y escriben igual la web y `Core/Routes.lua` del addon: si cambia en un sitio, cambia en el otro.
- **Personajes** (`tools/characters`, solo los ve cada uno): se guardan con el resto de los datos del usuario (`ch` en `src/lib/mine.ts`). Llegan de tres sitios y se juntan: el código `PA1:` que hace el addon con `/pirson` (`src/lib/share.ts`), los archivos de `WTF`, y Battle.net (`/api/characters`). Enseñarlos a otros no está hecho.
- **Battle.net**: da nivel, clase y nivel de objeto. La API de WoW Forever no está documentada por Blizzard: según el hilo https://us.forums.blizzard.com/en/blizzard/t/wow-forever-api-what-works-so-far-plus-a-ts-client/60334, el espacio de nombres es `profile-forever-{región}`, los personajes salen desde el nivel 10 y al desconectarse, y no da las horas de juego. **Probado por Pirson con su cuenta el 2026-12-28: funciona**, y trajo 9 personajes, también los de nivel 1. Sin pedir aún profesiones ni equipo, que van aparte en esa API.
- **Addons**: la misma pieza (`Core/Share.lua`) dentro de cada uno, con la ventana de importar y exportar y la ficha del personaje. No es un addon nuevo. El original está en el handbook (`tools/share/`, con su README). De momento solo la lleva Gather Radar; al resto pasa cuando esté probada en el juego. Al ponerla en otro, comprobar que su archivo está en `FILES` (`src/lib/mine-read.ts`).

## Galería de capturas de los addons (2026-12-28)

`src/lib/gallery.ts` convierte las imágenes de «Capturas» de cada guía en una galería al compilar (`src/content.config.ts`); en el editor se siguen escribiendo como imágenes sueltas seguidas. `AddonHero.astro` pone los botones y la pantalla completa, que es la misma galería otra vez. Criterios, de Steam, Apple y los estudios de Baymard y Nielsen Norman: la captura entera y sin nada encima, la siguiente asomando, todas las miniaturas a la vista, nombre y posición siempre visibles y nada que se mueva solo.

## Falta, en este orden

1. **Azeroth AI** (`tools/azeroth-ai`) y **traductor** (`tools/translator`): el Lua de cada addon con wasmoon en el navegador, cargado solo al usarlo (unos 420 KB de JS y 270 KB de wasm). La fase de compilación del `Dockerfile` ya instala las devDependencies.
2. **Enlazar** cada guía de addon con su herramienta. Estudiar qué más se puede enseñar: reactivos (Profession Reagents), categorías de DR Tracker, emojis.
3. **Personaje principal y alters** (pedido por Pirson el 2026-12-28):
   - En «Mis personajes», elegir cuál es el principal; los demás son alters y se distinguen de un vistazo.
   - En todas las vistas con datos de los addons, decir de qué personaje son y poder cambiarlo. Con varios personajes, sale primero el principal.
   - Lo que hay hoy: las rotaciones (`rg.chars`) y las partidas y jefes (`dq`) van por «Nombre - Reino»; los personajes (`ch`), por `pcKey`, que en Forever no lleva reino: hay que casar las dos claves. Los nodos (`gr`) y el tres en raya (`tt`) no guardan de qué personaje son.
4. **Repaso final** en Chrome: EN y ES, varias anchuras, teclado, y la vista de perfil con sesión.

Al terminar cada herramienta: crear su página en `src/content/docs/{,es/}tools/<clave>.mdx` y quitar `soon` en `src/lib/tools.ts`.

### Detalles pendientes
- Personajes de Battle.net: 2 de los 9 de la prueba salieron sin raza. Lo más probable es que sean Cielonatos: la tabla `RACES` de `src/lib/blizzard.ts` solo tiene las 8 razas clásicas y falta saber con qué número da Blizzard la nueva (mirar `playable_race` en la respuesta de una cuenta real).
- Personajes de Battle.net: los textos dicen «desde el nivel 10» y la prueba trajo también los de nivel 1. Corregirlos en `Characters.tsx` y `Profile.astro`.
- Talentos: no se sabe a qué nivel se aprende cada hechizo del instructor, así que la rotación cuenta con todos los de nivel 60. Tampoco están los fondos de los árboles del juego. Las dos cosas habría que descargarlas de wago.tools.
- Tres en raya: hay casillas de 13 × 13 px en móvil.
- Los iconos 626003 (Golpe Sagrado) y 615099 (Maldición de los Elementos) no están en el cliente instalado: salen del servidor de Wowhead, como los de clase (`NOT_INSTALLED` en `src/lib/rotations/data.ts`). Si `world:talents` los encuentra algún día, gana el nuestro.
- 6 talentos salen sin descripción, porque usan fórmulas que `talents.py` no resuelve: Shifting Power, Riposte, Death Mark, Piercing Howl, Prayer of Mending y Demonic Brand.
- `public/world/1414.webp` y `1415.webp` (continentes enteros, 157 KB cada uno) no los usa ninguna página, tampoco el mapa: se pueden borrar.
- Azeroth AI no tiene descarga directa: su repositorio es privado.

## Comprobado el 2026-12-28

- **Galería de los addons**, en Chrome con el servidor de desarrollo: las 22 guías en español a 360 y 1500 px y en inglés a 820 px, sin capturas cortadas, deformadas ni rotas y sin desbordes. Botones, miniaturas, deslizar, dar la vuelta, pantalla completa (también con el móvil tumbado), teclado, movimiento reducido y sin errores de consola. **Sin hacer:** Safari, Firefox y móviles reales. Las miniaturas usan la imagen grande.
- **«Ver solo esto» del mapa**: mientras se ve un solo recurso, el mapa lleva siempre a la vista «Solo X · Ver todo», y el botón de la ficha y el del panel también vuelven. Probado en Chrome a 360, 820 y 1920 px, en español e inglés.
- **Atlas con la organización de la 5.0**, en Chrome con el servidor de desarrollo: 24 páginas tipo en español a 360, 820, 1130, 1440 y 1900 px, y las secciones en los otros nueve idiomas a 360 y 1130 px (320 cargas). Sin desbordes, errores de script ni textos sin traducir. Probados el nivel, las facciones, las tarjetas y la lista, los filtros de misiones y de botín, los favoritos, las partidas con datos de mentira, las flechas de Inicio y los marcapáginas con teclado. Compilación reducida en una copia (1.122 páginas: todas las secciones en los 10 idiomas y una muestra del resto), servida con las cabeceras de producción: mismas medidas que en desarrollo. Compilación completa (69.005 páginas) sin enlaces rotos y publicado el mismo día (`cbe0d9d`). **Sin hacer:** Safari, Firefox y móviles reales.
- **Rutas de farmeo y personajes**, en Chrome con el servidor de desarrollo, cuentas inventadas y una base de datos en memoria. Rutas: dibujar, quitar paradas, publicar, votar, comentar, denunciar, borrar la propia, límites y errores, y ocultar desde el panel; a 360 y 1440 px. Personajes: pegar un código hecho por el propio módulo del addon, guardarlo en la cuenta, ordenar, filtrar, borrar, y Battle.net sin conectar, caído y con una respuesta inventada; a 360 y 1440 px, en español e inglés. Compilación completa (69.012 páginas) sin enlaces rotos. **Sin probar:** un código hecho en el juego de verdad.
- Atlas con los datos de Dungeon Quest Atlas 5.01: 1.759 misiones, 957 lugares, 55 reputaciones, 301 cadenas y 278 jefes, 276 con modelo. Nombres en los 10 idiomas pedidos a Wowhead desde Chrome: ninguna misión ni PNJ sin nombre. Seis objetos siguen en inglés en portugués, porque Wowhead no responde por ellos.
- Páginas del atlas sin errores ni textos sin traducir (claves, `undefined`, `%s`): en español, todas las misiones y cadenas (2.035 páginas) y un tercio de los objetos (1.710); en los otros nueve idiomas, 446 páginas de mazmorras, jefes, reputaciones y secciones (en francés e italiano, sobre la web compilada), y en ruso 1.382. Quedan sin pasar 1.099 páginas rusas.
- En Chrome, 128 páginas tipo de la web y del atlas en español, alemán y ruso, de 360 a 1440 px (las españolas, hasta 3440), y 210 en los otros siete idiomas a 360, 1130 y 3440 px: sin desbordes ni errores de consola.
- Márgenes a 1440 px: logotipo y migas en x = 123, pie de 123 a 1371 y título de 48 px en todas, salvo portada (62 px) y mapa (27 px), a propósito.
- Menú lateral abierto, menús de idioma, redes y copiar, «Ir a…», búsqueda, marcas del mapa del mundo, pestañas y enlaces directos de una mazmorra.
- Compilación completa en una copia, sin base de datos: 68.965 páginas, 3,8 GB. Repetida con la memoria y los núcleos que le quedan a la VM del servidor (3,1 GB, 4 núcleos): **moría** al hacer el índice de búsqueda y tardaba minutos en el sitemap. Arreglado en `package.json` (Pagefind después de Astro y solo en las carpetas de guías, blog y herramientas) y en `astro.config.mjs` (sitemap propio, sin buscar traducciones: cada página ya las enlaza). Ahora compila en 4 min 28 s con 2,2 GB como mucho, con el mismo índice (55 páginas más las guías) y las 68.965 páginas revisadas: sin enlaces rotos ni textos mal escritos.
- Espacio en el servidor, mirado ese día: la VM tiene 76 GB libres de 99 y `local-lvm` 88 GB. La web necesita unos 5 GB, y como mucho unos 50 mientras compila. Cabe.
- Para publicar: al fusionar con `main` solo choca `src/data/addons.json` (se rehace con `npm run sync`). No hay cambios de base de datos ni variables nuevas, pero en producción **faltan las de Discord**: hasta ponerlas, los formularios no envían.
- Formularios de bugs e ideas: hasta 4 capturas de 10 MB (elegidas, arrastradas o pegadas con Ctrl+V), que el servidor convierte a WebP sin datos de la cámara (`src/lib/shots.ts`) y van adjuntas a la publicación de Discord; no se guardan en la web. «Versión del addon» es una lista con todas las versiones publicadas en GitHub (`/api/versions`, guardadas una hora). Probado en Chrome y en una compilación reducida con las cabeceras de producción, siempre contra un Discord y una base de datos de mentira. **El bot necesita el permiso «Adjuntar archivos» en los dos foros.**

## Comprobado el 2026-12-24

- Repaso de armonía, en Chrome y en español: cuenta, portada, herramientas, talentos, rotaciones, tres en raya, addons, una guía, instalar, blog, 404 y las vistas del atlas, a 390 px; las principales también a 820, 1130 y 1700 px. Lo que falta está en «Por dónde seguir».
- Atlas y navegación, en Chrome: las vistas nuevas en español a lo ancho y a 390 px; una banda en inglés, alemán y coreano; el buscador con teclado dentro y fuera del atlas. Los 325 jefes tienen modelo 3D y retrato.
- `npm run build` en una copia sin base de datos (hay que quitar en ella el `throw` de `src/content.config.ts`, y su `node_modules` no puede ser un enlace simbólico): 66.251 páginas en 4 minutos. Ocupa 3,7 GB (antes 2,2), porque cada página del atlas lleva ahora la cabecera y el menú de la web: 39 KB, 10 KB comprimida. Mirar si cabe en el servidor antes de publicar. Todas las imágenes y modelos nuestros que piden las páginas en español existen. Sin enlaces rotos: los únicos destinos que faltan son la guía de Profession Reagents, que solo está en la base de datos, y las rutas del servidor (cuenta, panel y `/download/`), que no se compilan.
- Addons actualizados con `git pull` y datos del atlas sacados de Dungeon Quest Atlas 4.19: 1.674 misiones, 933 sitios, 55 reputaciones (ahora agrupadas), mapas de las bandas Cima Hyjal y Cavernas del Túmulo.
- Mapa en Chrome: ratón, rueda, teclado, búsqueda, ruta, fichas, marcas, copia (y copia denegada), fallo de red con reintento, EN y ES, 320 a 3440 px sin desbordes.
- `atlas:check`, `rotations:check`, `ttt:check` y los `*.test.ts`, correctos. En el PC de Linux los addons están en `..`: `RG_DIR=../RotationGuide TTT_DIR=../AzerothTicTacToe`.
- Talentos y rotaciones en Chrome: las 36 páginas de clase responden; ratón, teclado, regla, guardar, copiar, abrir y muñeco; 360, 390, 820, 1100 y 3440 px sin desbordes.
- **Sin probar:** móviles reales y Safari (el pellizco solo está escrito).

## Comprobado el 2026-12-23

- En Chrome: portada (ratón, teclado y globo del mapa), `/addons/`, `/tools/`, rotaciones, tres en raya, instalar, una guía y 404. Sin desbordes a 320, 360, 414, 768, 1024, 1280 y 1920 px.
- `npm run build` correcto. Sobre lo compilado, los 57 enlaces internos de la portada en inglés responden.
- Sin probar: una partida completa de tres en raya, importar un código, móviles reales y Safari.

## Decisiones que faltan (Pirson)

- La portada y el mapa de Azeroth usan datos de AzerothMapsGPS, addon sin publicar. **Ya está en la web publicada**: ¿se queda? La imagen unida viene de OpenMap, de jigrobbulus (acreditado en el mapa); su arte es de Blizzard.
- Dungeon Quest Atlas lleva tarjetas dibujadas por nosotros «de momento». Podría usar las pantallas de carga del juego por su `FileDataID`, sin empaquetar nada (Dalaran es la 7963775).
- Mantener «Pirson's Addons» como nombre de la web ahora que es más que addons.
- RotationGuide: Iron Will (12962) tiene 5 rangos en el addon y 3 en el cliente.
- RotationGuide: un enlace de Wowhead mal formado (un talento más allá del final de su árbol) da error de Lua en `Core/Builds.lua:195` en vez de rechazarse. La web sí lo rechaza.
- RotationGuide: la build «Banda» de druida Equilibrio gasta 44 de los 51 puntos.

## Entorno de pruebas local

Sin base de datos también arranca: `DATABASE_URL= npx astro dev`. Las guías, el blog y la sesión no salen, y `/api/*` da 500, lo que hace que la página se recargue en bucle: hay que responder `null` a `/api/*` con un proxy delante, y no abrir nunca el puerto del servidor de Astro directamente: basta una pestaña para que se recarguen todas.

El proxy, en un fichero suelto (`node proxy.mjs`), con `DATABASE_URL= npx astro dev --port 4331 --host 127.0.0.1` detrás. La web se abre en `http://127.0.0.1:4321`:

```js
import http from 'node:http';
http.createServer((q, r) => {
	if (q.url.startsWith('/api/')) return q.resume(), r.writeHead(200, { 'content-type': 'application/json' }).end('null');
	const p = http.request({ host: '127.0.0.1', port: 4331, path: q.url, method: q.method, headers: { ...q.headers, host: '127.0.0.1:4331' } }, (s) => (r.writeHead(s.statusCode, s.headers), s.pipe(r)));
	p.on('error', () => r.headersSent ? r.destroy() : r.writeHead(502).end('astro dev is down'));
	q.pipe(p);
}).listen(4321, '127.0.0.1');
```

Para ver también las guías, el blog y las páginas de cuenta sin base de datos, en una copia aparte del repositorio (con su propio `node_modules`): `git checkout aff1c46^ -- src/content/docs/{,es/}{addons,blog}` trae los textos de antes de pasarlos a la base de datos (sin pisar `addons/index.mdx`), y `src/middleware.ts` se cambia por uno que pone en `ctx.locals.session` un usuario inventado.

### Con base de datos en memoria

Copia en `.cache/qa/` (ignorada por git, solo en el PC de Windows). Usa una base de datos en memoria: nunca la de producción.

1. En `.cache/qa/`, `npm install` una vez y `node devdb.mjs "<ruta absoluta de .cache/qa>"` (PostgreSQL en `127.0.0.1:55433`, con las guías).
2. `. .cache/qa/env.sh` y `npx astro dev --port 4321`.
3. Medidor de anchuras: copiar `__qa.html` a `public/`, abrir `http://localhost:4321/__qa.html?u=/es/&w=390,768,1280` y borrarlo de `public/` al acabar. `sink.mjs` (puerto 4399) recoge los informes.
4. Vistas con sesión: tablas de Better Auth, registrar las tres cuentas de prueba y después `seed.cjs`.
