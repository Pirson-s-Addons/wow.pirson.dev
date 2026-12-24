// A point of a zone's map (x and y in %) written as the game's addons take it.
export type Point = { label: string; mapID: number; x: number; y: number };
export const percent = (n: number) => n.toFixed(1);
export const tomtom = (p: Point) => `/way #${p.mapID} ${percent(p.x)} ${percent(p.y)} ${p.label}`;
// the same point on the world map of the site (WorldMap.tsx reads it), which speaks English and Spanish
export const onMap = (p: Point, lang: string) => `${lang === 'es' ? '/es' : ''}/tools/map/?go=${p.mapID},${percent(p.x)},${percent(p.y)}&as=${encodeURIComponent(p.label)}`;
