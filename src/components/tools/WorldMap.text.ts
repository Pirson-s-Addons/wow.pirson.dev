// The world map's words, and the professions its trainers teach.
export type Lang = 'en' | 'es';
const en = {
	map: 'Map of Azeroth', keys: 'Arrow keys move the map, plus and minus zoom, Enter opens what is in the middle. The panel has the same things as lists.',
	panel: 'What the map shows', about: 'About this spot', search: 'Zone, ore, herb, dungeon, town…', nothing: 'Nothing with that name', zone: 'Zone', place: 'Place',
	come: 'Zoom in, or tap a zone, to see what is there.', level: 'Level', found: (n: number) => `${n} ${n === 1 ? 'spot' : 'spots'} to gather`, none: 'No resources are known here.',
	more: 'Filters', less: 'Close', close: 'Close', failed: 'Part of the map could not be loaded. It will be tried again; if it goes on, reload the page.',
	yourLevel: 'Your level', levelWhy: 'Put it in and the map marks the zones that suit you and the quests you can take.', faction: 'Faction', sides: { B: 'Both', A: 'Alliance', H: 'Horde' },
	see: 'On the map', layers: { quest: 'Dungeon and class quests', door: 'Dungeons and raids', fly: 'Flight masters', ship: 'Boats and zeppelins', inn: 'Inns', bank: 'Banks', auction: 'Auction houses', stable: 'Stables', trainer: 'Trainers', spirit: 'Spirit healers' },
	one: { quest: '', door: '', fly: 'Flight master', ship: '', inn: 'Inn', bank: 'Bank', auction: 'Auction house', stable: 'Stable', trainer: 'Trainer', spirit: 'Spirit healer' },
	kinds: { ore: 'Ore', herb: 'Herbs', treasure: 'Chests and more', fish: 'Fish' }, skill: { ore: 'Mining', herb: 'Herbalism', treasure: '', fish: 'Fishing' },
	most: 'Where there is most', gives: 'What it gives', back: 'Show everything again', only: 'Show only this', onlyThis: (n: string) => `Show only ${n}`,
	makeRoute: 'Plan a route here', route: 'Route', clear: 'Remove', stops: (n: number) => `${n} ${n === 1 ? 'stop' : 'stops'}`, yards: 'yards',
	times: (a: number, b: number) => `${a} min on foot, ${b} on a mount.`, straight: 'Measured in a straight line.', copyRoute: 'Copy for TomTom', paste: 'In game, type /ttpaste and paste every line at once.',
	copied: 'Copied', copyFailed: 'Copy failed', copyWay: 'Copy /way', zoomIn: 'Zoom in', zoomOut: 'Zoom out', world: 'See the whole world', share: 'Copy the link to this view', full: 'Full screen',
	pins: 'My marks', pin: 'My mark', mine: 'Your mark', spot: 'This spot', pinName: 'Name of the mark', keep: 'Save mark', unpin: 'Delete mark', copyPins: 'Copy all for TomTom',
	openDoor: 'Quests, bosses and loot', quests: (n: number) => `${n} ${n === 1 ? 'quest' : 'quests'}`, fliesTo: 'Flies to',
	boat: (to: string) => `Boat to ${to}`, zeppelin: (to: string) => `Zeppelin to ${to}`, trip: (n: number) => `About ${n} min, with the average wait.`, across: 'Go to the other side',
	aboutData: 'About this data', hint: 'These are the places where each resource can appear, not what is there right now.',
	own: 'Forever’s own resources (such as Cold Iron or Starsilver) are not here yet: nobody has published where they are.',
	credits: 'Resources: GatherMate2_Data (from Wowhead) and, for fish, AzerothCore; GatherMate2 is by kagaro, xinhuan and nevcairiel (GPL v2). Seamless map: OpenMap, by jigrobbulus. People: CMaNGOS. The art is Blizzard Entertainment’s.',
};
const es: typeof en = {
	map: 'Mapa de Azeroth', keys: 'Las flechas mueven el mapa, más y menos lo acercan y lo alejan, Intro abre lo que hay en el centro. El panel tiene lo mismo en listas.',
	panel: 'Qué enseña el mapa', about: 'Sobre este sitio', search: 'Zona, mineral, hierba, mazmorra…', nothing: 'No hay nada con ese nombre', zone: 'Zona', place: 'Lugar',
	come: 'Acércate, o pulsa una zona, para ver lo que hay.', level: 'Nivel', found: (n: number) => `${n} ${n === 1 ? 'sitio' : 'sitios'} donde recolectar`, none: 'No se conocen recursos aquí.',
	more: 'Filtros', less: 'Cerrar', close: 'Cerrar', failed: 'No se ha podido cargar parte del mapa. Se volverá a intentar; si sigue igual, recarga la página.',
	yourLevel: 'Tu nivel', levelWhy: 'Ponlo y el mapa marca las zonas que te van bien y las misiones que puedes coger.', faction: 'Facción', sides: { B: 'Ambas', A: 'Alianza', H: 'Horda' },
	see: 'En el mapa', layers: { quest: 'Misiones de mazmorra y clase', door: 'Mazmorras y bandas', fly: 'Maestros de vuelo', ship: 'Barcos y zepelines', inn: 'Posadas', bank: 'Bancos', auction: 'Casas de subastas', stable: 'Establos', trainer: 'Instructores', spirit: 'Ángeles de resurrección' },
	one: { quest: '', door: '', fly: 'Maestro de vuelo', ship: '', inn: 'Posada', bank: 'Banco', auction: 'Casa de subastas', stable: 'Establo', trainer: 'Instructor', spirit: 'Ángel de resurrección' },
	kinds: { ore: 'Minerales', herb: 'Hierbas', treasure: 'Cofres y más', fish: 'Peces' }, skill: { ore: 'Minería', herb: 'Herboristería', treasure: '', fish: 'Pesca' },
	most: 'Dónde hay más', gives: 'Qué da', back: 'Volver a ver todo', only: 'Ver solo esto', onlyThis: (n: string) => `Ver solo ${n}`,
	makeRoute: 'Trazar una ruta aquí', route: 'Ruta', clear: 'Quitar', stops: (n: number) => `${n} ${n === 1 ? 'parada' : 'paradas'}`, yards: 'yardas',
	times: (a: number, b: number) => `${a} min a pie, ${b} con montura.`, straight: 'Medida en línea recta.', copyRoute: 'Copiar para TomTom', paste: 'En el juego, escribe /ttpaste y pega todas las líneas de una vez.',
	copied: 'Copiado', copyFailed: 'No se ha podido copiar', copyWay: 'Copiar /way', zoomIn: 'Acercar', zoomOut: 'Alejar', world: 'Ver el mundo entero', share: 'Copiar el enlace a esta vista', full: 'Pantalla completa',
	pins: 'Mis marcas', pin: 'Mi marca', mine: 'Tu marca', spot: 'Este sitio', pinName: 'Nombre de la marca', keep: 'Guardar marca', unpin: 'Borrar marca', copyPins: 'Copiar todas para TomTom',
	openDoor: 'Misiones, jefes y botín', quests: (n: number) => `${n} ${n === 1 ? 'misión' : 'misiones'}`, fliesTo: 'Vuela a',
	boat: (to: string) => `Barco a ${to}`, zeppelin: (to: string) => `Zepelín a ${to}`, trip: (n: number) => `Unos ${n} min, con la espera media.`, across: 'Ir al otro lado',
	aboutData: 'Sobre estos datos', hint: 'Son los sitios donde puede salir cada recurso, no lo que hay ahora mismo.',
	own: 'Los recursos propios de Forever (como Cold Iron o Starsilver) aún no están: nadie ha publicado dónde salen.',
	credits: 'Recursos: GatherMate2_Data (de Wowhead) y, en los peces, AzerothCore; GatherMate2 es de kagaro, xinhuan y nevcairiel (GPL v2). Mapa unido: OpenMap, de jigrobbulus. Personajes: CMaNGOS. El arte es de Blizzard Entertainment.',
};
export const T = { en, es };
export const TRADES: Record<string, [en: string, es: string]> = {
	Alchemy: ['Alchemy', 'Alquimia'], Blacksmithing: ['Blacksmithing', 'Herrería'], Cooking: ['Cooking', 'Cocina'], Enchanting: ['Enchanting', 'Encantamiento'], Engineering: ['Engineering', 'Ingeniería'],
	'First Aid': ['First Aid', 'Primeros auxilios'], Fishing: ['Fishing', 'Pesca'], Herbalism: ['Herbalism', 'Herboristería'], Leatherworking: ['Leatherworking', 'Peletería'], Mining: ['Mining', 'Minería'],
	Skinning: ['Skinning', 'Desuello'], Tailoring: ['Tailoring', 'Sastrería'], Pet: ['Pets', 'Mascotas'], Riding: ['Riding', 'Equitación'], Weapon: ['Weapons', 'Armas'],
};
