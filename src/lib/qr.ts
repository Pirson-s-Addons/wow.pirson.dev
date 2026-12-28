// QR code (byte mode, error level L, versions 1 to 20: up to 858 bytes). Ours, so the secret of the two-step setup
// never leaves the page. Answers a square of dark (true) and light modules, without the white margin.
const EC = [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28]; // error-correction bytes per block, by version
const BLOCKS = [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8];

const mul = (a: number, b: number) => {
	let r = 0;
	for (; b; b >>= 1) {
		if (b & 1) r ^= a;
		a = (a << 1) ^ ((a >> 7) * 0x11d);
	}
	return r;
};

// Reed-Solomon remainder of a block
function correction(data: number[], n: number) {
	const g: number[] = Array(n).fill(0);
	g[n - 1] = 1;
	for (let i = 0, root = 1; i < n; i++, root = mul(root, 2)) for (let j = 0; j < n; j++) g[j] = mul(g[j], root) ^ (g[j + 1] ?? 0);
	const r: number[] = Array(n).fill(0);
	for (const b of data) {
		const f = b ^ r.shift()!;
		r.push(0);
		g.forEach((c, i) => (r[i] ^= mul(c, f)));
	}
	return r;
}

// bytes a version holds, error correction included
function total(v: number) {
	const a = Math.floor(v / 7) + 2;
	return ((16 * v + 128) * v + 64 - (v > 1 ? (25 * a - 10) * a - 55 : 0) - (v > 6 ? 36 : 0)) >> 3;
}

export function qr(text: string): boolean[][] {
	const bytes = [...new TextEncoder().encode(text)];
	const lengthBits = (v: number) => (v < 10 ? 8 : 16);
	const room = (v: number) => total(v) - EC[v - 1] * BLOCKS[v - 1];
	const v = EC.findIndex((_, i) => 4 + lengthBits(i + 1) + bytes.length * 8 <= room(i + 1) * 8) + 1;
	if (!v) throw new Error('Too long for a QR code');

	// the data: mode, length, text, padding
	const bits: number[] = [];
	const put = (n: number, len: number) => { for (let i = len - 1; i >= 0; i--) bits.push((n >> i) & 1); };
	put(4, 4);
	put(bytes.length, lengthBits(v));
	for (const b of bytes) put(b, 8);
	put(0, Math.min(4, room(v) * 8 - bits.length));
	put(0, -bits.length & 7);
	for (let pad = 0xec; bits.length < room(v) * 8; pad ^= 0xec ^ 0x11) put(pad, 8);
	const data = Array.from({ length: bits.length / 8 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));

	// split in blocks, each with its correction, and interleaved
	const n = BLOCKS[v - 1];
	const long = total(v) % n; // blocks that hold one byte more, the last ones
	const size1 = Math.floor(total(v) / n) - EC[v - 1];
	const blocks = Array.from({ length: n }, (_, i) => data.splice(0, size1 + (i >= n - long ? 1 : 0)));
	const fixes = blocks.map((b) => correction(b, EC[v - 1]));
	const weave = (rows: number[][], len: number) => Array.from({ length: len }, (_, i) => rows.flatMap((r) => (i < r.length ? [r[i]] : []))).flat();
	const stream = [...weave(blocks, size1 + 1), ...weave(fixes, EC[v - 1])];

	// fixed patterns; `used` marks what the data must skip
	const size = v * 4 + 17;
	const m = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
	const used = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
	const set = (x: number, y: number, dark: boolean) => { if (y in m && x in m) (m[y][x] = dark), (used[y][x] = true); };
	for (let i = 0; i < size; i++) set(6, i, i % 2 === 0), set(i, 6, i % 2 === 0);
	for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]])
		for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
	const count = v > 1 ? Math.floor(v / 7) + 2 : 0;
	const step = Math.floor((v * 8 + count * 3 + 5) / (count * 4 - 4)) * 2;
	const at = Array.from({ length: count }, (_, i) => (i ? size - 7 - (count - 1 - i) * step : 6));
	at.forEach((cy, i) => at.forEach((cx, j) => {
		if ((!i && !j) || (!i && j === count - 1) || (!j && i === count - 1)) return; // the corners belong to the finders
		for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
	}));
	const check = (value: number, len: number, poly: number) => {
		let r = value;
		for (let i = 0; i < len; i++) r = (r << 1) ^ ((r >> (len - 1)) * poly);
		return (value << len) | r;
	};
	const format = check(8, 10, 0x537) ^ 0x5412; // level L, mask 0
	const f = (i: number) => ((format >> i) & 1) === 1;
	for (let i = 0; i < 15; i++) {
		if (i < 8) set(size - 1 - i, 8, f(i)), set(8, i + (i > 5 ? 1 : 0), f(i));
		else set(8, size - 15 + i, f(i)), set(i === 8 ? 7 : 14 - i, 8, f(i));
	}
	set(8, size - 8, true);
	if (v > 6) {
		const version = check(v, 12, 0x1f25);
		for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3), b = Math.floor(i / 3), dark = ((version >> i) & 1) === 1; set(a, b, dark), set(b, a, dark); }
	}

	// the data zigzags from the bottom right, two columns at a time, with mask 0 (a chessboard) on top
	let i = 0;
	for (let right = size - 1; right > 0; right -= 2) {
		if (right === 6) right = 5;
		for (let k = 0; k < size * 2; k++) {
			const x = right - (k % 2);
			const row = k >> 1;
			const y = (right + 1) & 2 ? row : size - 1 - row;
			if (used[y][x]) continue;
			m[y][x] = (((stream[i >> 3] ?? 0) >> (7 - (i & 7))) & 1) === 1 !== ((x + y) % 2 === 0);
			i++;
		}
	}
	return m;
}
