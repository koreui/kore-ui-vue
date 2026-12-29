/** Los fallos que encontró la revisión de `KoreDataTable`. */
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, reactive } from 'vue';
import { createKoreUi, KoreDataTable, type KoreColumn, type KoreTableFilter } from '../src';
import { resolveConfig } from '../src/config';
import { aggregateRows, filterRows, sortRows } from '../src/utils/table-local';
import { clashingNames, newQuery, writeTableQuery } from '../src/utils/table-query';
import { cellText, safeHref, toCsv } from '../src/utils/table-values';

const pagina = reactive({ url: '/lista' });
const get = vi.fn();
vi.mock('@inertiajs/vue3', () => ({
    usePage: () => pagina,
    router: {
        get: (...args: unknown[]) => get(...args),
        on: (name: string, listener: (event: any) => void) => {
            document.addEventListener(`inertia:${name}`, listener);
            return () => document.removeEventListener(`inertia:${name}`, listener);
        },
    },
}));

const config = resolveConfig();
const gente = [1, 2, 3, 4, 5].map((id) => ({ id, n: `F${id}`, v: id * 3 }));
type Fila = (typeof gente)[number];
const columnas: KoreColumn<any>[] = [
    { key: 'n', label: 'N', sortable: true, editable: true },
    { key: 'v', label: 'V', type: 'number', sortable: true, editable: true },
];

let abierta: VueWrapper | undefined;
afterEach(() => {
    abierta?.unmount();
    abierta = undefined;
    vi.useRealTimers();
    document.body.innerHTML = '';
});
beforeEach(() => localStorage.clear());

/** Con el `v-model` que devuelve un padre de verdad. */
function tabla(props: Record<string, unknown> = {}, modelos: string[] = [], slots = {}): VueWrapper {
    const vuelta = Object.fromEntries(modelos.map((m) => [`onUpdate:${m}`, (valor: unknown) => abierta!.setProps({ [m]: valor })]));
    abierta = mount(KoreDataTable as any, { props: { columns: columnas, rows: gente, ...vuelta, ...props }, slots, attachTo: document.body, global: { plugins: [createKoreUi()] } }) as VueWrapper;
    return abierta;
}
const boton = (texto: string): HTMLElement => [...document.querySelectorAll<HTMLElement>('button, [role^="menuitem"]')].find((b) => b.textContent!.trim() === texto || b.getAttribute('aria-label') === texto)!;
const pulsar = async (texto: string): Promise<void> => {
    boton(texto).click();
    await flushPromises();
};
const celda = (w: VueWrapper, fila: number, columna = 0) => w.findAll('tbody tr[data-row]')[fila]!.findAll('td[data-cell]')[columna]!;
async function abrir(w: VueWrapper, fila = 0, columna = 0) {
    await celda(w, fila, columna).find('[data-edit]').trigger('click');
    return celda(w, fila, columna).find<HTMLInputElement>('input, textarea, select');
}
const tecla = (key: string) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

describe('selección', () => {
    const bulkActions = [{ label: 'x', run: () => {} }];
    it('quitar una tras «todas» deja las de esta página, con `v-model`', async () => {
        const w = tabla({ bulkActions, query: { page: 2, perPage: 2 }, allSelected: true, selected: [1, 2], perPageOptions: [2] }, ['selected', 'allSelected']);
        await w.findAll('tbody input[type="checkbox"]')[0]!.trigger('click');
        await nextTick();
        expect(w.props()).toMatchObject({ selected: [4], allSelected: false });
    });
    it('«todas» cuenta solo las que se pueden elegir', async () => {
        const w = tabla({ bulkActions, selectable: (f: Fila) => f.id > 2, selected: [3, 4, 5] }, ['selected']);
        expect(boton('Seleccionar los 5')).toBeUndefined();
        expect(boton('Seleccionar los 3')).toBeUndefined();
        await w.setProps({ query: { perPage: 4 }, selected: [3, 4] });
        expect(boton('Seleccionar los 3')).toBeTruthy();
    });
    it('una fila que se borra deja de estar elegida', async () => {
        const w = tabla({ bulkActions, selected: [1, 2] }, ['selected']);
        await w.setProps({ rows: gente.slice(1) });
        expect((w.props() as any).selected).toEqual([2]);
    });
    it('lo elegido mientras corre una acción se queda', async () => {
        let acabar = (): void => {};
        const w = tabla({ selected: [1], bulkActions: [{ label: 'Archivar', run: () => new Promise<void>((si) => (acabar = si)) }] }, ['selected']);
        await pulsar('Acciones');
        await pulsar('Archivar');
        await w.setProps({ selected: [1, 4] });
        acabar();
        await flushPromises();
        expect((w.props() as any).selected).toEqual([4]);
    });
});

describe('edición', () => {
    it.each([
        ['una fecha con hora', { type: 'date' }, '2026-01-02T10:30:00Z'],
        ['un `Date`', { type: 'date' }, new Date('2026-01-02T10:30:00Z')],
        ['un decimal que llega como texto', { type: 'number' }, '10.50'],
        ['un texto con saltos', {}, 'uno\r\ndos'],
        ['un valor que no está entre las opciones', { editable: { options: [{ value: 'a', label: 'A' }] } }, 'z'],
    ])('abrir y salir de %s no guarda nada', async (_, columna, valor) => {
        const saveCell = vi.fn();
        const w = tabla({ columns: [{ key: 'x', label: 'X', editable: true, ...columna }], rows: [{ id: 1, x: valor }], saveCell });
        const campo = await abrir(w);
        expect(campo.element.value).not.toBe('');
        campo.element.blur();
        await nextTick();
        expect(saveCell).not.toHaveBeenCalled();
        expect(w.find('[data-edit]').exists()).toBe(true);
    });
    it('lo escrito aguanta un error, otros datos y otro orden, y salir sí guarda', async () => {
        const saveCell = vi.fn();
        const w = tabla({ saveCell, columns: [{ key: 'n', label: 'N', editable: { validate: (v: string) => (v.length < 3 ? 'Corto' : null) } }] });
        let campo = await abrir(w);
        await campo.setValue('ab');
        await campo.trigger('keydown', { key: 'Enter' });
        expect(campo.element.value).toBe('ab');
        await campo.setValue('abc');
        await w.setProps({ rows: [...gente].reverse().map((f) => ({ ...f })) });
        campo = w.find('td input');
        expect(campo.element.value).toBe('abc');
        expect(document.activeElement).toBe(campo.element);
        expect(saveCell).not.toHaveBeenCalled();
        campo.element.blur();
        expect(saveCell).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 1 }), 'n', 'abc');
    });
    it('el velo de carga no le quita el foco', async () => {
        vi.useFakeTimers();
        const w = tabla();
        await abrir(w);
        await w.setProps({ loading: true });
        await vi.advanceTimersByTimeAsync(300);
        expect(w.find('[inert]').exists()).toBe(false);
        await w.find('td input').trigger('keydown', { key: 'Escape' });
        expect(w.find('[inert]').exists()).toBe(true);
    });
    it('un número a medias no borra el que había', async () => {
        const saveCell = vi.fn();
        const w = tabla({ saveCell });
        const campo = await abrir(w, 0, 1);
        Object.defineProperty(campo.element, 'validity', { value: { badInput: true } });
        await campo.trigger('keydown', { key: 'Enter' });
        expect(saveCell).not.toHaveBeenCalled();
        expect(w.find('td [role="alert"]').text()).toBe('Escribe un número');
    });
    it('un rechazo no se lleva el foco de donde se esté escribiendo, y su error se va al abrir otra', async () => {
        let fallar = (_: Error): void => {};
        const w = tabla({ saveCell: () => new Promise((_, no) => (fallar = no)) });
        const campo = await abrir(w);
        await campo.setValue('mal');
        await campo.trigger('keydown', { key: 'Enter' });
        const buscador = w.find<HTMLInputElement>('input[type="search"]').element;
        buscador.focus();
        fallar(new Error('Ya existe'));
        await flushPromises();
        expect(w.find<HTMLInputElement>('td input').element.value).toBe('mal');
        expect(document.activeElement).toBe(buscador);
        await abrir(w, 1);
        expect(w.text()).not.toContain('Ya existe');
    });
    it('si la fila desaparece, no queda nada abierto ni se guarda', async () => {
        const saveCell = vi.fn();
        const w = tabla({ saveCell });
        await (await abrir(w)).setValue('zzz');
        await w.setProps({ rows: gente.slice(1) });
        await w.setProps({ rows: gente });
        expect(w.find('td input').exists()).toBe(false);
        expect(saveCell).not.toHaveBeenCalled();
    });
    it('en una lista, las flechas no guardan solas', async () => {
        const saveCell = vi.fn();
        const w = tabla({ saveCell, columns: [{ key: 'n', label: 'N', editable: { options: gente.map(({ n }) => ({ value: n, label: n })) } }] });
        let campo = await abrir(w);
        await campo.trigger('keydown', { key: 'ArrowDown' });
        await campo.setValue('F2');
        expect(saveCell).not.toHaveBeenCalled();
        await campo.trigger('keydown', { key: 'Enter' });
        expect(saveCell).toHaveBeenLastCalledWith(gente[0], 'n', 'F2');
        await flushPromises();
        campo = await abrir(w);
        await campo.trigger('pointerdown');
        await campo.setValue('F3');
        expect(saveCell).toHaveBeenLastCalledWith(gente[0], 'n', 'F3');
    });
});

describe('orden, filtros y dirección', () => {
    it('el orden de fábrica cambia de sentido, no lleva pastilla y no se suma a otro', async () => {
        const defaultSorts = [{ key: 'v', direction: 'desc' }];
        const w = tabla({ defaultSorts, query: { sorts: defaultSorts } }, ['query']);
        const orden = () => (w.props() as any).query.sorts;
        expect(w.text()).not.toContain('Ordenado por');
        await pulsar('Ordenar por V');
        expect(orden()).toEqual([{ key: 'v', direction: 'asc' }]);
        await pulsar('Ordenar por V');
        await pulsar('Ordenar por N');
        expect(orden()).toEqual([{ key: 'n', direction: 'asc' }]);
    });
    it('ordena por lo que valen los números en texto y las fechas', () => {
        const ordenar = (type: 'number' | 'date', valores: unknown[]) =>
            sortRows(valores.map((x) => ({ x })), newQuery({ sorts: [{ key: 'x', direction: 'asc' }] }, 25), [{ key: 'x', type }], config).map(({ x }) => x);
        expect(ordenar('number', ['9.5', '1234.50', '-10.00', '9.25', '-500.50'])).toEqual(['-500.50', '-10.00', '9.25', '9.5', '1234.50']);
        expect(ordenar('number', [3, NaN, 1, 2])).toEqual([1, 2, 3, NaN]);
        expect(ordenar('date', ['2026-01-02T00:00:00+02:00', '2026-01-01T23:00:00Z'])).toEqual(['2026-01-02T00:00:00+02:00', '2026-01-01T23:00:00Z']);
    });
    it('el filtro de fecha busca el día que se ve', () => {
        const columna: KoreColumn = { key: 'f', type: 'date', timezone: 'America/Mexico_City' };
        const buscar = (f: unknown, dia: string) => filterRows([{ f }], newQuery({ filters: { f: dia } }, 25), [columna], [{ key: 'f', label: 'F', type: 'date' }], config).length;
        expect(buscar('2026-01-02T02:00:00Z', '2026-01-01')).toBe(1);
        expect(buscar('2026-01-02T02:00:00Z', '2026-01-02')).toBe(0);
        expect(buscar(Date.UTC(2026, 0, 2, 18), '2026-01-02')).toBe(1);
        expect(buscar('2026-01-02', '2026-01-02')).toBe(1);
    });
    it('el mínimo y el máximo de una columna de fechas son fechas', () => {
        const filas = [{ f: '2026-05-01' }, { f: new Date('2026-01-01T00:00:00Z') }, { f: null }];
        expect(aggregateRows({ key: 'f', type: 'date', aggregate: 'max' }, filas)).toBe('2026-05-01');
        expect(aggregateRows({ key: 'f', type: 'date', aggregate: 'sum' }, filas)).toBeNull();
        const w = tabla({ rows: [{ id: 1, f: '2026-05-01' }], columns: [{ key: 'f', type: 'date', aggregate: 'max', dateFormat: { dateStyle: 'long' } }] });
        expect(w.find('tfoot').text()).toBe('1 de mayo de 2026');
    });
    it('dos filtros en la misma tarea llegan los dos', async () => {
        const filters: KoreTableFilter[] = [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }];
        const w = tabla({ filters, filterLayout: 'inline', query: {} }, ['query'], {
            'filter-a': ({ set }: any) => h('button', { onClick: () => set('1') }, 'uno'),
            'filter-b': ({ set }: any) => h('button', { onClick: () => set('2') }, 'dos'),
        });
        boton('uno').click();
        boton('dos').click();
        await nextTick();
        expect((w.props() as any).query.filters).toEqual({ a: '1', b: '2' });
    });
    it('limpiar los filtros gana a lo que se está escribiendo', async () => {
        vi.useFakeTimers();
        const w = tabla({ filters: [{ key: 'n', label: 'Nombre' }], filterLayout: 'inline', query: { filters: { n: 'F1' } } }, ['query']);
        await w.findAll('input').find((i) => (i.element as HTMLInputElement).value === 'F1')!.setValue('F12');
        boton('Limpiar filtros').click();
        await vi.advanceTimersByTimeAsync(1000);
        expect((w.props() as any).query.filters).toEqual({});
    });
    it('una vista de cuando el filtro era de otro tipo no lo rompe', async () => {
        const views = [{ id: 'x', name: 'Vieja', hidden: [], pins: {}, query: { search: '', sorts: [], perPage: 25, filters: { v: 'texto', ya: 'no' } } }];
        const w = tabla({ filters: [{ key: 'v', label: 'V', type: 'number-range' }], views, savedViews: true, query: {} }, ['query']);
        await pulsar('Vistas');
        await pulsar('Vieja');
        expect((w.props() as any).query.filters).toEqual({});
    });
    it('los nombres que se pisan se avisan, y el ancla se conserva', () => {
        const filtros: KoreTableFilter[] = [{ key: 'page', label: '' }, { key: 'r', label: '', type: 'number-range' }, { key: 'r_min', label: '', type: 'number' }, { key: 'x', label: '' }];
        expect(clashingNames(filtros)).toEqual(['page', 'r_min']);
        expect(writeTableQuery('/u?a=1#sec', newQuery({ page: 2 }, 25), { perPage: 25 })).toBe('/u?a=1&page=2#sec');
    });
    it('si el padre no acepta el tamaño, la lista no miente', async () => {
        const w = tabla({ query: { perPage: 25 }, 'onUpdate:query': () => {}, perPageOptions: [10, 25] });
        await w.find('select').setValue('10');
        await nextTick();
        expect(w.find('select').element.value).toBe('25');
    });
});

describe('pintar', () => {
    it('una dirección con código no llega al enlace, ni con caracteres de control', () => {
        for (const mala of ['javascript:alert(1)', 'java\tscript:alert(1)', '\u0001 JAVASCRIPT:x', 'data:text/html,x']) expect(safeHref(mala)).toBeUndefined();
        expect(safeHref('/a?b=javascript:1')).toBe('/a?b=javascript:1');
        const w = tabla({ columns: [{ key: 'x', label: 'Acciones', type: 'actions', display: 'inline', actions: [{ label: 'Ir', href: (f: Fila) => (f.id === 1 ? 'java\nscript:alert(1)' : '/ok') }] }] });
        expect(w.findAll('tbody a')).toHaveLength(4);
        expect(w.find('tbody button').attributes('aria-disabled')).toBe('true');
    });
    it('un importe negativo no es una fórmula en el CSV', () => {
        const columns: KoreColumn[] = [{ key: 'n', type: 'number', currency: 'MXN', locale: 'es-MX' }, { key: 't' }];
        expect(toCsv(columns, [{ n: -500.5, t: '-1+cmd' }, { n: '=1', t: '' }], config)).toBe("\uFEFFn,t\r\n-$500.50,'-1+cmd\r\n'=1,");
    });
    it('la fecha con zona de Rust se entiende', () => {
        expect(cellText({ key: 'd', type: 'date', timezone: 'America/Mexico_City', dateFormat: { dateStyle: 'long' } }, { d: '2026-01-01T20:00:00-06:00[America/Mexico_City]' }, config)).toBe('1 de enero de 2026');
    });
    it('Intro abre la celda marcada aunque el foco siga en otra', async () => {
        const w = tabla();
        celda(w, 0).find<HTMLElement>('[data-edit]').element.focus();
        tecla('ArrowDown');
        tecla('ArrowDown');
        tecla('Enter');
        await nextTick();
        expect(celda(w, 1).find('input').exists()).toBe(true);
        expect(celda(w, 0).find('input').exists()).toBe(false);
    });
});

describe('useTableVisit', () => {
    const visitas: any[] = [];
    const emitir = (name: string, visit: any): boolean => document.dispatchEvent(new CustomEvent(`inertia:${name}`, { cancelable: true, detail: { visit } }));
    let enVuelo: any = null;
    const fin = (visit: any, extra = {}): void => {
        enVuelo = null;
        Object.assign(visit, extra);
        emitir('finish', visit);
        visit.onFinish?.(visit);
    };
    const pedir = (url: string, options: any = {}): any => {
        const visit = { method: 'get', async: false, prefetch: false, only: [], ...options, url: new URL(url, 'http://x') };
        if (!emitir('before', visit)) return null;
        if (enVuelo && !visit.async) fin(enVuelo, { interrupted: true });
        if (!visit.async) enVuelo = visit;
        visitas.push(visit);
        emitir('start', visit);
        visit.onStart?.();
        return visit;
    };
    const llega = async (visit: any): Promise<void> => {
        pagina.url = visit.url.pathname + decodeURIComponent(visit.url.search);
        fin(visit);
        await nextTick();
    };
    async function montar(...opciones: any[]): Promise<any[]> {
        const { useTableVisit } = await import('../src/inertia/table-visit');
        const tablas: any[] = [];
        abierta = mount(defineComponent({ setup: () => (tablas.push(...opciones.map((o) => useTableVisit(o))), () => h('i')) }), { global: { plugins: [createKoreUi()] } });
        return tablas;
    }
    const cambiar = (t: any, patch: object): void => t['onUpdate:query'](patch);

    beforeEach(() => {
        pagina.url = '/lista';
        visitas.length = 0;
        enVuelo = null;
        get.mockImplementation((url: string, _: unknown, options: any) => void pedir(url, options));
    });

    it('dos tablas a la vez piden lo de las dos', async () => {
        const [a, b] = await montar({ name: 'a', only: ['as'] }, { name: 'b', only: ['bs'] });
        cambiar(a, { page: 2 });
        cambiar(b, { page: 3 });
        expect(visitas.at(-1)).toMatchObject({ only: ['bs', 'as'] });
        expect(visitas.at(-1).url.search).toBe('?a_page=2&b_page=3');
        expect(a.loading).toBe(true);
        await llega(visitas.at(-1));
        expect([a.query.page, b.query.page, a.loading, b.loading]).toEqual([2, 3, false, false]);
    });
    it('una visita vetada deja la tabla como estaba', async () => {
        const [t] = await montar({});
        const vetar = (event: Event): void => event.preventDefault();
        document.addEventListener('inertia:before', vetar);
        cambiar(t, { page: 2 });
        document.removeEventListener('inertia:before', vetar);
        expect([t.query.page, t.loading]).toEqual([1, false]);
        cambiar(t, { page: 2 });
        await llega(visitas.at(-1));
        expect(t.query.page).toBe(2);
    });
    it('lo que se estaba escribiendo no cancela un enlace a otra página', async () => {
        const [t] = await montar({ filters: [{ key: 'n', label: 'N' }] });
        pedir('/otra');
        cambiar(t, { filters: { n: 'F1' } });
        expect(visitas).toHaveLength(1);
        abierta!.unmount();
        abierta = undefined;
        cambiar(t, { filters: { n: 'F2' } });
        expect(visitas).toHaveLength(1);
    });
    it('la página corregida ocupa el sitio de la que no existe', async () => {
        pagina.url = '/lista?page=5';
        const [t] = await montar({});
        t.onCorrectPage();
        cambiar(t, { page: 4 });
        expect(visitas.at(-1).replace).toBe(true);
        await llega(visitas.at(-1));
        cambiar(t, { page: 3 });
        expect(visitas.at(-1).replace).toBe(false);
    });
    it('con `async`, la respuesta vieja se cancela', async () => {
        const cancelar = vi.fn();
        get.mockImplementation((url: string, _: unknown, options: any) => (options.onCancelToken({ cancel: cancelar }), void pedir(url, options)));
        const [t] = await montar({ visit: { async: true } });
        cambiar(t, { page: 2 });
        cambiar(t, { page: 3 });
        expect(cancelar).toHaveBeenCalledOnce();
    });
    it('en un layout que no se desmonta sigue a la página que haya', async () => {
        const [t] = await montar({});
        pagina.url = '/otra?page=3';
        await nextTick();
        expect(t.query.page).toBe(3);
        cambiar(t, { sorts: [{ key: 'n', direction: 'asc' }], page: 1 });
        expect(visitas.at(-1).url.pathname).toBe('/otra');
    });
    it('el espacio que se acaba de escribir no se pierde', async () => {
        const [t] = await montar({ filters: [{ key: 'n', label: 'N' }] });
        cambiar(t, { filters: { n: 'ana ' } });
        await llega(visitas.at(-1));
        expect(t.query.filters.n).toBe('ana ');
    });
    it('avisa de un filtro que se llama como un parámetro suyo', async () => {
        const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
        await montar({ filters: [{ key: 'page', label: 'P' }] });
        expect(aviso).toHaveBeenCalledWith(expect.stringContaining('page'));
        aviso.mockRestore();
    });
});
