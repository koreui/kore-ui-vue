/**
 * Los documentos de `docs/` contra el código: que las tablas digan las props que hay, ni una más ni una menos.
 * Para cubrir otro, se añade a `CUBIERTOS` cuando ya tenga el formato de CLAUDE.md.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as kore from '../src';
import { resolveConfig, type KoreConfig } from '../src/config';

/** Los componentes de cada documento. Con más de uno, cada tabla va bajo su `### KoreNombre`. */
const CUBIERTOS: Record<string, { componentes: (keyof typeof kore)[]; config?: keyof KoreConfig }> = {
    'getting-started.md': { componentes: [] },
    'configuration.md': { componentes: [] },
    'languages.md': { componentes: [] },
    'theme/theme.md': { componentes: ['KoreThemeSwitch'] },
    'theme/design-tokens.md': { componentes: [] },
    'theme/motion.md': { componentes: [] },
    'ui/kanban.md': { componentes: ['KoreKanban'] },
    'form/input.md': { componentes: ['KoreInput'] },
    'ui/table.md': { componentes: ['KoreTable', 'KorePagination'] },
    'chart/chart.md': { componentes: ['KoreChart'], config: 'chart' },
    'chart/bar.md': { componentes: ['KoreChartBar'] },
    'chart/line.md': { componentes: ['KoreChartLine'] },
    'chart/area.md': { componentes: ['KoreChartArea'] },
    'chart/scatter.md': { componentes: ['KoreChartScatter'] },
    'chart/donut.md': { componentes: ['KoreChartDonut'] },
    'chart/waterfall.md': { componentes: ['KoreChartWaterfall'] },
    'chart/gauge.md': { componentes: ['KoreChartGauge'] },
    'chart/funnel.md': { componentes: ['KoreChartFunnel'] },
    'chart/heatmap.md': { componentes: ['KoreChartHeatmap'] },
    'chart/axes.md': { componentes: ['KoreChartAxisX', 'KoreChartAxisY', 'KoreChartReference'] },
    'chart/time-axis.md': { componentes: [] },
    'chart/legend-tooltip.md': { componentes: ['KoreChartLegend', 'KoreChartTooltip'] },
    'chart/zoom.md': { componentes: ['KoreChartZoom'] },
    'chart/streaming.md': { componentes: ['KoreChartStream'] },
    'form/checkbox.md': { componentes: ['KoreCheckbox', 'KoreCheckboxGroup'] },
    'form/color-picker.md': { componentes: ['KoreColorPicker'] },
    'form/datepicker.md': { componentes: ['KoreDatepicker'] },
    'form/editor.md': { componentes: ['KoreEditor'] },
    'form/float-label.md': { componentes: ['KoreFloatLabel'] },
    'form/input-otp.md': { componentes: ['KoreInputOtp'] },
    'form/key-value.md': { componentes: ['KoreKeyValue'] },
    'form/maskable.md': { componentes: ['KoreMaskable'] },
    'form/number.md': { componentes: ['KoreNumber'] },
    'form/password.md': { componentes: ['KorePassword'] },
    'form/radio.md': { componentes: ['KoreRadioGroup', 'KoreRadio'] },
    'form/range.md': { componentes: ['KoreRange'] },
    'form/rating.md': { componentes: ['KoreRating'] },
    'form/repeater.md': { componentes: ['KoreRepeater'] },
    'form/select.md': { componentes: ['KoreSelect'] },
    'form/tag-input.md': { componentes: ['KoreTagInput'] },
    'form/textarea.md': { componentes: ['KoreTextarea'] },
    'form/time-picker.md': { componentes: ['KoreTimePicker'] },
    'form/toggle.md': { componentes: ['KoreToggle'] },
    'form/upload.md': { componentes: ['KoreUpload'] },
    'data/datatable.md': { componentes: ['KoreDataTable'], config: 'datatable' },
    'overlay/modal.md': { componentes: ['KoreModal'], config: 'overlay' },
    'feedback/toast.md': { componentes: ['KoreToaster'], config: 'toast' },
    // Sin props: se comprueban su configuración, sus enlaces y a quién se dirige.
    'feedback/confirm.md': { componentes: [], config: 'confirm' },
    'feedback/inertia-flash.md': { componentes: [] },
    'shell/shell.md': { componentes: ['KoreShell', 'KoreSidebar', 'KoreSidebarItem', 'KoreSidebarGroup', 'KoreNavbar', 'KoreSidebarToggle'] },
    'shell/spotlight.md': { componentes: ['KoreSpotlight'], config: 'spotlight' },
    'form/order-list.md': { componentes: ['KoreOrderList'] },
    'form/transfer.md': { componentes: ['KoreTransfer'] },
    'ui/progress.md': { componentes: ['KoreProgress', 'KoreProgressCircle'] },
    'ui/prose.md': { componentes: ['KoreProse'] },
    'ui/result.md': { componentes: ['KoreResult'] },
    'ui/skeleton.md': { componentes: ['KoreSkeleton', 'KoreSkeletonCard', 'KoreSkeletonStats', 'KoreSkeletonTable', 'KoreSkeletonStepper', 'KoreSkeletonChart'] },
    'ui/sortable.md': { componentes: ['KoreSortable'] },
    'ui/speed-dial.md': { componentes: ['KoreSpeedDial'] },
    'ui/splitter.md': { componentes: ['KoreSplitter', 'KoreSplitterPanel'] },
    'ui/stats.md': { componentes: ['KoreStats'] },
    'ui/stepper.md': { componentes: ['KoreStepper', 'KoreStepperItem'] },
    'ui/tab.md': { componentes: ['KoreTab', 'KoreTabItem'] },
    'ui/timeline.md': { componentes: ['KoreTimeline', 'KoreTimelineItem'] },
    'ui/toolbar.md': { componentes: ['KoreToolbar'] },
    'ui/tooltip.md': { componentes: ['KoreTooltip'] },
    'ui/tree.md': { componentes: ['KoreTree'] },
    'ui/loading.md': { componentes: ['KoreLoading'] },
    'ui/page-loading.md': { componentes: ['KorePageLoading'] },
    'ui/accordion.md': { componentes: ['KoreAccordion', 'KoreAccordionItem'] },
    'ui/alert.md': { componentes: ['KoreAlert'] },
    'ui/avatar.md': { componentes: ['KoreAvatar', 'KoreAvatarGroup'] },
    'ui/badge.md': { componentes: ['KoreBadge'] },
    'ui/boolean.md': { componentes: ['KoreBoolean'] },
    'ui/breadcrumbs.md': { componentes: ['KoreBreadcrumbs'] },
    'ui/button.md': { componentes: ['KoreButton'] },
    'ui/button-group.md': { componentes: ['KoreButtonGroup'] },
    'ui/card.md': { componentes: ['KoreCard'] },
    'ui/carousel.md': { componentes: ['KoreCarousel'] },
    'ui/chip.md': { componentes: ['KoreChip'] },
    'ui/clipboard.md': { componentes: ['KoreClipboard'] },
    'ui/descriptions.md': { componentes: ['KoreDescriptions', 'KoreDescriptionsItem'] },
    'ui/divider.md': { componentes: ['KoreDivider'] },
    'ui/dropdown.md': { componentes: ['KoreDropdown', 'KoreDropdownItem', 'KoreDropdownHeader'] },
    'ui/popover.md': { componentes: ['KorePopover'] },
    'ui/empty-state.md': { componentes: ['KoreEmptyState'] },
    'ui/icon.md': { componentes: ['KoreIcon'] },
    'ui/kbd.md': { componentes: ['KoreKbd'] },
};

const COLUMNAS = ['Tipo', 'De fábrica', 'Descripción'];

/** Lo que hay entre un título y el siguiente de su nivel o de uno superior. */
function seccion(markdown: string, titulo: string): string {
    const nivel = /^#+/.exec(titulo)![0].length;
    const lineas = markdown.split('\n');
    const desde = lineas.indexOf(titulo);
    if (desde < 0) throw new Error(`Falta «${titulo}».`);
    const hasta = lineas.findIndex((l, i) => i > desde && (/^(#+) /.exec(l)?.[1]?.length ?? 9) <= nivel);
    return lineas.slice(desde + 1, hasta < 0 ? undefined : hasta).join('\n');
}

const celdas = (linea: string): string[] => linea.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());

/** Cada nombre con su valor de fábrica, sin comillas invertidas. */
function tabla(texto: string, cabecera: string): Map<string, string> {
    const lineas = texto.split('\n').filter((l) => l.startsWith('|'));
    expect(celdas(lineas[0] ?? '')).toEqual([cabecera, ...COLUMNAS]);
    const filas = lineas.slice(2).map(celdas);
    for (const fila of filas) {
        expect(fila, fila[0]).toHaveLength(4);
        // Una por fila: el MCP y kore-docs las leen de una en una.
        expect(fila[0]).toMatch(/^`[\w:.-]+`$/);
    }
    const nombres = filas.map(([nombre]) => nombre!.slice(1, -1));
    expect(new Set(nombres).size).toBe(nombres.length);
    return new Map(filas.map(([, , valor], i) => [nombres[i]!, valor!.replaceAll('`', '')]));
}

/** `v-model:all-selected` es la prop `allSelected`, y `v-model`, `modelValue`. */
const propDe = (nombre: string): string =>
    nombre === 'v-model' ? 'modelValue' : nombre.replace(/^v-model:/, '').replace(/-(\w)/g, (_, letra: string) => letra.toUpperCase());

/** Como se escribe en la tabla. `undefined`: no se puede comparar, porque es un componente o sale de la configuración. */
function escrito(valor: unknown): string | undefined {
    if (Array.isArray(valor)) return `[${valor.map((v) => (typeof v === 'string' ? `'${v}'` : String(v))).join(', ')}]`;
    if (valor && typeof valor === 'object') return Object.keys(valor).length ? undefined : '{}';
    return ['string', 'number', 'boolean'].includes(typeof valor) ? String(valor) : undefined;
}

interface Declarada {
    type?: unknown;
    required?: boolean;
    default?: unknown;
}

const MARCAS = readFileSync(join(import.meta.dirname, '../src/charts/marks.ts'), 'utf8');

/** Las marcas de un gráfico no se pintan y no llevan `props`: salen de sus tipos, que no dicen el valor de fábrica. */
function propsDeTipo(interfaz: string): Record<string, Declarada> {
    const [, base, cuerpo] = new RegExp(`interface ${interfaz}(?: extends (\\w+))? \\{\\n([\\s\\S]*?)\\n\\}`).exec(MARCAS) ?? [];
    if (!cuerpo) throw new Error(`Falta la interfaz ${interfaz} en marks.ts.`);
    const propias = [...cuerpo.matchAll(/^ {4}(\w+)(\?)?[:(]/gm)].map(([, prop, opcional]) => [prop!, opcional ? { type: null } : { required: true }]);
    return { ...(base ? propsDeTipo(base) : {}), ...Object.fromEntries(propias) };
}

function deFabrica(prop: Declarada): string | undefined {
    if (prop.required) return 'obligatoria';
    if (prop.type === null) return undefined;
    if ('default' in prop) return escrito(typeof prop.default === 'function' ? prop.default() : prop.default);
    // Vue convierte en `false` una booleana ausente.
    return [prop.type].flat().includes(Boolean) ? 'false' : '—';
}

describe.each(Object.entries(CUBIERTOS))('%s', (archivo, { componentes, config }) => {
    const markdown = readFileSync(join(import.meta.dirname, '../docs', archivo), 'utf8');

    it.each(componentes)('la tabla de %s lleva sus props y sus valores de fábrica', (nombre) => {
        const props = (kore[nombre] as unknown as { props?: Record<string, Declarada> }).props ?? propsDeTipo(`${nombre}Props`);
        const reales = Object.keys(props).filter((prop) => !prop.endsWith('Modifiers'));
        const texto = seccion(markdown, '## Props');
        const escritas = new Map([...tabla(componentes.length > 1 ? seccion(texto, `### ${nombre}`) : texto, 'Prop')].map(([k, v]) => [propDe(k), v]));

        expect([...escritas.keys()].sort()).toEqual(reales.sort());
        for (const prop of reales) {
            const valor = deFabrica(props[prop]!);
            // `—` es que no hay ninguno: el documento puede decir de dónde sale («el del idioma»).
            if (valor !== undefined && valor !== '—') expect(escritas.get(prop), prop).toBe(valor);
        }
    });

    it.runIf(config)('la tabla de configuración lleva todas las claves y sus valores', () => {
        const valores = resolveConfig()[config!] as Record<string, unknown>;
        const escritas = tabla(seccion(markdown, '## Configuración'), 'Clave');

        expect([...escritas.keys()].sort()).toEqual(Object.keys(valores).sort());
        for (const [clave, valor] of Object.entries(valores)) if (escrito(valor) !== undefined) expect(escritas.get(clave), clave).toBe(escrito(valor));
    });

    it('se dirige a quien solo usa Vue, y cada bloque de código dice su lenguaje', () => {
        // Lo que solo interesa a quien viene de Livewire va en `venir-de-livewire.md`.
        expect(markdown.match(/Livewire|Blade|Alpine|wire:|x-kore|frente a kore-ui|diferencias con/gi)).toBeNull();
        const vallas = markdown.split('\n').filter((l) => l.trim().startsWith('```'));
        expect(vallas.filter((v, i) => i % 2 === 0 && v.trim() === '```')).toEqual([]);
    });

    it('los enlaces a otros documentos y secciones llevan a algún sitio', () => {
        const ancla = (titulo: string): string => titulo.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');
        for (const [, destino] of markdown.matchAll(/\]\((?!https?:)([^)\s]+)\)/g)) {
            const [ruta, seccionPedida] = destino!.split('#') as [string, string?];
            const texto = ruta ? readFileSync(join(import.meta.dirname, '../docs', archivo, '..', ruta), 'utf8') : markdown;
            if (seccionPedida) expect([...texto.matchAll(/^#+ (.+)$/gm)].map(([, t]) => ancla(t!)), destino).toContain(seccionPedida);
        }
    });
});

describe('configuration.md', () => {
    const markdown = readFileSync(join(import.meta.dirname, '../docs/configuration.md'), 'utf8');

    /** `{ form: { size } }` es `form.size`. Un icono es un componente, no un grupo. */
    const claves = (valores: object, ruta = ''): [string, unknown][] =>
        Object.entries(valores).flatMap(([clave, valor]) =>
            /Icon$|^separator$|^icons$/.test(clave) || !valor || typeof valor !== 'object' || Array.isArray(valor)
                ? [[ruta + clave, valor] as [string, unknown]]
                : claves(valor, `${ruta}${clave}.`),
        );

    it('sus tablas llevan todas las claves de createKoreUi() y sus valores', () => {
        // `messages` son los textos, y `datatable` tiene su tabla en su documento.
        const { messages: _, datatable: __, ...config } = resolveConfig();
        const reales = new Map(claves(config));
        const escritas = new Map(
            markdown
                .split(/\n\n/)
                .filter((parrafo) => parrafo.startsWith('| Clave'))
                .flatMap((parrafo) => [...tabla(parrafo, 'Clave')]),
        );

        // Opciones que no se guardan tal cual.
        expect([...escritas.keys()].sort()).toEqual([...reales.keys(), 'locale', 'messages', 'cookies'].sort());
        for (const [clave, valor] of reales) {
            const real = valor === null ? 'null' : escrito(valor);
            if (real !== undefined && clave !== 'form.editor.toolbar') expect(escritas.get(clave), clave).toBe(real);
        }
    });

    it('la barra del editor es la de fábrica', () => {
        const escrita = /toolbar: \[([^\]]+)\]/.exec(markdown)![1]!;
        expect([...escrita.matchAll(/'([^']+)'/g)].map(([, boton]) => boton)).toEqual(resolveConfig().form.editor.toolbar);
    });
});

describe('tokens', () => {
    const css = readFileSync(join(import.meta.dirname, '../theme/kore-theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media \(prefers-reduced-motion[\s\S]*?\n\}/g, '');
    const tokens = (selector: RegExp): Map<string, string> =>
        new Map([...css.matchAll(selector)].flatMap(([, bloque]) => [...bloque!.matchAll(/(--kore-[\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k!, v!.replace(/\s+/g, ' ').trim()] as const)));
    const claro = tokens(/^(?: {2}:root|\.kore-chart) \{([^}]*)\}/gm);
    const oscuro = tokens(/^ {2}\.dark, \[data-theme="dark"\] \{([^}]*)\}/gm);

    it.each(['theme/design-tokens.md', 'theme/motion.md'])('%s dice los que hay y lo que valen', (archivo) => {
        const markdown = readFileSync(join(import.meta.dirname, '../docs', archivo), 'utf8');
        const filas = markdown.split('\n').filter((l) => l.startsWith('| `--kore-')).map(celdas);
        expect(filas.length).toBeGreaterThan(5);
        for (const [nombre, segunda, tercera] of filas.map((fila) => fila.map((celda) => celda.replaceAll('`', '')))) {
            expect(claro.has(nombre!), nombre).toBe(true);
            if (segunda!.startsWith('oklch(')) {
                expect(segunda, nombre).toBe(claro.get(nombre!));
                expect(tercera, `${nombre} oscuro`).toBe(oscuro.get(nombre!) ?? claro.get(nombre!));
            } else if (!/ al \d|^—$/.test(tercera!)) expect(tercera, nombre).toBe(claro.get(nombre!));
        }
    });
});
