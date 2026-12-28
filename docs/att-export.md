# Azeroth Tic-Tac-Toe: historial web + importación del juego

Forma parte del punto 1 de `docs/ROADMAP.md`.

## La página
- Página: `/tools/tic-tac-toe/` y `/es/tools/tic-tac-toe/` (`src/components/tools/TicTacToe.tsx`).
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
- Al importar se suma **sin duplicar**: se cuenta cuántas veces aparece cada partida idéntica (fecha, rival, resultado y oro; el personaje no, porque el archivo del addon no lo dice). Si se vuelve a pegar el mismo código, no se añade nada, y dos partidas reales con el mismo minuto se conservan las dos.

## Con cuenta
El historial viaja con el resto de datos del jugador: `src/lib/mine.ts`, `/api/data` y la tabla `game_data` (ver «Importar tus datos» en `docs/REDISENO.md`). También entra desde el archivo del addon, en `/tools/import/`. Es solo para el jugador: si algún día hay un ranking público, el servidor no puede fiarse del resultado que envía el navegador.
