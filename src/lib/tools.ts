import { href } from './i18n';

// Everything a visitor can do here, in the order of the home, the side menu and /tools/. `task` says it the way
// the visitor would, `name` is the place's own name, `icon` a game icon (public/icons), `addon` the catalog id
// (src/data/addons.json) of the addon that does the same inside the game, `art` its picture on /tools/ (public/atlas/art).
type Words = [en: string, es: string];
interface Entry {
	key: string;
	icon: number;
	art?: string | number;
	addon?: string;
	soon?: true; // no page yet: left out of every list (docs/REDISENO.md)
	task: Words;
	name: Words;
	text: Words;
}
const entries: Entry[] = [
	{
		key: 'atlas', icon: 134247, art: 2970, addon: 'dq',
		task: ['Plan a dungeon', 'Prepara una mazmorra'], name: ['Dungeon atlas', 'Atlas de mazmorras'],
		text: ['Quests, bosses, loot and maps of every dungeon and raid', 'Misiones, jefes, botín y mapas de cada mazmorra y banda'],
	},
	{
		key: 'map', icon: 134269, art: 0, addon: 'gr',
		task: ['Find ore, herbs and chests', 'Busca minerales, hierbas y cofres'], name: ['Resource map', 'Mapa de recursos'],
		text: ['Where each one appears in every zone, and the best route', 'Dónde sale cada uno en todas las zonas, y la mejor ruta'],
	},
	{
		key: 'rotations', icon: 132147, art: 229, addon: 'rg',
		task: ['Learn your rotation', 'Aprende tu rotación'], name: ['Rotations', 'Rotaciones'],
		text: ['Which spell comes next and why, a dummy to practise on, and an editor', 'Qué hechizo toca y por qué, un muñeco para practicar y un editor'],
	},
	{
		key: 'talents', icon: 133739, art: 349, addon: 'rg',
		task: ['Choose your talents', 'Elige tus talentos'], name: ['Talents', 'Talentos'],
		text: ['A calculator with 90 builds, level by level, and the rotation of each', 'Calculadora con 90 builds, nivel a nivel, y la rotación de cada una'],
	},
	{
		key: 'azeroth-ai', icon: 134333, addon: 'ai', soon: true,
		task: ['Ask Azeroth AI', 'Pregunta a Azeroth AI'], name: ['Azeroth AI', 'Azeroth AI'],
		text: ['Where to level, what a word means, how to get to a dungeon', 'Dónde subir de nivel, qué significa algo, cómo se llega'],
	},
	{
		key: 'translator', icon: 134331, addon: 'wt', soon: true,
		task: ['Translate the chat', 'Traduce el chat'], name: ['Chat translator', 'Traductor del chat'],
		text: ['Paste “LF2M tank BFD” and read it in your language', 'Pega «LF2M tank BFD» y léelo en tu idioma'],
	},
	{
		key: 'tic-tac-toe', icon: 133747, art: 'AV', addon: 'tt',
		task: ['Play a game', 'Echa una partida'], name: ['Tic-Tac-Toe', 'Tres en raya'],
		text: ['Horde against Alliance, on a 3 × 3 board', 'Horda contra Alianza, en un tablero de 3 × 3'],
	},
	{
		key: 'import', icon: 133633, soon: true,
		task: ['Bring your game data', 'Trae tus datos del juego'], name: ['Import your data', 'Importar tus datos'],
		text: ['Your nodes, rotations, kills and games, from the addons', 'Tus nodos, rotaciones, jefes y partidas, desde los addons'],
	},
];

export interface Tool {
	key: string;
	icon: string;
	art?: string | number;
	addon?: string;
	task: string;
	name: string;
	text: string;
	url: string;
}
export const tools = (lang: string | undefined): Tool[] => {
	const l = lang === 'es' ? 1 : 0;
	return entries.filter((e) => !e.soon).map((e) => ({
		key: e.key,
		icon: `/icons/${e.icon}.webp`,
		art: e.art,
		addon: e.addon,
		task: e.task[l],
		name: e.name[l],
		text: e.text[l],
		url: e.key === 'atlas' ? (l ? '/es/mazmorras/' : '/dungeons/') : href(lang, `tools/${e.key}`),
	}));
};
export const ADDONS_ICON = '/icons/136243.webp';
