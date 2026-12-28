/**
 * Los textos tienen una sola fuente: config/kore-ui.php (es) y lang/en (en) de
 * kore-ui. Este guion genera src/locale/{es,en}.ts. Necesita PHP.
 *
 *   node scripts/locale-sync.mjs           genera
 *   node scripts/locale-sync.mjs --check   falla si lo generado difiere
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ruta = (r) => fileURLToPath(new URL(r, import.meta.url));
const paquete = ruta('../../kore-ui');

if (!existsSync(paquete)) {
    console.log('locale-sync: kore-ui/ no está al lado; nada que comprobar.');
    process.exit(0);
}

// Los grupos que ya usan componentes portados.
const php = `
function env($k, $d = null) { return $d; }
function base_path($p = '') { return $p; }
function storage_path($p = '') { return $p; }
function app_path($p = '') { return $p; }
$c = require 'config/kore-ui.php';
$e = require 'lang/en/kore-ui.php';
echo json_encode([
    'es' => ['form' => $c['form']['translations'], 'ui' => $c['ui']['translations'],
        'datatable' => $c['datatable']['translations'] + ['empty' => $c['datatable']['empty_text']]],
    'en' => ['form' => $e['form'], 'ui' => $e['ui'], 'datatable' => $e['datatable'] + ['empty' => $e['loose']['datatable.empty_text']]],
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
`;

const textos = JSON.parse(execFileSync('php', ['-r', php], { cwd: paquete, encoding: 'utf8' }));

// Los del diálogo de confirmación: en el original no están en `translations`.
textos.es.confirm = { confirm: 'Confirmar', cancel: 'Cancelar' };
textos.en.confirm = { confirm: 'Confirm', cancel: 'Cancel' };

// Los que solo existen en la versión Vue.
const propios = JSON.parse(readFileSync(ruta('../src/locale/propios.json'), 'utf8'));
textos.es.vue = propios.es;
textos.en.vue = propios.en;

let desfasado = false;

for (const [idioma, grupos] of Object.entries(textos)) {
    const tipo = idioma === 'es' ? '' : ': KoreMessages';
    const cabecera = '// Generado por scripts/locale-sync.mjs desde kore-ui. No editar a mano.\n';
    const importa = idioma === 'es' ? '' : "import type { KoreMessages } from './es';\n\n";
    const cola = idioma === 'es'
        ? '\ntype Textos<T> = { [G in keyof T]: { [K in keyof T[G]]: string } };\n\nexport type KoreMessages = Textos<typeof es>;\n'
        : '';
    const salida = `${cabecera}${importa}export const ${idioma}${tipo} = ${JSON.stringify(grupos, null, 4)};\n${cola}`;
    const destino = ruta(`../src/locale/${idioma}.ts`);

    if (process.argv.includes('--check')) {
        if (!existsSync(destino) || readFileSync(destino, 'utf8') !== salida) desfasado = true;
    } else {
        writeFileSync(destino, salida);
    }
}

if (desfasado) {
    console.error('src/locale/ difiere de kore-ui. Ejecuta: npm run locale:sync');
    process.exit(1);
}
console.log('locale-sync: al día.');
