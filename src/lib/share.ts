// Reads the code our addons make in the game (Core/Share.lua in each of them, from the handbook's tools/share):
//   PA1:<base64 of the zlib of the CBOR of { v = 1, characters = { … }, addons = { [SavedVariables name] = { … } } }>
// It comes out as the tables of a SavedVariables file do (lua.ts), so src/lib/mine-read.ts reads both the same way.
import { isTable, type Lua, type LuaTable } from './lua.ts';

const MAX = 32 * 1024 * 1024; // of what it unpacks to
const DEPTH = 60;

async function inflate(packed: Uint8Array<ArrayBuffer>) {
	const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
	const parts: Uint8Array<ArrayBuffer>[] = [];
	for (let size = 0; ; ) {
		const { done, value } = await reader.read();
		if (done) return new Uint8Array(await new Blob(parts).arrayBuffer());
		if ((size += value.length) > MAX) throw new RangeError('too big');
		parts.push(value as Uint8Array<ArrayBuffer>);
	}
}

const half = (n: number) => {
	const [sign, exp, frac] = [n >> 15 ? -1 : 1, (n >> 10) & 31, n & 1023];
	return sign * (exp === 0 ? frac * 2 ** -24 : exp === 31 ? (frac ? NaN : Infinity) : (1 + frac / 1024) * 2 ** (exp - 15));
};

// The part of RFC 8949 the game writes. A list gets the keys 1, 2, 3…, as in Lua.
function cbor(bytes: Uint8Array<ArrayBuffer>): Lua {
	const view = new DataView(bytes.buffer);
	const utf8 = new TextDecoder();
	let i = 0;
	const value = (depth: number): Lua => {
		const head = view.getUint8(i++);
		const major = head >> 5, info = head & 31;
		if (depth > DEPTH || info > 27) throw new SyntaxError();
		if (major === 7) {
			if (info < 24) return info === 21 ? true : info === 20 ? false : null;
			const at = i;
			i += 2 ** (info - 24);
			return info === 27 ? view.getFloat64(at) : info === 26 ? view.getFloat32(at) : info === 25 ? half(view.getUint16(at)) : null;
		}
		let n = info;
		if (info >= 24) {
			const at = i;
			i += 2 ** (info - 24);
			n = info === 24 ? view.getUint8(at) : info === 25 ? view.getUint16(at) : info === 26 ? view.getUint32(at) : Number(view.getBigUint64(at));
		}
		if (major === 0) return n;
		if (major === 1) return -1 - n;
		if (major === 6) return value(depth + 1); // a tag says nothing we need
		if (n > bytes.length - i) throw new RangeError(); // everything takes a byte at least
		if (major < 4) return utf8.decode(bytes.subarray(i, (i += n)));
		const out: LuaTable = Object.create(null);
		for (let k = 1; k <= n; k++) {
			const key = major === 4 ? k : value(depth + 1);
			if (isTable(key as Lua)) throw new SyntaxError();
			const v = value(depth + 1);
			if (v !== null) out[String(key)] = v;
		}
		return out;
	};
	return value(0);
}

/** What the code carries, or null when it is not one, or not whole. */
export async function readCode(text: string): Promise<{ characters?: Lua; addons: LuaTable } | null> {
	const body = /^PA1:([A-Za-z\d+/]+=*)$/.exec(text.replace(/\s+/g, ''))?.[1];
	if (!body) return null;
	try {
		const out = cbor(await inflate(Uint8Array.from(atob(body), (c) => c.charCodeAt(0))));
		return isTable(out) && out.v === 1 ? { characters: out.characters, addons: isTable(out.addons) ? out.addons : Object.create(null) } : null;
	} catch {
		return null;
	}
}
