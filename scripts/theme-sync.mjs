/**
 * El tema tiene una sola fuente: kore-ui/resources/css/kore-theme.css.
 *
 *   node scripts/theme-sync.mjs           copia el original
 *   node scripts/theme-sync.mjs --check   falla si la copia difiere
 */
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const origen = fileURLToPath(new URL('../../kore-ui/resources/css/kore-theme.css', import.meta.url));
const copia = fileURLToPath(new URL('../theme/kore-theme.css', import.meta.url));

if (!existsSync(origen)) {
    // Fuera del monorepo (CI del paquete suelto) no hay con qué comparar.
    console.log('theme-sync: kore-ui/ no está al lado; nada que comprobar.');
    process.exit(0);
}

if (process.argv.includes('--check')) {
    if (readFileSync(origen, 'utf8') !== readFileSync(copia, 'utf8')) {
        console.error('theme/kore-theme.css difiere del original. Ejecuta: npm run theme:sync');
        process.exit(1);
    }
    console.log('theme-sync: al día.');
} else {
    copyFileSync(origen, copia);
    console.log('theme-sync: copiado.');
}
