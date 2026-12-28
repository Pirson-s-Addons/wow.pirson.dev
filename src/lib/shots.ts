// Screenshots sent with a bug report or an idea: drawn again as WebP before they go to Discord, so what travels is a picture
// and nothing else (no camera data, no file dressed up as one). Null when any of them is not a picture we take.
import sharp from 'sharp';
import { SHOTS } from './picture.ts';

const FORMATS = ['png', 'jpeg', 'webp', 'heif']; // heif: AVIF

export async function readShots(sent: unknown[]): Promise<Buffer[] | null> {
	const files = sent.filter((f): f is File => f instanceof File && f.size > 0); // an empty file input sends one of 0 bytes
	if (files.length > SHOTS.max || files.some((f) => f.size > SHOTS.bytes)) return null;
	const out: Buffer[] = [];
	// one at a time: a 4K screenshot takes about 30 MB of memory while open
	for (const f of files) {
		try {
			const image = sharp(Buffer.from(await f.arrayBuffer()));
			if (!FORMATS.includes((await image.metadata()).format ?? '')) return null;
			out.push(await image.rotate().resize({ width: 2560, height: 2560, fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toBuffer());
		} catch {
			return null;
		}
	}
	return out;
}
