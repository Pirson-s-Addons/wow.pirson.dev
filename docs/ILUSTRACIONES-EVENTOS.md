# Textos para las ilustraciones de los 9 eventos

Los eventos son lo único del atlas sin arte grande en el juego. Cada imagen se pide con **su escena + el estilo común** (en inglés, que es como mejor responden las IA de imágenes). El décimo, el saco de dormir, ya tiene la suya.

- **Tamaño:** 2,5:1, como mínimo 1600 × 640 px. Si la herramienta no da ese formato, la más ancha que tenga y se recorta: lo importante, en la franja central.
- **Nombre del archivo:** la clave del evento, por ejemplo `WINTER.png`. Al recibirlas se guardan en `public/atlas/art/<CLAVE>.webp` (640 px) y `<CLAVE>-wide.webp` (1600 px), y se enseñan en `EventPage.astro`; la lista de eventos (`Events.astro`) y la de Inicio (`Start.astro`) llevan el icono del calendario.

## Estilo común

Se pega detrás de cada escena:

> Fantasy game loading screen illustration, hand-drawn ink linework with fine cross-hatching over loose watercolor wash, slightly rough parchment grain, chunky stylized high-fantasy shapes. A single dominant hue across the whole picture, with one small warm light source as the only accent. Dark vignette at the edges; the lower left corner is the darkest and emptiest area, with no detail there. Wide cinematic composition, aspect ratio 2.5:1, subject right of center, deep background. No text, no letters, no logo, no frame, no border, no watermark.

## Escenas

| Clave | Evento | Tono | Escena |
| --- | --- | --- | --- |
| `WINTER` | Festival de Invierno | Azul hielo | A snowbound dwarven mountain city gate at night, a huge decorated fir tree with glowing baubles in front of it, wrapped presents piled in the snow, smoke rising from stone chimneys. Dominant hue: icy blue; accent: warm golden lights on the tree. |
| `DARKMOON` | Feria de la Luna Negra | Violeta | A sinister travelling carnival at dusk seen from a low hill: striped pointed tents, crooked banners, a big wooden gate with a carved eye, a low full moon behind the main tent, tiny silhouettes of visitors on the path. Dominant hue: deep violet; accent: lantern orange. |
| `NEWYEAR` | Espectáculo de Fuegos artificiales | Azul noche | Fireworks bursting over a walled harbor city at midnight, their reflection broken on the water, small silhouettes watching from a stone pier on the right. Dominant hue: midnight blue; accent: gold sparks. |
| `LUNAR` | Festival Lunar | Plata azulada | A moonlit glade with an ancient stone moonwell, paper lanterns hanging from giant twisted trees, a tall hooded night elf elder in silhouette raising a staff, a beam of moonlight falling on the water. Dominant hue: silvery blue; accent: soft red lanterns. |
| `LOVE` | Amor en el aire | Rosa | A canal bridge in an old stone city at sunset, garlands of roses along the railing, a flower cart loaded with bouquets and perfume bottles, petals carried by the wind. Dominant hue: dusty rose; accent: warm candle light in a window. |
| `CHILDREN` | Semana de los Niños | Verde claro | A human orphan and an orc orphan, fully clothed in simple tunics, seen from behind as they run along a grassy hilltop flying a dragon-shaped kite, a distant castle and a distant spiked fortress on the horizon. Dominant hue: fresh meadow green; accent: the bright kite. |
| `MIDSUMMER` | Festival de Fuego del Solsticio de Verano | Rojo ascua | A towering ritual bonfire on a hill at night, ribbon poles around it, silhouettes of dancers and a fire juggler, sparks rising to the stars, smaller bonfires on far away hills. Dominant hue: ember red; accent: the white-hot heart of the fire. |
| `HARVEST` | Festival de la Cosecha | Ocre | A long wooden banquet table at the edge of golden wheat fields, laden with bread, pumpkins, roast and mugs, a stone memorial with offerings behind it, a windmill in the haze. Dominant hue: ochre gold; accent: low evening sun. |
| `HALLOWS` | Halloween | Verde ponzoña | A giant burning straw figure in front of a ruined gothic village at night, carved pumpkins on broken fences, bats, a headless horseman in silhouette on the hill. Dominant hue: poison green; accent: orange fire inside the pumpkins. |
