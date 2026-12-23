// Reads a WoW SavedVariables file (WTF/…/SavedVariables/<Addon>.lua): a list of `Name = value`, where a value is
// a table, a string, a number, true, false or nil. Nothing is run. Tables become plain objects without prototype
// (so a key like __proto__ is only a key); the values without a key get 1, 2, 3… as in Lua.
export type Lua = string | number | boolean | null | LuaTable;
export interface LuaTable {
	[key: string]: Lua;
}
const DEPTH = 60;
const ESCAPES: Record<string, string> = { n: '\n', r: '\r', t: '\t', a: '\x07', b: '\b', f: '\f', v: '\v' };

export function parseLua(src: string): LuaTable {
	const skip = /(?:\s+|--\[\[[^]*?\]\]|--[^\n]*)*/y;
	const word = /[A-Za-z_]\w*/y;
	const number = /-?(?:0x[\da-f]+|\d+(?:\.\d*)?(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?)/iy;
	const string = /"((?:[^"\\]|\\[^])*)"/y;
	let i = src.charCodeAt(0) === 0xfeff ? 1 : 0;
	const take = (re: RegExp) => {
		re.lastIndex = i;
		const m = re.exec(src);
		if (m) i = re.lastIndex;
		return m;
	};
	const blank = () => void take(skip);
	const bad = (): never => {
		throw new SyntaxError(`line ${src.slice(0, i).split('\n').length}`);
	};
	const table = (): LuaTable => Object.create(null);

	const value = (depth: number): Lua => {
		blank();
		if (src[i] === '{') {
			if (depth > DEPTH) bad();
			i++;
			const out = table();
			let next = 1;
			for (blank(); src[i] !== '}'; blank()) {
				let key: string | undefined;
				if (src[i] === '[') {
					i++;
					key = String(value(depth + 1));
					blank();
					if (src[i++] !== ']') bad();
				} else {
					// a bare word is a key only when "=" follows it (true, false and nil are values)
					const back = i;
					key = take(word)?.[0];
					blank();
					if (key !== undefined && src[i] !== '=') ((i = back), (key = undefined));
				}
				if (key !== undefined) {
					blank();
					if (src[i++] !== '=') bad();
				}
				const v = value(depth + 1);
				if (key === undefined) key = String(next++);
				if (v !== null) out[key] = v;
				blank();
				if (src[i] === ',' || src[i] === ';') i++;
				else if (src[i] !== '}') bad();
			}
			i++;
			return out;
		}
		const s = take(string);
		if (s) return s[1].replace(/\\(\d{1,3}|\r\n|[^])/g, (_, c: string) => (/^\d/.test(c) ? String.fromCharCode(+c) : (ESCAPES[c] ?? c)));
		const n = take(number);
		if (n) return Number(n[0]);
		const w = take(word)?.[0];
		return w === 'true' ? true : w === 'false' ? false : w === 'nil' ? null : bad();
	};

	const out = table();
	for (blank(); i < src.length; blank()) {
		const name = take(word)?.[0] ?? bad();
		blank();
		if (src[i++] !== '=') bad();
		out[name] = value(0);
	}
	return out;
}

export const isTable = (v: Lua | undefined): v is LuaTable => typeof v === 'object' && v !== null;
/** The array part of a table, in order. */
export const list = (v: Lua | undefined): Lua[] => {
	const out: Lua[] = [];
	if (isTable(v)) for (let i = 1; v[i] !== undefined; i++) out.push(v[i]);
	return out;
};
