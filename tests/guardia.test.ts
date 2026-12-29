/**
 * Invariantes de toda la librería. Si falla uno, se corrige el componente, no el
 * test. Son los de kore-ui/tests/Ui (CoherenciaVisual, Traducciones) para Vue.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as kore from '../src';
import { en, es } from '../src';

const raiz = join(import.meta.dirname, '..');
const archivos = readdirSync(join(raiz, 'src'), { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.(vue|ts)$/.test(f) && !f.startsWith('locale'))
    .map((f) => ({ nombre: f, codigo: sinComentarios(readFileSync(join(raiz, 'src', f), 'utf8')) }));
const plantillas = archivos.filter((a) => a.nombre.endsWith('.vue'));
const css = readFileSync(join(raiz, 'theme/kore-theme.css'), 'utf8');

function sinComentarios(codigo: string): string {
    return codigo
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/(^|\s)\/\/.*$/gm, '$1');
}

/** Los archivos en los que aparece el patrón, con lo encontrado. */
function donde(patron: RegExp, lista = archivos): string[] {
    return lista.flatMap(({ nombre, codigo }) => [...codigo.matchAll(patron)].map((m) => `${nombre}: ${m[0].trim()}`));
}

describe('coherencia visual', () => {
    it('sombras, radios, duraciones y foco salen del sistema', () => {
        // Es el nombre o el valor de una prop, no la clase.
        const permitidos = ['components/KoreSkeleton.vue: rounded', 'utils/table-types.ts: rounded', 'components/data-table/DataCell.vue: rounded'];
        expect(donde(/(?<![\w-])(shadow-(xs|sm|md|lg|xl|2xl)|rounded(-(sm|md|lg|xl|2xl|3xl))?|duration-\d+|focus(-visible)?:(ring|outline)[\w-]*)(?=[\s'"`])/g).filter((c) => !permitidos.includes(c))).toEqual([]);
    });

    it('ningún color de la paleta de Tailwind', () => {
        // El botón del interruptor es blanco en los dos temas, y no hay token para eso.
        const permitidos = ['components/KoreToggle.vue: bg-white', 'components/KoreToggle.vue: text-black', 'components/KoreThemeSwitch.vue: bg-white', 'components/KoreThemeSwitch.vue: text-black'];
        expect(donde(/(?<![\w-])(bg|text|border|ring|fill|stroke|from|to|via|divide|outline)-(white|black|(gray|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+)/g).filter((c) => !permitidos.includes(c))).toEqual([]);
    });

    it('toda utilidad kore-* que se nombra existe en el tema', () => {
        // Una utilidad que no existe no da error: es una clase sin regla.
        const declaradas = new Set([...css.matchAll(/@utility (kore-[a-z-]+)/g)].map((m) => m[1]));
        const usadas = donde(/(?<![\w-])kore-(?:transition|duration|focus|control|panel|pop|fade|slide|drawer|press|option|checkmark|radiomark|tool|row|grip)[a-z-]*(?![\w-])/g);

        expect(usadas.filter((u) => !declaradas.has(u.split(': ')[1]!))).toEqual([]);
    });

    it('todo token de color, radio y sombra que se usa está declarado', () => {
        const declarados = new Set([...css.matchAll(/--(?:color|radius|shadow)-(kore-[a-z0-9-]+):/g)].map((m) => m[1]));
        const usados = donde(/(?<=(?:bg|text|border|ring|fill|stroke|divide|outline|rounded|shadow|from|to|via)(?:-[trblxyse]{1,2})?-)kore-[a-z0-9-]+/g);

        expect(usados.filter((u) => !declarados.has(u.split(': ')[1]!))).toEqual([]);
    });

    it('ninguna clase se construye a trozos: Tailwind no la vería', () => {
        expect(donde(/(?<!\w)(?:bg|text|border|shadow|rounded|size|p[xytblr]?|m[xytblr]?|w|h)-(?:kore-)?\$\{/g)).toEqual([]);
        // Ni una clase con corchetes pegada a un `${`: la leería hasta el final de la expresión.
        expect(donde(/[\w)]\]\$\{/g, plantillas)).toEqual([]);
    });
});

describe('textos', () => {
    it('los dos idiomas tienen las mismas claves y ninguna vacía', () => {
        for (const grupo of Object.keys(es) as (keyof typeof es)[]) {
            expect(Object.keys(en[grupo]).sort()).toEqual(Object.keys(es[grupo]).sort());
            expect(Object.values(en[grupo]).concat(Object.values(es[grupo])).filter((t) => !t)).toEqual([]);
        }
    });

    it('ninguna plantilla lleva texto escrito', () => {
        const sueltos = plantillas.flatMap(({ nombre, codigo }) => {
            const plantilla = codigo.match(/<template>[\s\S]*<\/template>/)?.[0] ?? '';
            const visibles = [...plantilla.matchAll(/>([^<>{}]*\p{L}{2,}[^<>{}]*)</gu)].map((m) => m[1]!.trim());
            const atributos = [...plantilla.matchAll(/\s(?:aria-label|title|placeholder|alt)="([^"]*\p{L}[^"]*)"/gu)].map((m) => m[1]!);
            return [...visibles, ...atributos].filter(Boolean).map((t) => `${nombre}: ${t}`);
        });

        expect(sueltos).toEqual([]);
    });
});

describe('SSR', () => {
    it('ningún módulo guarda estado reactivo: se compartiría entre visitantes', () => {
        expect(donde(/^(?:export )?(?:const|let) \w+ = (?:ref|reactive|shallowRef|shallowReactive|computed)\b.*$/gm, archivos.filter((a) => a.nombre.endsWith('.ts')))).toEqual([]);
    });
});

describe('API pública', () => {
    it('exporta todos los componentes de src/components', () => {
        const componentes = readdirSync(join(raiz, 'src/components')).filter((f) => f.endsWith('.vue')).map((f) => f.replace('.vue', ''));

        expect(componentes.filter((c) => !(c in kore))).toEqual([]);
    });
});
