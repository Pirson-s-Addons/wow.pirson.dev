// Loads Rotation Guide (RG_DIR, default ../Addons_WoW/RotationGuide next to this repo) in a Lua VM: the
// engine, the import/export code and the class data, in TOC order, all sharing one ns table. `extra`: more files after them.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LuaFactory } from 'wasmoon';

export const DIR = resolve(process.env.RG_DIR ?? fileURLToPath(new URL('../../../Addons_WoW/RotationGuide', import.meta.url)));

export async function loadAddon(extra = []) {
	const toc = readFileSync(`${DIR}/RotationGuide.toc`, 'utf8');
	const files = toc.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^(Core[\\/](Engine|Custom)|Data[\\/].+)\.lua$/.test(l)).concat(extra);
	const version = toc.match(/^## Version:\s*(.+)$/m)?.[1].trim();
	const lua = await new LuaFactory().createEngine();
	await lua.doString('__ns = {}');
	for (const f of files) {
		const src = readFileSync(`${DIR}/${f.replace(/\\/g, '/')}`, 'utf8');
		await lua.doString(`assert(load(${JSON.stringify(src)}, "@${f}"))("RotationGuide", __ns)`);
	}
	return { lua, version, files };
}
