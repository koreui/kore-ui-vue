/**
 * Pone la extensión a los imports relativos de los `.d.ts` de dist/. Con
 * `moduleResolution: NodeNext` son obligatorias: sin ellas los tipos de la librería
 * se quedan en `any` sin que nada avise.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const dist = resolve(import.meta.dirname, '../dist');

for (const name of readdirSync(dist, { recursive: true })) {
    if (!name.endsWith('.d.ts')) continue;
    const file = join(dist, name);
    const source = readFileSync(file, 'utf8');
    const result = source.replace(/(\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.{1,2}\/[^'"]*|\.{1,2})\2/g, (all, before, quote, path) => {
        const base = resolve(dirname(file), path);
        if (existsSync(`${base}.d.ts`)) return `${before}${quote}${path}.js${quote}`;
        if (existsSync(join(base, 'index.d.ts'))) return `${before}${quote}${path.replace(/\/$/, '')}/index.js${quote}`;
        if (path.endsWith('.js')) return all;
        throw new Error(`${name}: no encuentro los tipos de ${path}`);
    });
    if (result !== source) writeFileSync(file, result);
}
