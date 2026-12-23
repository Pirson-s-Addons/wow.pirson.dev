# Roadmap: cuentas y herramientas de jugador

> **2026-12-23:** el rediseño cambia el orden y parte de los puntos 1, 2, 4, 5 y 6. Estado al día, detalle y siguiente paso: [REDISENO.md](REDISENO.md).

Plan acordado el 2026-12-03. Estado revisado el 2026-12-17: la web ya está en el servidor propio (Coolify) con cuentas, y lo pendiente de cada punto está en su sección.

## Índice

| # | Funcionalidad | Necesita servidor + BD | Depende de | Estado |
|---|---|---|---|---|
| 0 | Infraestructura | — | — | Hecho, salvo copias fuera de casa |
| 1 | Azeroth Tic-Tac-Toe en la web | No | — | En la rama `feat/redesign`, en `/tools/tic-tac-toe/`, sin publicar |
| 2 | Editor de rotaciones → Rotation Guide | No (sí para guardarlas) | — | En la rama `feat/redesign`, en `/tools/rotations/`, sin publicar |
| 3 | Cuentas: email + Battle.net, perfil e importación | Sí | Servidor propio | Cuentas y perfil hechos; faltan personajes e importación |
| 4 | Mapa de recursos de Gather Radar + rutas | No (sí para guardar) | — | Datos y mapas generados; falta la página |
| 5 | Calculadora de talentos | No (sí para guardar builds) | — | Datos generados; falta la página |
| 6 | Chatbot Azeroth AI | No | — | Sin empezar |
| 7 | Contenido y comunidad (fuera del plan original) | Sí | 3 | Publicado el 2026-12-17; falta configurarlo y probarlo |

Las ramas de los puntos 1 y 2 son de antes de pasar las guías a la base de datos: al fusionarlas, sus páginas `tools/*.mdx` siguen siendo ficheros, pero hay que revisar que no choquen con los cambios posteriores.

---

## 0. Infraestructura (antes del punto 3)

**Estado:** hecho. `@astrojs/node` en modo `standalone` en Coolify, detrás de Cloudflare Tunnel y Traefik; PostgreSQL en el LXC 201 (con `pg` directamente, sin Kysely); correo con Resend desde `no-reply@pirson.dev`; Turnstile en el registro y en la recuperación de contraseña; banner de cookies, política de privacidad y botón para borrar la cuenta. **Falta:** `pg_dump` diario fuera de casa (más urgente desde que las guías viven en la BD) y un botón para exportar los datos de la cuenta.

Plan original:

- **Adaptador:** cambiar `@astrojs/vercel` por `@astrojs/node` en modo `standalone`, detrás de un proxy inverso (Caddy o Nginx con HTTPS). Las páginas siguen siendo estáticas; solo `/api/*` y las páginas de cuenta usan `prerender = false`.
- **Base de datos:** PostgreSQL en el servidor. Para las consultas usar Kysely, que también es lo que usa Better Auth por debajo, así no se añade otro ORM.
- **Correo:** un SMTP transaccional (Resend, Brevo o similar) para verificar el email y recuperar la contraseña.
- **Secretos (`.env`, nunca en el repo):** `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BNET_CLIENT_ID`, `BNET_CLIENT_SECRET`, `SMTP_*`, `TURNSTILE_SECRET`.
- **Copias de seguridad:** `pg_dump` diario fuera del servidor.
- **Legal (RGPD):** política de privacidad, banner de cookies (ya previsto para los anuncios), y botones para borrar la cuenta y exportar los datos.

## 1. Azeroth Tic-Tac-Toe

**Estado:** hecho en la rama `feat/tools-tictactoe` (sección Herramientas), sin fusionar.

- La IA del addon (`AzerothTicTacToe/Core/AI.lua`) es un minimax con poda alfa-beta, heurística, desempate aleatorio y errores deliberados (`MISTAKE`). También soporta la variante en la que se mueven las fichas.
- **Cómo hacerlo:** ejecutar el mismo `AI.lua` en el navegador con **wasmoon** (ya está en el proyecto para `atlas:extract`). Así el rival se comporta exactamente igual que en el juego. Si wasmoon resulta pesado para una página (~400 KB), la alternativa es portarlo a TypeScript y mantener un test que compare jugadas con el Lua.
- Una isla de React en una página estática, con el aviso "Juégalo en el juego" y la descarga.
- Pendiente: revisar `Options.lua`, que podría tener niveles de dificultad.

## 2. Editor de rotaciones (Rotation Guide)

**Estado:** hecho en la rama `feat/tools-rotations` (EN/ES, código de compartir comprobado contra el Lua del addon), sin fusionar. Falta guardarlas con cuenta.

- El formato ya existe y es texto plano: `RG1:<clase>:<spec>:<nombre>:<regla>;<regla>…`. Cada regla es `spellID,clave=valor,…`, con las claves ordenadas, `y`/`n` para los booleanos y `/` entre los elementos de una lista (`RotationGuide/Core/Custom.lua:61-76`).
- **Cómo hacerlo:**
  1. Un script `npm run rotations:extract` que lea `RotationGuide/Data/*.lua` con wasmoon (igual que `atlas:extract`) y genere un JSON con las rotaciones por defecto y los hechizos de cada clase.
  2. Un editor visual: elegir clase y spec, añadir o reordenar reglas arrastrando, y marcar condiciones (`ooc`, `elite`, `missing`, `has`, `lowMana`, `group`, `ifUnknown`, `on`).
  3. Encode y decode en TypeScript, copiando las validaciones del decoder del addon (errores `empty`, `long`, `format`, `many`, `rule`). Hay que testearlo contra cadenas reales exportadas desde el juego.
  4. Importar: pegar una cadena `RG1:` del juego y editarla en la web.
- Con cuenta (punto 3): guardar rotaciones, compartirlas por URL y votarlas.

## 3. Cuentas (Better Auth)

**Estado:** hecho: email + contraseña con verificación y recuperación, Google y Battle.net (vinculables a una misma cuenta), perfil con foto (subida, de Google o del personaje de Battle.net), BattleTag, roles `user` / `moderator` / `admin` y baneos. Battle.net usa un email sustituto (`…@battlenet.invalid`) que el usuario cambia por el real en su perfil. **Falta:** la tabla `character`, los personajes por la API y la importación `PWX1:` (sección *Personajes*).

### Formas de entrar
- **Email + contraseña** con verificación de email, recuperación de contraseña y captcha (Cloudflare Turnstile).
- **Battle.net** con OAuth2 (scopes `openid wow.profile`).
- Se pueden vincular más tarde: una cuenta creada con email puede conectar Battle.net desde el perfil. Discord y Google se pueden añadir después con el mismo mecanismo.

### Better Auth
```ts
// src/lib/auth.ts
import { betterAuth } from 'better-auth';
import { genericOAuth, captcha } from 'better-auth/plugins';

export const auth = betterAuth({
  database: pool, // pg Pool
  emailAndPassword: { enabled: true, requireEmailVerification: true, sendResetPassword },
  emailVerification: { sendVerificationEmail },
  account: { accountLinking: { enabled: true, trustedProviders: ['battlenet'] } },
  plugins: [
    captcha({ provider: 'cloudflare-turnstile', secretKey: process.env.TURNSTILE_SECRET }),
    genericOAuth({ config: [{
      providerId: 'battlenet',
      clientId: process.env.BNET_CLIENT_ID, clientSecret: process.env.BNET_CLIENT_SECRET,
      authorizationUrl: 'https://oauth.battle.net/authorize',
      tokenUrl: 'https://oauth.battle.net/token',
      userInfoUrl: 'https://oauth.battle.net/userinfo',
      scopes: ['openid', 'wow.profile'],
    }] }),
  ],
});
```
- Ruta: `src/pages/api/auth/[...all].ts` → `export const ALL = ({ request }) => auth.handler(request)`.
- Sesión en las páginas: un middleware que llama a `auth.api.getSession({ headers })`.
- Tablas: `npx @better-auth/cli migrate` crea `user`, `account`, `session` y `verification`.
- **Battle.net no da el email.** Better Auth exige uno, así que hay dos opciones: pedirlo en el primer login, o crear un email sustituto (`<id>@battlenet.invalid`) y dejar que el usuario ponga el real después. Hay que verificar en la documentación cómo lo resuelve `mapProfileToUser`.
- Pendiente de verificar en la documentación oficial: si Better Auth trae ya un proveedor de Battle.net, y los nombres exactos de las opciones y los plugins.

### Blizzard
- Registrar un cliente en develop.battle.net con estas redirect URI: `https://wow.pirson.dev/api/auth/oauth2/callback/battlenet` y la de localhost.

### Personajes
Hay una tabla propia `character` con estas columnas: `user_id`, `region`, `slug` (`nombre-apellido`), `class`, `level`, `data` (jsonb), `source` (`api` | `import`), `updated_at`. La clave única es (`region`, `slug`). Un personaje que ya existe se actualiza en vez de duplicarse.

- **Desde la API (cuentas con Battle.net):**
  - `GET {region}.api.blizzard.com/profile/user/wow?namespace=profile-forever-{region}` con el token del usuario.
  - Después, por personaje: `/profile/wow/character/{nombre-apellido}/…` para `equipment`, `specializations`, `professions`, `quests/completed`, `reputations`, `achievements`, `encounters`, `collections` y `character-media`.
  - No hay documentación oficial. Los personajes aparecen a partir del nivel 10 y después de cerrar sesión. El jugador tiene que activar *Privacidad → Sitios y aplicaciones de la comunidad*. En EU hay casos de 404 en todos los endpoints de personaje.
  - Botón "Actualizar" con caché de unos 30 minutos.
- **Por importación (cualquier cuenta, y alternativa para los casos que fallan):**
  - Un addon (Azeroth AI, o uno pequeño solo para esto) genera una cadena `PWX1:` con los datos del personaje. Puede ser JSON comprimido con LibDeflate y codificado para imprimir.
  - En la web hay una página `/cuenta/importar` donde se pega.
  - La cadena incluye lo que la API no da: rutas de Gather Radar, rotaciones y misiones del Atlas.
  - Validar en el servidor: tamaño máximo, esquema y versión.

## 4. Mapa de recursos (Gather Radar)

- Los datos ya existen y se leen sin el juego: `GatherRadar/Data/Import{Ore,Herb,Fish,Treasure}.lua`, con el formato `[uiMapID][coord] = nodeID`. Las coordenadas están empaquetadas al estilo GatherMate2: `XXXXYYYY00` → x, y. Son unos 27.000 puntos, con los nombres por idioma en `NodeNames.lua`.
- **Cómo hacerlo:**
  1. Un script `npm run gather:extract` que pase los datos a JSON, uno por zona.
  2. Mapas: reutilizar el pipeline de `atlas:maps` (teselas del cliente de wago.tools) para los mapas de zona. Para un mapa mundial de verdad hacen falta las transformaciones zona→continente (tabla `UiMapAssignment`).
  3. Visor con Leaflet en modo `CRS.Simple`: capas por tipo (minerales, hierbas, peces, tesoros), filtros por recurso y agrupación de puntos.
  4. Rutas (con cuenta): hacer clic en puntos para crear una ruta ordenada, guardarla y exportarla al juego. Si Gather Radar no tiene rutas, hay que añadirlas al addon (o exportarlas en formato TomTom `/way`).
- **No es "en vivo":** se muestran todos los sitios donde un recurso *puede* aparecer, no si está ahí ahora mismo. Hay que decirlo claramente en la web. Gather Radar comparte nodos con el grupo por mensajes de addon, pero eso no sale del juego.

## 5. Calculadora de talentos

- Un selector de versión (Forever, Retail…) que cambia de calculadora: cada versión tiene un sistema distinto (árboles clásicos o los árboles actuales).
- Datos: las tablas DB2 de wago.tools para cada build (`Talent`, `TalentTab`, `SpellName` y descripciones en las versiones clásicas; `TraitTree*` en Retail), extraídas con un script igual que el del Atlas.
- La URL guarda el build (sirve para compartirlo). El texto de exportación debe ser compatible con el juego si existe.
- Con cuenta: guardar builds e importar el de un personaje (`/specializations` de la API).
- Pendiente: comprobar qué sistema de talentos usa Forever (interfaz 16001) y si `RotationGuide/Data/Talents.lua` sirve como base.

## 6. Chatbot Azeroth AI

- El addon **no usa ningún LLM**: normaliza la pregunta, puntúa intenciones y responde con plantillas (`AzerothAI/Core/Brain.lua`, con los datos en `Data/Lexicon.lua`, `Dungeons.lua` y `Zones.lua`). `Brain.lua` no llama a la API del juego.
- **Cómo hacerlo:** ejecutar el mismo `Brain.lua` y sus datos con **wasmoon** en el navegador. Las respuestas son idénticas a las del juego, no cuesta nada por mensaje y no hay riesgo de abuso.
- El contexto del jugador, que en el juego sale de `Core/Sources.lua` (posición, misiones, addons), en la web sale del personaje importado o de la API (nivel, clase, misiones completadas). Hay que escribir un `Sources` web con la misma interfaz.
- Las preguntas que dependen del juego en vivo (posición, objetivos activos) se responden con "úsalo en el juego" y el enlace de descarga.
- Opcional más adelante: un LLM como respaldo para preguntas que el addon no reconoce. Tiene coste por mensaje, así que haría falta login, límite por usuario y deja de ser "igual que el addon".

## 7. Contenido y comunidad (2026-12-17, fuera del plan original)

- **Editor de contenido** en `/admin/content/`: las guías de addons y los posts del blog pasan de ficheros `.md` a la BD (tabla `page`). Editor Markdown con barra de formato, vista previa en directo y subida de imágenes; "Publicar" recompila la web con la API de Coolify. "Edit page" abre el editor, solo para el admin. Keystatic eliminado.
- **Moderadores**: ven usuarios, baneos, comentarios y reportes; no ven métricas ni contenido.
- **Comentarios** en los posts del blog para usuarios con sesión.
- **Reportar un bug / sugerir una idea** al final de cada guía, con la plantilla del foro de Discord: avisa de posts parecidos mientras se escribe el título, crea el post en el foro con sus etiquetas, envía un correo al usuario y otro cuando se pone una etiqueta de estado.
- **Falta:** poner en Coolify `COOLIFY_API_TOKEN` y el bot de Discord (`DISCORD_BOT_TOKEN`, `DISCORD_BUGS_CHANNEL`, `DISCORD_IDEAS_CHANNEL`), probarlo todo con la cuenta de admin, y decidir qué hacer con la rama `feat/guides-refresh` (42 guías editadas como `.md`, que ya no existen). Lista detallada: `docs/pendientes.md` del repo `servidor`.

---

## Orden de trabajo

1. ~~Migración al servidor propio~~ (hecho; faltan las copias fuera de casa).
2. ~~Cuentas con Better Auth~~ (hecho) y ~~contenido y comunidad~~ (publicado; falta configurarlo y probarlo).
3. Fusionar Tic-Tac-Toe y el editor de rotaciones.
4. Personajes por la API e importación.
5. Chatbot Azeroth AI (reutiliza wasmoon, como el punto 1).
6. Mapa de recursos y rutas.
7. Calculadora de talentos.

## Preguntas abiertas
- ~~Email para las cuentas de Battle.net~~: resuelto con un sustituto que el usuario cambia en su perfil.
- Qué addon genera la cadena de importación del personaje: Azeroth AI o uno nuevo.
- Rutas en Gather Radar: añadirlas al addon o exportar a TomTom.
- ~~Sistema de talentos de WoW Forever~~: árboles clásicos de 3 ramas y 51 puntos, guardados en las tablas `Trait*` del cliente (la tabla `Talent` es la antigua y no vale).
