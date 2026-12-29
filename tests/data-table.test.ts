import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { createKoreUi, KoreConfirm, KoreDataTable, KorePagination, readTableQuery, writeTableQuery, type KoreColumn, type KoreTableFilter } from '../src';
import { resolveConfig } from '../src/config';
import { aggregateRows, filterRows, sortRows } from '../src/utils/table-local';
import { newQuery } from '../src/utils/table-query';
import { cellText, formatRelative, toCsv } from '../src/utils/table-values';

const filters: KoreTableFilter[] = [
    { key: 'nombre', label: 'Nombre' },
    { key: 'pais', label: 'País', type: 'multiselect', options: [{ value: 1, label: 'México' }, { value: 2, label: 'Perú' }] },
    { key: 'rol', label: 'Rol', type: 'select', options: [{ value: 'admin', label: 'Administrador' }, { value: 'user', label: 'Usuario' }] },
    { key: 'activo', label: 'Activo', type: 'boolean' },
    { key: 'edad', label: 'Edad', type: 'number-range' },
    { key: 'alta', label: 'Alta', type: 'date-range' },
];
const url = { filters, perPage: 25 };

describe('la dirección', () => {
    it('va y vuelve igual, y deja los parámetros que no son suyos', () => {
        const query = newQuery({
            search: 'ana & co', sorts: [{ key: 'edad', direction: 'desc' }, { key: 'nombre', direction: 'asc' }], page: 3, perPage: 50, preset: 'x',
            filters: { nombre: 'a,b', pais: [1, 2], rol: 'admin', activo: false, edad: { min: 0, max: null }, alta: ['2026-01-02', '2026-02-03'] },
        }, 25);
        const escrita = writeTableQuery('/usuarios?tab=2&q=viejo&page=9&pais[0]=1', query, url);
        expect(escrita).toBe('/usuarios?tab=2&q=ana+%26+co&nombre=a,b&pais[]=1&pais[]=2&rol=admin&activo=0&edad_min=0&alta_from=2026-01-02&alta_to=2026-02-03&sort=-edad,nombre&per_page=50&preset=x&page=3');
        expect(readTableQuery(escrita, url)).toEqual(query);
    });
    it('lo que no vale se ignora', () => {
        const leida = readTableQuery('/u?page=-3&per_page=abc&pais[]=9&pais[]=2&rol=root&activo=quizá&edad_min=x&alta_from=ayer&sort=,-,a,-a', url);
        expect(leida).toEqual({ search: '', sorts: [{ key: 'a', direction: 'asc' }], filters: { pais: [2] }, page: 1, perPage: 25, preset: null, cursor: null });
    });
    it('dos tablas no se pisan, y lo que hace el servidor solo no se escribe', () => {
        const opciones = { ...url, name: 'altas', defaults: { sorts: [{ key: 'id', direction: 'desc' as const }], perPage: 10 } };
        const base = readTableQuery('/u?page=4', opciones);
        expect(base).toMatchObject({ page: 1, perPage: 10, sorts: [{ key: 'id', direction: 'desc' }] });
        expect(writeTableQuery('/u?page=4', { ...base, page: 2 }, opciones)).toBe('/u?page=4&altas_page=2');
        expect(writeTableQuery('/u?altas_page=2', base, opciones)).toBe('/u');
    });
    it('Inertia y PHP numeran las listas', () => {
        expect(readTableQuery('/u?pais%5B0%5D=2&pais%5B1%5D=1', url).filters.pais).toEqual([2, 1]);
    });
});

const gente = [
    { id: 1, nombre: 'Álvaro', edad: 30, pais: 1, rol: 'admin', activo: true, alta: '2026-01-10', web: 'https://a.example' },
    { id: 2, nombre: 'beatriz', edad: null, pais: 2, rol: 'user', activo: false, alta: '2026-02-10', web: 'javascript:alert(1)' },
    { id: 3, nombre: 'Carlos 10', edad: 9, pais: 1, rol: 'user', activo: true, alta: '2026-03-10', web: null },
    { id: 4, nombre: 'Carlos 9', edad: 100, pais: 2, rol: 'user', activo: true, alta: '2026-04-10', web: '=1+1' },
];
type Persona = (typeof gente)[number];
const columnas: KoreColumn<Persona>[] = [
    { key: 'nombre', label: 'Nombre', sortable: true },
    { key: 'edad', label: 'Edad', type: 'number', sortable: true, aggregate: 'sum' },
    { key: 'rol', label: 'Rol', type: 'badge', labels: { admin: 'Administrador' }, colors: { admin: 'success' } },
    { key: 'alta', label: 'Alta', type: 'date' },
];
const config = resolveConfig();

describe('en el navegador', () => {
    const buscar = (partial: object) => filterRows(gente, newQuery(partial, 25), columnas, filters, config).map(({ id }) => id);
    it('busca sin acentos ni mayúsculas, en lo que se ve', () => {
        expect(buscar({ search: 'alva' })).toEqual([1]);
        expect(buscar({ search: 'administrador' })).toEqual([1]);
        // La edad de Carlos 10 es 9, pero en los números no se busca si no se pide.
        expect(buscar({ search: 'carlos 9' })).toEqual([4]);
    });
    it('cada tipo de filtro', () => {
        expect(buscar({ filters: { pais: [2] } })).toEqual([2, 4]);
        expect(buscar({ filters: { activo: false } })).toEqual([2]);
        // Sin edad no se tienen cero años.
        expect(buscar({ filters: { edad: { min: 0, max: 30 } } })).toEqual([1, 3]);
        expect(buscar({ filters: { alta: ['2026-02-10', '2026-03-10'] } })).toEqual([2, 3]);
        expect(buscar({ filters: { alta: ['2026-03-01', null], rol: 'user' } })).toEqual([3, 4]);
    });
    it('ordena números, textos con números y deja lo vacío al final en los dos sentidos', () => {
        const ordenar = (...sorts: string[]) => sortRows(gente, newQuery({ sorts: sorts.map((s) => ({ key: s.replace('-', ''), direction: s.startsWith('-') ? 'desc' : 'asc' })) }, 25), columnas, config).map(({ id }) => id);
        expect(ordenar('edad')).toEqual([3, 1, 4, 2]);
        expect(ordenar('-edad')).toEqual([4, 1, 3, 2]);
        expect(ordenar('nombre')).toEqual([1, 2, 4, 3]);
        expect(ordenar('pais', '-edad')).toEqual([1, 3, 4, 2]);
    });
    it('suma sin ruido', () => {
        expect(aggregateRows({ key: 'n', aggregate: 'sum' }, [{ n: 0.1 }, { n: 0.2 }, { n: null }])).toBe(0.3);
        expect(aggregateRows({ key: 'n', aggregate: 'avg' }, [{ n: 1 }, { n: 2 }, { n: null }])).toBe(1.5);
        expect(aggregateRows({ key: 'n', aggregate: 'max' }, [])).toBeNull();
    });
    it('el CSV no lleva fórmulas y respeta los negativos', () => {
        const csv = toCsv([{ key: 'web', label: 'Web' }, { key: 'n', label: 'N, "x"' }], [{ web: '=1+1', n: -5 }, { web: 'a\nb', n: null }], config);
        expect(csv).toBe('\uFEFFWeb,"N, ""x"""\r\n\'=1+1,-5\r\n"a\nb",');
    });
    it('una fecha sin hora no cambia de día, y la relativa cuenta por días', () => {
        expect(cellText({ key: 'd', type: 'date', dateFormat: { dateStyle: 'long' } }, { d: '2026-03-01' }, config)).toBe('1 de marzo de 2026');
        expect(cellText({ key: 'd', type: 'date', timezone: 'America/Mexico_City', dateFormat: { dateStyle: 'long' } }, { d: '2026-03-01T03:00:00Z' }, config)).toBe('28 de febrero de 2026');
        expect(cellText({ key: 'd', type: 'date' }, { d: 'nada' }, config)).toBe('nada');
        const ahora = new Date(2026, 2, 10, 10).getTime();
        expect([formatRelative('2026-03-10', 'es', ahora), formatRelative('2026-03-09', 'es', ahora), formatRelative('2026-03-11', 'es', ahora)]).toEqual(['hoy', 'ayer', 'mañana']);
    });
});

let abierta: VueWrapper | undefined;
afterEach(() => {
    abierta?.unmount();
    document.body.innerHTML = '';
});
beforeEach(() => localStorage.clear());

function tabla(props: Record<string, unknown> = {}, slots: Record<string, any> = {}): VueWrapper {
    abierta = mount(KoreDataTable as any, { props: { columns: columnas, rows: gente, ...props }, slots, attachTo: document.body, global: { plugins: [createKoreUi()] } }) as VueWrapper;
    return abierta;
}
const filas = (w: VueWrapper): string[] => w.findAll('tbody tr[data-row]').map((tr) => tr.find('td[data-cell]').text());
const boton = (texto: string): HTMLElement => [...document.querySelectorAll<HTMLElement>('button, [role^="menuitem"]')].find((b) => b.textContent!.trim() === texto || b.getAttribute('aria-label') === texto)!;
const pulsar = async (texto: string): Promise<void> => {
    expect(boton(texto), texto).toBeTruthy();
    boton(texto).click();
    await flushPromises();
};

describe('KoreDataTable con una lista', () => {
    it('ordena, anuncia el sentido y suma al pie todo lo filtrado', async () => {
        const w = tabla({ perPageOptions: [2, 25], query: { perPage: 2 } });
        expect(filas(w)).toEqual(['Álvaro', 'beatriz']);
        expect(w.find('tfoot').text()).toContain('139');
        expect(w.text()).toContain('Mostrando 1 a 2 de 4 resultados');
    });
    it('sin `v-model:query` se apaña sola', async () => {
        const w = tabla();
        await pulsar('Ordenar por Edad');
        expect(filas(w)).toEqual(['Carlos 10', 'Álvaro', 'Carlos 9', 'beatriz']);
        expect(w.findAll('th')[1]!.attributes('aria-sort')).toBe('ascending');
        await pulsar('Ordenar por Edad');
        expect(filas(w)[0]).toBe('Carlos 9');
        await pulsar('Ordenar por Nombre');
        expect(w.text()).toContain('Ordenado por');
        await pulsar('Quitar el orden Edad');
        expect(filas(w)).toEqual(['Álvaro', 'beatriz', 'Carlos 9', 'Carlos 10']);
        await pulsar('Limpiar ordenamiento');
        expect(filas(w)[2]).toBe('Carlos 10');
    });
    it('un orden cada vez con `multi-sort` apagado', async () => {
        const w = tabla({ multiSort: false });
        await pulsar('Ordenar por Edad');
        await pulsar('Ordenar por Nombre');
        expect(w.emitted('update:query')!.at(-1)![0]).toMatchObject({ sorts: [{ key: 'nombre', direction: 'asc' }] });
    });
    it('un filtro sale en su pastilla, y al quitarlo vuelve todo', async () => {
        const w = tabla({ filters, query: { filters: { pais: [2], edad: { min: 50, max: null } } } });
        expect(filas(w)).toEqual(['Carlos 9']);
        expect(w.text()).toContain('País: Perú');
        expect(w.text()).toContain('Edad: ≥ 50');
        await pulsar('Quitar el filtro Edad: ≥ 50');
        expect(w.emitted('update:query')![0]![0]).toMatchObject({ filters: { pais: [2] }, page: 1 });
    });
    it('los filtros guardados se ponen, se quitan y uno puede ser el de fábrica', async () => {
        const presets = [{ key: 'm', label: 'Mexicanos', filters: { pais: [1] }, default: true, count: 1200 }, { key: 'a', label: 'Mayores', sorts: [{ key: 'edad', direction: 'desc' }] }, { key: 'z', label: 'Oculto', hidden: true }];
        const w = tabla({ filters, presets });
        expect(filas(w)).toEqual(['Álvaro', 'Carlos 10']);
        expect(w.text()).not.toContain('Oculto');
        boton('Mayores').click();
        await nextTick();
        expect(filas(w)[0]).toBe('Carlos 9');
        expect(boton('Mayores').getAttribute('aria-pressed')).toBe('true');
        await pulsar('Limpiar el filtro guardado');
        expect(filas(w)).toHaveLength(4);
    });
    it('elige filas, todas las que coinciden y un tramo con mayúsculas', async () => {
        const run = vi.fn();
        const w = tabla({ bulkActions: [{ label: 'Archivar', run }], query: { perPage: 2, page: 1 }, perPageOptions: [2] });
        const casillas = () => w.findAll<HTMLInputElement>('input[type="checkbox"]');
        await casillas()[0]!.trigger('click');
        expect(w.text()).toContain('2 seleccionado(s)');
        await pulsar('Seleccionar los 4');
        await pulsar('Acciones');
        await pulsar('Archivar');
        expect(run).toHaveBeenCalledWith(expect.objectContaining({ all: true, count: 4, ids: [] }));
        expect(run.mock.calls[0]![0].rows).toHaveLength(4);
        expect(w.text()).not.toContain('seleccionado(s)');
        await w.setProps({ query: { perPage: 25 } });
        await casillas()[1]!.trigger('click');
        await casillas()[3]!.trigger('click', { shiftKey: true });
        expect(w.emitted('update:selected')!.at(-1)![0]).toEqual([1, 2, 3]);
        await casillas()[2]!.trigger('click');
        expect(w.emitted('update:selected')!.at(-1)![0]).toEqual([1, 3]);
    });
    it('filtrar suelta lo elegido: lo que ya no se ve no se puede borrar sin querer', async () => {
        const w = tabla({ filters, bulkActions: [{ label: 'x', run: () => {} }], selected: [1, 2], 'onUpdate:selected': (v: unknown) => w.setProps({ selected: v }) });
        expect(w.text()).toContain('2 seleccionado(s)');
        await w.findComponent({ name: 'KoreInput' }).vm.$emit('update:modelValue', 'carlos');
        await nextTick();
        expect(w.emitted('update:selected')!.at(-1)![0]).toEqual([]);
    });
    it('hay filas que no se pueden elegir', async () => {
        const w = tabla({ selectable: (p: Persona) => p.activo });
        await w.findAll('input[type="checkbox"]')[0]!.trigger('click');
        expect(w.emitted('update:selected')![0]![0]).toEqual([1, 3, 4]);
        expect(w.findAll('input[type="checkbox"]')[2]!.attributes('disabled')).toBeDefined();
    });
    it('si una acción falla se ve, y la selección se queda', async () => {
        const w = tabla({ selected: [1], bulkActions: [{ label: 'Archivar', run: () => Promise.reject(new Error('Sin permiso')) }] });
        await pulsar('Acciones');
        await pulsar('Archivar');
        expect(w.find('[role="alert"]').text()).toContain('Sin permiso');
        expect(w.text()).toContain('1 seleccionado(s)');
    });
    it('pregunta antes, con la cuenta puesta', async () => {
        const run = vi.fn();
        abierta = mount({
            components: { KoreDataTable, KoreConfirm }, setup: () => ({ columnas, gente, bulk: [{ label: 'Borrar', run, confirm: '¿Borrar :count?' }] }),
            template: '<KoreDataTable :columns="columnas" :rows="gente" :selected="[1, 2]" :bulk-actions="bulk" /><KoreConfirm />',
        }, { attachTo: document.body, global: { plugins: [createKoreUi()] } });
        await pulsar('Acciones');
        await pulsar('Borrar');
        expect(document.body.textContent).toContain('¿Borrar 2?');
        expect(run).not.toHaveBeenCalled();
        await pulsar('Confirmar');
        expect(run).toHaveBeenCalledOnce();
    });
});

describe('columnas', () => {
    it('se ocultan y se fijan, y la última que queda no se va', async () => {
        const w = tabla({ stateKey: 't' });
        await pulsar('Columnas');
        for (const nombre of ['Edad', 'Rol', 'Alta', 'Nombre']) {
            [...document.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]')].find((o) => o.textContent!.trim() === nombre)!.click();
            await flushPromises();
        }
        expect(w.findAll('thead th')).toHaveLength(1);
        expect(JSON.parse(localStorage.getItem('kore-datatable:t')!).hidden).toEqual(['edad', 'rol', 'alta']);
        await pulsar('Restablecer');
        expect(w.findAll('thead th')).toHaveLength(4);
        await pulsar('Opciones de columna: Alta');
        await pulsar('Fijar a la izquierda');
        const primera = w.findAll('thead th')[0]!;
        expect(primera.text()).toContain('Alta');
        expect(primera.attributes('data-pinned')).toBe('left');
        abierta!.unmount();
        const otra = tabla({ stateKey: 't' });
        await nextTick();
        expect(otra.findAll('thead th')[0]!.text()).toContain('Alta');
    });
    it('algo ajeno en el almacenamiento no la rompe', async () => {
        localStorage.setItem('kore-datatable:t', '{"hidden":[1,"edad"],"pins":{"nombre":"arriba"},"views":[null,{"id":1}]}');
        const w = tabla({ stateKey: 't', savedViews: true });
        await nextTick();
        expect(w.findAll('thead th')).toHaveLength(3);
        expect(w.emitted('update:views')![0]![0]).toEqual([]);
    });
    it('una vista guarda filtros, orden y columnas, y vuelve a ponerlos', async () => {
        const w = tabla({ filters, savedViews: true });
        await pulsar('Ordenar por Edad');
        await pulsar('Vistas');
        const campo = document.querySelector<HTMLInputElement>('form input')!;
        campo.value = 'Por edad';
        campo.dispatchEvent(new Event('input'));
        await nextTick();
        campo.form!.dispatchEvent(new Event('submit', { cancelable: true }));
        await flushPromises();
        await pulsar('Salir de la vista');
        expect(filas(w)[0]).toBe('Álvaro');
        await pulsar('Vistas');
        await pulsar('Por edad');
        expect(filas(w)[0]).toBe('Carlos 10');
        await pulsar('Vistas');
        await pulsar('Eliminar vista: Por edad');
        expect(w.emitted('update:views')!.at(-1)![0]).toEqual([]);
    });
});

describe('celdas', () => {
    it('un enlace con código no se pinta como enlace', () => {
        const w = tabla({ columns: [{ key: 'web', label: 'Web', type: 'link', href: (p: Persona) => p.web, newTab: true }] });
        const enlaces = w.findAll('tbody a');
        expect(enlaces.map((a) => a.attributes('href'))).toEqual(['https://a.example', '=1+1']);
        expect(enlaces[0]!.attributes('rel')).toBe('noopener noreferrer');
    });
    it('el slot recibe la fila y su valor, y la segunda línea va debajo', () => {
        const w = tabla({ columns: [{ key: 'nombre', description: (p: Persona) => (p.id === 1 ? 'jefe' : null) }] }, { 'cell-nombre': ({ row, value }: any) => `${row.id}-${value}` });
        expect(filas(w).slice(0, 2)).toEqual(['1-Álvarojefe', '2-beatriz']);
    });
    it('se edita con Intro, se deja con Escape y no guarda si no cambia', async () => {
        let guardar = (): void => {};
        const saveCell = vi.fn(() => new Promise<void>((si) => (guardar = si)));
        const w = tabla({ columns: [{ key: 'edad', label: 'Edad', type: 'number', editable: true }], saveCell });
        const abrir = async () => (await w.find('[data-edit]').trigger('click'), w.find<HTMLInputElement>('td input'));
        let campo = await abrir();
        expect(campo.attributes('inputmode')).toBe('decimal');
        await campo.setValue('31');
        await campo.trigger('keydown', { key: 'Escape' });
        expect(saveCell).not.toHaveBeenCalled();
        campo = await abrir();
        await campo.trigger('keydown', { key: 'Enter' });
        expect(saveCell).not.toHaveBeenCalled();
        campo = await abrir();
        await campo.setValue('31');
        await campo.trigger('keydown', { key: 'Enter' });
        // Se ve lo escrito sin esperar al servidor.
        expect(filas(w)[0]).toContain('31');
        expect(saveCell).toHaveBeenCalledExactlyOnceWith(gente[0], 'edad', 31);
        guardar();
        await flushPromises();
        expect(filas(w)[0]).toContain('30');
    });
    it('si el servidor dice que no, vuelve a abrirse con lo escrito y el motivo', async () => {
        const w = tabla({
            columns: [{ key: 'nombre', editable: { validate: (v: string) => (v ? null : 'Hace falta') } }],
            saveCell: () => Promise.reject(new Error('Ya existe')),
        });
        await w.find('[data-edit]').trigger('click');
        await w.find('td input').setValue('');
        await w.find('td input').trigger('keydown', { key: 'Enter' });
        expect(w.find('td [role="alert"]').text()).toBe('Hace falta');
        await w.find('td input').setValue('Ana');
        await w.find('td input').trigger('keydown', { key: 'Enter' });
        await flushPromises();
        expect(w.find<HTMLInputElement>('td input').element.value).toBe('Ana');
        expect(w.find('td [role="alert"]').text()).toBe('Ya existe');
    });
    it('un sí o no se cambia de una pulsación, y vuelve si falla', async () => {
        let fallar = (_: Error): void => {};
        const w = tabla({ columns: [{ key: 'activo', label: 'Activo', type: 'boolean', editable: true }], saveCell: () => new Promise((_, no) => (fallar = no)) });
        const interruptor = w.find('[role="switch"]');
        await interruptor.trigger('click');
        expect(interruptor.attributes('aria-checked')).toBe('false');
        fallar(new Error('No'));
        await flushPromises();
        expect(w.find('[role="switch"]').attributes('aria-checked')).toBe('true');
        expect(w.find('td').text()).toContain('No');
    });
    it('las acciones de la fila: se esconden, preguntan y no se repiten', async () => {
        const run = vi.fn(() => new Promise(() => {}));
        const w = tabla({ columns: [{ key: 'x', label: 'Acciones', type: 'actions', display: 'inline', actions: [{ label: 'Borrar', run, hidden: (p: Persona) => p.id !== 1 }] }] });
        expect(w.findAll('tbody button')).toHaveLength(1);
        await w.find('tbody button').trigger('click');
        await w.find('tbody button').trigger('click');
        expect(run).toHaveBeenCalledExactlyOnceWith(gente[0]);
    });
    it('el detalle se despliega debajo de su fila', async () => {
        const w = tabla({}, { detail: ({ row }: any) => `Más de ${row.nombre}` });
        expect(w.text()).not.toContain('Más de');
        await w.find('tbody button[aria-expanded]').trigger('click');
        expect(w.findAll('tbody tr')[1]!.text()).toBe('Más de Álvaro');
    });
});

describe('con un paginador', () => {
    const paginador = { data: gente.slice(0, 2), current_page: 2, last_page: 5, total: 10, from: 3, to: 4, per_page: 2, prev_page_url: '/u?page=1', next_page_url: '/u?page=3', first_page_url: '/u?page=1', last_page_url: '/u?page=5' };
    it('no ordena ni suma por su cuenta: pide', async () => {
        const w = tabla({ rows: paginador });
        expect(w.find('tfoot').exists()).toBe(false);
        await pulsar('Ordenar por Nombre');
        expect(filas(w)).toEqual(['Álvaro', 'beatriz']);
        expect(w.emitted('update:query')!.at(-1)![0]).toMatchObject({ sorts: [{ key: 'nombre', direction: 'asc' }], page: 1 });
        await pulsar('Ir a la página 3');
        expect(w.emitted('update:query')!.at(-1)![0]).toMatchObject({ page: 3 });
        await w.setProps({ aggregates: { edad: 1234 } });
        expect(w.find('tfoot').text()).toBe('1234');
    });
    it('por cursor pide el siguiente, sin números', async () => {
        const w = tabla({ rows: { data: gente, next_page_url: '/u?cursor=abc', prev_page_url: null, per_page: 15 } });
        expect(boton('Anterior').getAttribute('aria-disabled')).toBe('true');
        await pulsar('Siguiente');
        expect(w.emitted('update:query')!.at(-1)![0]).toMatchObject({ cursor: 'abc' });
    });
    it('sin filas todavía, la silueta; vacía, el mensaje', async () => {
        const w = tabla({ rows: undefined });
        expect(w.attributes('aria-busy')).toBe('true');
        expect(w.text()).not.toContain('No se encontraron');
        await w.setProps({ rows: { ...paginador, data: [], total: 0 } });
        expect(w.text()).toContain('No se encontraron resultados');
    });
    it('exportar necesita una función: aquí solo hay una página', async () => {
        const w = tabla({ rows: paginador, exporter: true });
        expect(boton('Exportar')).toBeUndefined();
        const exporter = vi.fn();
        await w.setProps({ exporter, exportFormats: ['csv', 'xlsx'] });
        await pulsar('Exportar');
        await pulsar('XLSX');
        expect(exporter).toHaveBeenCalledWith('xlsx', expect.objectContaining({ columns: ['nombre', 'edad', 'rol', 'alta'] }));
    });
});

describe('teclado', () => {
    const tecla = (key: string, extra = {}) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }));
    it('las flechas recorren, el espacio elige y la barra busca', async () => {
        const w = tabla({ selectable: true });
        w.find<HTMLElement>('thead button').element.focus();
        tecla('ArrowDown');
        tecla('ArrowDown');
        w.find<HTMLElement>('thead button').element.blur();
        await nextTick();
        expect(w.findAll('tbody tr')[1]!.classes().join(' ')).toContain('ring-2');
        w.find<HTMLElement>('input[type="checkbox"]').element.focus();
        tecla(' ');
        expect(w.emitted('update:selected')![0]![0]).toEqual([2]);
        tecla('/');
        expect((document.activeElement as HTMLInputElement).type).toBe('search');
        // Escribiendo, las letras son del campo.
        tecla('ArrowDown');
        await nextTick();
        expect(w.findAll('tbody tr')[2]!.classes().join(' ')).not.toContain('ring-2');
    });
    it('fuera de la tabla no toca nada', async () => {
        const w = tabla();
        tecla('ArrowDown');
        await nextTick();
        expect(w.html()).not.toContain('ring-2');
    });
});

describe('las formas del pie', () => {
    const pie = (props: object): VueWrapper => (abierta = mount(KorePagination, { props: { total: 100, perPage: 10, page: 3, ...props }, global: { plugins: [createKoreUi()] } }) as VueWrapper);
    it('`compact` ocupa siempre lo mismo y `simple` lo dice con palabras', async () => {
        expect(pie({ variant: 'compact' }).text().replace(/\s+/g, ' ')).toBe('3 / 10');
        const w = pie({ variant: 'simple' });
        expect(w.findAll('button').map((b) => b.text())).toEqual(['Anterior', 'Siguiente']);
        await w.findAll('button')[1]!.trigger('click');
        expect(w.emitted('update:page')![0]).toEqual([4]);
    });
    it('sin total, solo si hay más', async () => {
        const w = pie({ total: undefined, more: false });
        expect(w.findAll('button')).toHaveLength(2);
        await w.findAll('button')[1]!.trigger('click');
        expect(w.emitted('update:page')).toBeUndefined();
    });
});
