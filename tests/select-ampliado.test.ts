/** Lo que KoreSelect tiene de más frente a kore-ui. */
import type { VueWrapper } from '@vue/test-utils';
import { nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KoreSelect } from '../src';
import { hidratar, montar } from './helpers';

let w: VueWrapper;

function crear(props: Record<string, unknown> = {}, slots: Record<string, (p: any) => unknown> = {}) {
    w = montar(KoreSelect as never, {
        props: { label: 'Campo', 'onUpdate:modelValue': (v: unknown) => w.setProps({ modelValue: v }), ...props },
        slots: slots as never,
    }).wrapper;
}

const panel = () => document.querySelector<HTMLElement>('[data-kore-layer]')!;
const lista = () => panel().querySelector<HTMLElement>('[role="listbox"]')!;
const opciones = () => Array.from(lista().querySelectorAll<HTMLElement>('[role="option"]'));
const textos = () => opciones().map((o) => o.textContent!.trim());
const estado = () => panel().querySelector('[role="status"]')!.textContent!.trim();
const boton = (texto: string) => Array.from(panel().querySelectorAll('button')).find((b) => b.textContent!.trim() === texto);
const emitido = () => (w.emitted('update:modelValue') ?? []).map(([v]) => v);
const abierto = () => w.get('[role="combobox"]').attributes('aria-expanded') === 'true';
const avanzar = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
const activa = () => document.getElementById(document.activeElement!.getAttribute('aria-activedescendant') ?? '-')?.textContent!.trim();

async function abrir() {
    await w.get('[role="combobox"]').trigger('click');
    await avanzar();
}

async function buscar(texto: string) {
    const input = panel().querySelector<HTMLInputElement>('input[type="text"]')!;
    input.value = texto;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await nextTick();
}

async function tecla(key: string, mas: KeyboardEventInit = {}) {
    const evento = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...mas });
    document.activeElement!.dispatchEvent(evento);
    await avanzar();
    return evento;
}

async function pulsar(el: HTMLElement | undefined) {
    el!.click();
    await avanzar();
}

/** Una promesa que se resuelve desde fuera. */
function pendiente<T>() {
    let cumplir!: (v: T) => void;
    let fallar!: (e: unknown) => void;
    const promesa = new Promise<T>((a, b) => ([cumplir, fallar] = [a, b]));
    return { promesa, cumplir, fallar };
}

beforeEach(() => {
    vi.useFakeTimers();
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    // jsdom no maqueta, y sin offsetParent nada parece enfocable.
    vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body);
});

afterEach(() => {
    w?.unmount();
    vi.useRealTimers();
});

const CLIENTES = [
    { id: 1, nombre: 'Ana', plan: 'pro' },
    { id: 2, nombre: 'Luis', plan: 'free' },
];
const CLAVES = { options: CLIENTES, optionValue: 'id', optionLabel: 'nombre' };

describe('KoreSelect · slots', () => {
    it('#option recibe la opción original y su estado', async () => {
        crear({ ...CLAVES, modelValue: 2 }, {
            option: ({ option, selected, active, label }) => `${label}/${option.plan}/${selected}/${active}`,
        });
        await abrir();

        expect(textos()).toEqual(['Ana/pro/false/false', 'Luis/free/true/true']);
    });

    it('#selected sustituye al valor, y el combobox conserva su texto', async () => {
        crear({ ...CLAVES, modelValue: 1 }, { selected: ({ option }) => `★${option.plan}` });
        const valor = w.get('[role="combobox"]');
        expect(valor.get('[aria-hidden="true"]').text()).toBe('★pro');
        expect(valor.get('.sr-only').text()).toBe('Ana');
        w.unmount();

        crear({ ...CLAVES, multiple: true, modelValue: [1, 2] }, { selected: ({ option }) => `★${option.plan}` });
        expect(w.findAll('[data-kore-chip]').map((c) => c.text())).toEqual(['★pro', '★free']);
        expect(w.get('[role="combobox"]').text()).toBe('Ana, Luis');
        expect(w.find('button[aria-label="Quitar: Ana"]').exists()).toBe(true);
    });

    it('#empty recibe la búsqueda; #header y #footer, además, cómo cerrar', async () => {
        let cerrar!: () => void;
        crear({ ...CLAVES, searchable: true }, {
            empty: ({ search }) => `Nada para ${search}`,
            header: ({ search }) => `Cabecera ${search}`,
            footer: ({ close }) => ((cerrar = close), 'Pie'),
        });
        await abrir();
        await buscar('zz');
        expect(estado()).toBe('Nada para zz');
        expect(panel().textContent).toContain('Cabecera zz');
        expect(panel().textContent).toContain('Pie');

        cerrar();
        await avanzar();
        expect(abierto()).toBe(false);
        expect(document.activeElement).toBe(w.get('[role="combobox"]').element);
    });

    it('el tabulador recorre el pie antes de salir, y sus teclas son suyas', async () => {
        const { h } = await import('vue');
        crear({ ...CLAVES, searchable: true }, { footer: () => h('button', { id: 'nuevo' }, 'Nuevo') });
        await abrir();
        expect((await tecla('Tab')).defaultPrevented).toBe(true);
        expect(document.activeElement!.id).toBe('nuevo');
        expect((await tecla('Enter')).defaultPrevented).toBe(false);
        await tecla('Tab', { shiftKey: true });
        expect(document.activeElement!.getAttribute('role')).toBe('combobox');
        await tecla('Tab');

        expect((await tecla('Tab')).defaultPrevented).toBe(false);
        expect(abierto()).toBe(false);
    });

    it('con slots también se hidrata sin avisos', async () => {
        const { html } = await hidratar(KoreSelect as never, { ...CLAVES, modelValue: 1 }, {
            selected: ((p: { label: string }) => `«${p.label}»`) as never,
        });

        expect(html).toContain('«Ana»');
    });
});

describe('KoreSelect · grupos y deshabilitadas', () => {
    const GRUPOS = {
        Norte: { mty: 'Monterrey', chih: 'Chihuahua' },
        Centro: [{ value: 'cdmx', label: 'CDMX', disabled: true }, { value: 'gdl', label: 'Guadalajara' }],
    };
    const grupos = () =>
        Array.from(lista().querySelectorAll('[role="group"]'), (g) => [
            g.getAttribute('aria-label'),
            ...Array.from(g.querySelectorAll('[role="option"]'), (o) => o.textContent!.trim()),
        ]);

    it('cada grupo tiene nombre y sus opciones, y al buscar desaparecen los vacíos', async () => {
        crear({ grouped: true, options: GRUPOS, searchable: true });
        await abrir();
        expect(grupos()).toEqual([['Norte', 'Monterrey', 'Chihuahua'], ['Centro', 'CDMX', 'Guadalajara']]);

        await buscar('guada');
        expect(grupos()).toEqual([['Centro', 'Guadalajara']]);
        await tecla('ArrowDown');
        await tecla('Enter');
        expect(emitido()).toEqual(['gdl']);
        expect(w.get('[role="combobox"]').text()).toBe('Guadalajara');
    });

    it('el teclado pasa de un grupo a otro y salta las deshabilitadas', async () => {
        crear({ grouped: true, options: GRUPOS });
        await abrir();
        const vistas: unknown[] = [];
        for (let i = 0; i < 4; i++) {
            await tecla('ArrowDown');
            vistas.push(activa());
        }

        expect(vistas).toEqual(['Monterrey', 'Chihuahua', 'Guadalajara', 'Monterrey']);
    });

    it('una deshabilitada se anuncia y no se puede elegir, con la clave que se diga', async () => {
        crear({ options: [{ value: 1, label: 'A', agotado: true }, { value: 2, label: 'B' }], optionDisabled: 'agotado' });
        await abrir();
        expect(opciones().map((o) => o.getAttribute('aria-disabled'))).toEqual(['true', null]);
        await pulsar(opciones()[0]);
        expect(emitido()).toEqual([]);
        expect(abierto()).toBe(true);
        await tecla('Home');
        expect(activa()).toBe('B');
    });

    it('si todas están deshabilitadas el teclado no se cuelga', async () => {
        crear({ options: [{ value: 1, label: 'A', disabled: true }] });
        await abrir();
        await tecla('ArrowDown');

        expect(activa()).toBeUndefined();
    });

    it('en nativo, <option disabled>', () => {
        crear({ native: true, options: [{ value: 1, label: 'A', disabled: true }] });

        expect(w.get('option').attributes('disabled')).toBeDefined();
    });
});

describe('KoreSelect · lista virtual', () => {
    const muchas = (n: number, mas: (i: number) => object = () => ({})) =>
        Array.from({ length: n }, (_, i) => ({ value: i, label: `Opción ${i}`, ...mas(i) }));
    const caja = () => lista().parentElement!;

    /** jsdom no maqueta: cada fila mide según lo que lleva dentro, y la lista enseña 240 px. */
    function maquetar(alto: (fila: HTMLElement) => number) {
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
            return this.dataset.row ? alto(this) : 0;
        });
        vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(240);
    }
    /** Dónde cae una fila pintada: el hueco de arriba más lo que miden las anteriores. */
    function posicion(texto: string): { desde: number; hasta: number } | null {
        let y = 0;
        const primero = lista().firstElementChild as HTMLElement;
        if (primero.style.height) y = parseFloat(primero.style.height);
        for (const fila of lista().querySelectorAll<HTMLElement>('[data-row]')) {
            if (fila.textContent!.trim() === texto) return { desde: y, hasta: y + fila.offsetHeight };
            y += fila.offsetHeight;
        }
        return null;
    }
    const aLaVista = (texto: string) => {
        const p = posicion(texto);
        return p !== null && p.desde >= caja().scrollTop - 1 && p.hasta <= caja().scrollTop + 240;
    };

    it('«auto» pinta todas hasta cien y solo un tramo después; true y false mandan', async () => {
        const pintadas = async (n: number, virtual?: unknown) => {
            crear({ options: muchas(n), ...(virtual === undefined ? {} : { virtual }) });
            await abrir();
            const total = opciones().length;
            w.unmount();
            return total;
        };

        expect(await pintadas(100)).toBe(100);
        expect(await pintadas(101)).toBeLessThan(50);
        expect(await pintadas(101, false)).toBe(101);
        expect(await pintadas(60, true)).toBeLessThan(50);
    });

    it('con alturas distintas el teclado siempre deja la activa a la vista', async () => {
        maquetar((fila) => (fila.textContent!.includes('nota') ? 90 : 40));
        crear({ options: muchas(1000, (i) => (i % 3 ? {} : { nota: `nota ${i}` })), optionDescription: 'nota', modelValue: 500 });
        await abrir();
        expect(activa()).toBe('Opción 500');
        expect(aLaVista('Opción 500')).toBe(true);

        for (const [key, veces] of [['ArrowUp', 30], ['End', 1], ['ArrowUp', 20], ['Home', 1], ['ArrowDown', 25]] as const) {
            for (let i = 0; i < veces; i++) await tecla(key);
            expect(aLaVista(activa()!), `${key}: ${activa()}`).toBe(true);
        }
    });

    it('con grupos: nombre aunque el encabezado no esté pintado, y numeración sin contarlos', async () => {
        crear({
            grouped: true,
            options: Object.fromEntries(['A', 'B', 'C'].map((g) => [g, muchas(500).map((o) => ({ value: g + o.value, label: g + o.value }))])),
        });
        await abrir();
        await tecla('End');
        expect(activa()).toBe('C499');
        const ultima = opciones().at(-1)!;
        expect(ultima.getAttribute('aria-posinset')).toBe('1500');
        expect(ultima.getAttribute('aria-setsize')).toBe('1500');
        expect(ultima.closest('[role="group"]')!.getAttribute('aria-label')).toBe('C');

        caja().scrollTop = 28 + 500 * 32 - 100;
        caja().dispatchEvent(new Event('scroll'));
        await avanzar();
        const vistos = Array.from(lista().querySelectorAll('[role="group"]'), (g) => g.getAttribute('aria-label'));
        expect(vistos).toEqual(['A', 'B']);
        expect(textos()).toContain('B0');
    });
});

describe('KoreSelect · seleccionar todo y chips', () => {
    const LETRAS = [
        { value: 'a', label: 'Ala' }, { value: 'b', label: 'Bala' },
        { value: 'c', label: 'Cama', disabled: true }, { value: 'd', label: 'Dado' },
    ];

    it('elige todas menos las deshabilitadas, y quita solo esas', async () => {
        crear({ options: LETRAS, multiple: true, selectAll: true, modelValue: ['c'] });
        await abrir();
        await pulsar(boton('Seleccionar todo'));
        expect(emitido().at(-1)).toEqual(['c', 'a', 'b', 'd']);
        await pulsar(boton('Quitar todo'));
        expect(emitido().at(-1)).toEqual(['c']);
    });

    it('con una búsqueda activa solo toca lo que se ve', async () => {
        crear({ options: LETRAS, multiple: true, selectAll: true, searchable: true, modelValue: ['d'] });
        await abrir();
        await buscar('ala');
        await pulsar(boton('Seleccionar todo'));
        expect(emitido().at(-1)).toEqual(['d', 'a', 'b']);
        await pulsar(boton('Quitar todo'));
        expect(emitido().at(-1)).toEqual(['d']);
        await buscar('zz');
        expect(boton('Seleccionar todo') ?? boton('Quitar todo')).toBeUndefined();
    });

    it('se para en max, lo dice, y entonces ofrece quitar', async () => {
        crear({ options: LETRAS, multiple: true, selectAll: true, max: 2 });
        await abrir();
        await pulsar(boton('Seleccionar todo'));
        expect(emitido().at(-1)).toEqual(['a', 'b']);
        expect(estado()).toBe('Máximo 2');
        await pulsar(boton('Quitar todo'));
        expect(emitido().at(-1)).toEqual([]);
    });

    it('no aparece sin multiple', async () => {
        crear({ options: LETRAS, selectAll: true });
        await abrir();

        expect(boton('Seleccionar todo')).toBeUndefined();
    });

    it('maxChips resume el resto, también para un lector de pantalla', async () => {
        crear({ options: LETRAS, multiple: true, maxChips: 2, modelValue: ['a', 'b', 'd'] });
        expect(w.findAll('[data-kore-chip]')).toHaveLength(2);
        expect(w.get('[data-kore-more]').text()).toBe('1 más');
        expect(w.get('[role="combobox"]').text()).toBe('Ala, Bala, 1 más');

        await w.get('button[aria-label="Quitar: Ala"]').trigger('click');
        expect(w.findAll('[data-kore-chip]').map((c) => c.text())).toEqual(['Bala', 'Dado']);
        expect(w.find('[data-kore-more]').exists()).toBe(false);
    });
});

describe('KoreSelect · páginas y errores', () => {
    const pagina = (n: number, hasMore: boolean) => ({ options: [`p${n}-a`, `p${n}-b`], hasMore });
    const alFinal = async () => {
        lista().parentElement!.dispatchEvent(new Event('scroll'));
        await avanzar();
    };

    it('pide la página siguiente al llegar al final, y para cuando no hay más', async () => {
        const fuente = vi.fn(async (_t: string, _s: AbortSignal, page: number) => pagina(page, page < 3));
        crear({ async: fuente, minSearch: 0 });
        await abrir();
        for (let i = 0; i < 5; i++) await alFinal();

        expect(fuente.mock.calls.map(([texto, , page]) => [texto, page])).toEqual([['', 1], ['', 2], ['', 3]]);
        expect(textos()).toEqual(['p1-a', 'p1-b', 'p2-a', 'p2-b', 'p3-a', 'p3-b']);
        expect(boton('Cargar más')).toBeUndefined();
    });

    it('no pide dos veces la misma página, y una búsqueda nueva empieza por la primera', async () => {
        const espera = pendiente<unknown>();
        const fuente = vi.fn((texto: string, _s: AbortSignal, page: number) => (page === 2 ? espera.promesa : Promise.resolve(pagina(page, !texto))));
        crear({ async: fuente, minSearch: 0, debounce: 10 });
        await abrir();
        await alFinal();
        await alFinal();
        expect(fuente).toHaveBeenCalledTimes(2);
        expect(panel().querySelector('[data-kore-pages]')!.textContent).toContain('Cargando…');

        await buscar('x');
        await avanzar(10);
        espera.cumplir(pagina(2, true));
        await avanzar();
        expect(fuente.mock.calls.at(-1)!.slice(0, 1)).toEqual(['x']);
        expect(textos()).toEqual(['p1-a', 'p1-b']);
    });

    it('la flecha abajo en la última carga más y sigue en la primera nueva', async () => {
        crear({ async: async (_t: string, _s: AbortSignal, page: number) => pagina(page, page < 2), minSearch: 0 });
        await abrir();
        await tecla('End');
        await tecla('ArrowDown');

        expect(activa()).toBe('p2-a');
    });

    it('sin repetir las que ya estaban, y juntando los grupos partidos', async () => {
        const fuente = async (_t: string, _s: AbortSignal, page: number) =>
            page === 1 ? { options: { A: ['1', '2'] }, hasMore: true } : { options: { A: ['2', '3'], B: ['4'] }, hasMore: false };
        crear({ async: fuente, minSearch: 0, grouped: true });
        await abrir();
        await alFinal();

        expect(Array.from(lista().querySelectorAll('[role="group"]'), (g) => g.textContent!.replace(/\s/g, ''))).toEqual(['A123', 'B4']);
    });

    it('con una URL manda la página a partir de la segunda', async () => {
        const fetch = vi.fn(async (url: URL) => Response.json(pagina(Number(url.searchParams.get('page') ?? 1), true)));
        vi.stubGlobal('fetch', fetch);
        crear({ async: '/api', minSearch: 0 });
        await abrir();
        await alFinal();
        vi.unstubAllGlobals();

        expect(fetch.mock.calls.map(([url]) => url.search)).toEqual(['?search=', '?search=&page=2']);
    });

    it('un fallo se reintenta con el botón o con Enter', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const fuente = vi.fn().mockRejectedValueOnce(new Error('1')).mockRejectedValueOnce(new Error('2')).mockResolvedValue(['ok']);
        crear({ async: fuente, minSearch: 0 });
        await abrir();
        expect(estado()).toBe('No se pudo cargar');
        await pulsar(boton('Reintentar'));
        expect(fuente).toHaveBeenCalledTimes(2);
        await tecla('Enter');

        expect(textos()).toEqual(['ok']);
        expect(estado()).toBe('');
    });

    it('si falla una página, conserva las anteriores y no insiste sola', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        let falla = true;
        const fuente = vi.fn(async (_t: string, _s: AbortSignal, page: number) => {
            if (page === 2 && falla) throw new Error('caído');
            return pagina(page, page < 2);
        });
        crear({ async: fuente, minSearch: 0 });
        await abrir();
        for (let i = 0; i < 3; i++) await alFinal();
        expect(fuente).toHaveBeenCalledTimes(2);
        expect(textos()).toEqual(['p1-a', 'p1-b']);
        expect(panel().querySelector('[role="alert"]')!.textContent).toBe('No se pudo cargar');

        falla = false;
        await pulsar(boton('Reintentar'));
        expect(textos()).toHaveLength(4);
    });

    it('dice cuántas letras faltan', async () => {
        crear({ async: async () => ['x'], minSearch: 3, debounce: 0 });
        await abrir();
        expect(estado()).toBe('Escribe al menos 3 caracteres');
        await buscar('abc');
        await avanzar();
        expect(estado()).toBe('');
    });
});

describe('KoreSelect · filtro y creación', () => {
    it('la búsqueda ignora acentos, pero crear los distingue', async () => {
        crear({ options: ['México', 'Año'], creatable: true });
        await abrir();
        await buscar('MEXICO');
        expect(textos()).toEqual(['México', 'Crear «MEXICO»']);
        await buscar('año');
        expect(textos()).toEqual(['Año']);
    });

    it('filter recibe la opción original y lo escrito', async () => {
        crear({ ...CLAVES, searchable: true, filter: (o: { plan: string }, q: string) => o.plan === q });
        await abrir();
        await buscar('free');

        expect(textos()).toEqual(['Luis']);
    });

    it('Enter crea directamente si no hay coincidencias, y con ellas no hace nada', async () => {
        crear({ options: ['Vue', 'Vue Router'], creatable: true });
        await abrir();
        await tecla('Enter');
        await buscar('vue r');
        await tecla('Enter');
        expect(emitido()).toEqual([]);
        expect(abierto()).toBe(true);

        await buscar('Svelte');
        await tecla('Enter');
        expect(emitido()).toEqual(['Svelte']);
        expect(abierto()).toBe(false);
    });

    it('en remoto, Enter no crea mientras carga ni antes de haber buscado', async () => {
        const espera = pendiente<string[]>();
        crear({ async: () => espera.promesa, creatable: true, minSearch: 2, debounce: 10 });
        await abrir();
        await buscar('S');
        await tecla('Enter');
        await buscar('Svelte');
        await tecla('Enter');
        await avanzar(10);
        await tecla('Enter');
        expect(emitido()).toEqual([]);

        espera.cumplir([]);
        await avanzar();
        await tecla('Enter');
        expect(emitido()).toEqual(['Svelte']);
    });

    it('creatable como función: espera, no repite, y elige la opción devuelta con su valor', async () => {
        const espera = pendiente<object>();
        const alta = vi.fn(() => espera.promesa);
        crear({ ...CLAVES, creatable: alta });
        await abrir();
        await buscar(' Eva ');
        await tecla('ArrowDown');
        await tecla('Enter');
        await tecla('Enter');
        expect(alta.mock.calls).toEqual([['Eva']]);
        expect(opciones()[0]!.getAttribute('aria-busy')).toBe('true');
        expect(emitido()).toEqual([]);

        espera.cumplir({ id: 33, nombre: 'Eva', plan: 'pro' });
        await avanzar();
        expect(emitido()).toEqual([33]);
        expect(w.get('[role="combobox"]').text()).toBe('Eva');
        expect(abierto()).toBe(false);
    });

    it('si falla lo dice y deja repetir; si devuelve null no elige nada', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const alta = vi.fn().mockRejectedValueOnce(new Error('422')).mockResolvedValue(null);
        crear({ ...CLAVES, creatable: alta });
        await abrir();
        await buscar('Eva');
        await pulsar(opciones()[0]);
        expect(estado()).toContain('No se pudo completar la acción');
        await pulsar(opciones()[0]);

        expect(estado()).not.toContain('No se pudo completar');
        expect(emitido()).toEqual([]);
        expect(abierto()).toBe(true);
    });

    it('elegir otra mientras se crea gana, y la creada queda en la lista', async () => {
        const espera = pendiente<object>();
        crear({ ...CLAVES, creatable: () => espera.promesa });
        await abrir();
        await buscar('Eva');
        await pulsar(opciones()[0]);
        await buscar('');
        await pulsar(opciones()[0]);
        espera.cumplir({ id: 33, nombre: 'Eva' });
        await avanzar();
        expect(emitido()).toEqual([1]);
        await abrir();
        expect(textos()).toEqual(['Ana', 'Luis', 'Eva']);
    });
});

describe('KoreSelect · expose', () => {
    it('open, close y focus', async () => {
        crear(CLAVES);
        const api = w.vm as unknown as { open(): void; close(): void; focus(): void };
        api.focus();
        expect(document.activeElement).toBe(w.get('[role="combobox"]').element);
        api.open();
        await avanzar();
        expect(abierto()).toBe(true);
        api.close();
        await avanzar();
        expect(abierto()).toBe(false);
    });
});
