# Azeroth Tic-Tac-Toe: historial web + importación del juego

Forma parte del punto 1 de `docs/ROADMAP.md`.

## Ahora (versión provisional, sin servidor)
- Página: `/tools/tic-tac-toe/` y `/es/herramientas/tres-en-raya/` (`src/components/TicTacToe.tsx`).
- Rival: `src/lib/tictactoe/ai.ts`, una adaptación línea a línea de `AzerothTicTacToe/Core/AI.lua`. `npm run ttt:check` comprueba que, en cientos de posiciones, elige las mismas jugadas que el Lua original (ejecutado con wasmoon), y además prueba el importador. No cargamos wasmoon en el navegador porque pesa unos 420 KB de JS más 270 KB de wasm, frente a ~3 KB de la adaptación.
- Historial: `localStorage['att-history']` guarda una lista de `{ date: 'YYYY-MM-DD HH:MM', rival, result: 'W'|'L'|'D', gold (cobre), source: 'web'|'game', character? }`.

## Código de exportación (`/ttt export` en el juego)
```
ATT1:<personaje>:<AAAAMMDDhhmm>,<W|L|D>,<cobre>,<rival>;<siguiente partida>…
```
- Lo genera `Core/Export.lua` del addon (rama `feat/web-export`) a partir de `ATT_Data.history`, que guarda todas las partidas contra jugadores y contra la IA. No incluye las partidas caducadas (`X`).
- Los nombres se limpian de `, ; :`.
- La web lo valida en `src/lib/tictactoe/history.ts`:
  - errores posibles: `empty`, `long` (más de 200.000 caracteres), `format`, `record`
  - cada partida tiene una fecha real, `W`/`L`/`D`, el oro como número y un rival de 1 a 48 caracteres
- Al importar se suma **sin duplicar**: se cuenta cuántas veces aparece cada partida idéntica (personaje, fecha, rival, resultado y oro). Si se vuelve a pegar el mismo código, no se añade nada, y dos partidas reales con el mismo minuto se conservan las dos.

## Con servidor (después de las cuentas, punto 3)
- Tabla `ttt_game`: `id`, `user_id`, `character` (puede ser null en las partidas web), `played_at` (timestamp), `rival`, `result` (`W`/`L`/`D`), `gold` (bigint, cobre), `source` (`web`/`game`) y `created_at`. Hace falta un índice sobre (`user_id`, `played_at`).
- `POST /api/ttt/import` con `{ code }`: aplica en el servidor el mismo `parse()` y el mismo `merge()` (el código está en `src/lib` y lo comparten la web y el servidor) y responde cuántas partidas se han añadido.
- `POST /api/ttt/game` para las partidas web: el servidor no se fía del resultado que envía el cliente. Este historial es solo para el jugador; si algún día hay un ranking público, la partida web tendría que jugarse o validarse en el servidor.
- Al iniciar sesión por primera vez, se suben las partidas de `localStorage` y se vacía.
- `GET /api/ttt/history` devuelve las partidas, paginadas.
