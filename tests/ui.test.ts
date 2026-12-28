import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import {
    createKoreUi, KoreAlert, KoreAvatar, KoreAvatarGroup, KoreBadge, KoreBoolean, KoreButton, KoreButtonGroup, KoreCard, KoreChip, KoreClipboard, KoreDescriptions,
    KoreDivider, KoreEmptyState, KoreKbd, KoreLoading, KorePageLoading, KorePagination, KoreProgress, KoreProgressCircle, KoreResult, KoreSkeleton, KoreSkeletonCard,
    KoreSkeletonChart, KoreSkeletonTable, KoreStats, KoreTable, KoreTimeline, type KoreOptions,
} from '../src';
import { crc32 } from '../src/utils/hash';
import { pageSlots, pageWindow, readPaginator } from '../src/utils/paginator';
import { hidratar, montar } from './helpers';

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});
const fin = async () => { for (let i = 0; i < 5; i++) await nextTick(); };
const m = (c: any, props: Record<string, unknown> = {}, slots: Record<string, any> = {}, kore: KoreOptions = {}) => montar(c, { props, slots, kore }).wrapper;
const Enlace = defineComponent({ props: ['href', 'preserveScroll'], setup: (p, { slots, attrs }) => () => h('a', { ...attrs, href: p.href, 'data-link': '', 'data-scroll': String(p.preserveScroll) }, slots.default?.()) });

describe('enlaces', () => {
    it('link de la configuración pinta lo de la aplicación, y lo de fuera sigue siendo un <a>', () => {
        const kore = { link: Enlace };
        const es = (href: string, extra = {}) => m(KoreButton, { href, label: 'x', ...extra }, {}, kore).attributes('data-link') !== undefined;
        expect(es('/usuarios')).toBe(true);
        expect(es('?page=2')).toBe(true);
        expect(es(`${location.origin}/a`)).toBe(true);
        expect(es('https://otra.test')).toBe(false);
        expect(es('mailto:a@b.c')).toBe(false);
        expect(es('#ancla')).toBe(false);
        expect(es('/a', { target: '_blank' })).toBe(false);
        expect(es('/informe.pdf', { download: '' })).toBe(false);
        expect(m(KoreButton, { href: '/a', label: 'x' }).attributes('data-link')).toBeUndefined();
    });
});

describe('insignias y etiquetas', () => {
    it('badge: máximo, punto con nombre y variante de la configuración', () => {
        expect(m(KoreBadge, { label: 120, max: 99 }).text()).toBe('99+');
        expect(m(KoreBadge, { label: 0, max: 99 }).text()).toBe('0');
        const punto = m(KoreBadge, { dot: true, color: 'success', label: 'Activo' });
        expect(punto.classes()).toContain('bg-kore-success');
        expect(punto.get('.sr-only').text()).toBe('Activo');
        expect(m(KoreBadge, { label: 'x' }, {}, { ui: { badge: { variant: 'solid' } } }).classes()).toContain('bg-kore-primary');
    });

    it('chip: se quita sola, avisa y con el teclado', async () => {
        const w = m(KoreChip, { label: 'Rojo', removable: true });
        expect(w.get('button').attributes('aria-label')).toBe('Quitar: Rojo');
        await w.get('button').trigger('click');
        expect(w.find('[data-kore-chip]').exists()).toBe(false);
        expect(w.emitted('remove')).toHaveLength(1);
        const b = m(KoreChip, { label: 'Azul', removable: true, open: true, 'onUpdate:open': () => {} });
        await b.get('button').trigger('keydown', { key: 'Delete' });
        expect(b.emitted('remove')).toHaveLength(1);
        expect(b.find('[data-kore-chip]').exists()).toBe(true);
    });

    it('chip: al quitar una el foco pasa a la siguiente', async () => {
        const lista = ref(['a', 'b', 'c']);
        const w = mount(defineComponent(() => () => h('div', lista.value.map((t) => h(KoreChip, { key: t, label: t, removable: true, onRemove: () => (lista.value = lista.value.filter((x) => x !== t)) })))), {
            attachTo: document.body, global: { plugins: [createKoreUi()] },
        });
        const botones = () => w.findAll<HTMLButtonElement>('button');
        botones()[1]!.element.focus();
        await botones()[1]!.trigger('click');
        await fin();
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Quitar: c');
        await botones()[1]!.trigger('click');
        await fin();
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Quitar: a');
    });

    it('chip marcable', async () => {
        const w = m(KoreChip, { label: 'Filtro', selectable: true });
        expect(w.get('button').attributes('aria-pressed')).toBe('false');
        await w.get('button').trigger('click');
        expect(w.emitted('update:selected')).toEqual([[true]]);
        expect(w.get('button').attributes('aria-pressed')).toBe('true');
    });
});

describe('avatar', () => {
    it('iniciales, color fijo como en PHP y nombre para el lector', () => {
        expect(crc32('Ana López')).toBe(4042002847);
        expect(crc32('123456789')).toBe(0xcbf43926);
        const w = m(KoreAvatar, { name: 'ángela  de la Cruz' });
        expect(w.get('[aria-hidden="true"]').text()).toBe('ÁC');
        expect(w.get('.sr-only').text()).toBe('ángela  de la Cruz');
    });

    it('una foto que falla deja las iniciales, y otra nueva se intenta', async () => {
        const w = m(KoreAvatar, { name: 'Ana', src: '/no.png' });
        expect(w.get('img').attributes('alt')).toBe('Ana');
        await w.get('img').trigger('error');
        expect(w.find('img').exists()).toBe(false);
        expect(w.text()).toContain('A');
        await w.setProps({ src: '/si.png' });
        expect(w.find('img').exists()).toBe(true);
    });

    it('presencia con texto, y grupo que cuenta los que no caben', () => {
        expect(m(KoreAvatar, { name: 'A', presence: 'busy' }).text()).toContain('Ocupado');
        const w = m(KoreAvatarGroup, { size: 'sm', max: 2, total: 10, label: 'Equipo', items: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] });
        expect(w.attributes()).toMatchObject({ role: 'group', 'aria-label': 'Equipo' });
        expect(w.findAll('.size-8')).toHaveLength(3);
        expect(w.text()).toContain('+8');
    });
});

describe('piezas pequeñas', () => {
    it('kbd: una combinación', async () => {
        const w = m(KoreKbd, { keys: 'mod+shift+k' });
        await fin();
        expect(w.findAll('kbd kbd').map((k) => k.text())).toEqual([/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl', '⇧', 'K']);
        expect(m(KoreKbd, {}, { default: () => 'Esc' }).text()).toBe('Esc');
    });

    it('boolean: sí, no y no se sabe', () => {
        const nombre = (value: unknown, extra = {}) => m(KoreBoolean, { value, ...extra }).attributes('aria-label');
        expect([nombre(true), nombre(false), nombre(0), nombre(1), nombre(null)]).toEqual(['Sí', 'No', 'No', 'Sí', 'Sin valor']);
        const w = m(KoreBoolean, { value: true, showLabel: true, trueLabel: 'Activo' });
        expect(w.text()).toBe('Activo');
        expect(w.attributes('role')).toBeUndefined();
    });

    it('grupo de botones y separador', () => {
        expect(m(KoreButtonGroup, { label: 'Vista' }).attributes()).toMatchObject({ role: 'group', 'aria-label': 'Vista' });
        expect(m(KoreButtonGroup).attributes('aria-label')).toBe('Acciones');
        expect(m(KoreDivider, { orientation: 'vertical' }).attributes('aria-orientation')).toBe('vertical');
        expect(m(KoreDivider, { label: 'o', type: 'dashed' }).text()).toBe('o');
    });

    it('estado vacío y resultado, con el nivel de título que se pida', () => {
        const w = m(KoreEmptyState, { title: 'Nada', description: 'Aún', titleAs: 'h2' }, { action: () => h('button', 'Crear') });
        expect(w.get('h2').text()).toBe('Nada');
        expect(w.get('button').text()).toBe('Crear');
        expect(m(KoreResult, { status: 404, title: 'No está' }).html()).toContain('bg-kore-muted');
        expect(m(KoreResult, { status: 'error' }).html()).toContain('bg-kore-destructive/10');
    });

    it('siluetas: se anuncian una vez y sin barras para el lector', () => {
        expect(m(KoreSkeleton, { shape: 'text', lines: 3 }).element.children).toHaveLength(3);
        for (const [c, props] of [[KoreSkeletonCard, { image: true, footer: true }], [KoreSkeletonTable, { columns: 2, rows: 2 }], [KoreSkeletonChart, { legend: true }]] as const) {
            const w = m(c, props);
            expect(w.attributes()).toMatchObject({ role: 'status', 'aria-busy': 'true' });
            expect(w.text()).toBe('Cargando');
        }
    });

    it('loading: anuncia salvo que se le diga que no', () => {
        expect(m(KoreLoading).attributes('role')).toBe('status');
        const mudo = m(KoreLoading, { announce: false, type: 'dots' });
        expect(mudo.attributes('role')).toBeUndefined();
        expect(mudo.text()).toBe('');
        expect(m(KoreLoading, { text: 'Subiendo' }).text()).toBe('Subiendo');
    });
});

describe('alert', () => {
    it('solo se anuncia si aparece, y se cierra', async () => {
        expect(m(KoreAlert, { title: 'A' }).attributes('role')).toBeUndefined();
        expect(m(KoreAlert, { title: 'A', timeout: 3 }).attributes('role')).toBe('alert');
        expect(m(KoreAlert, { title: 'A', live: 'polite' }).attributes('role')).toBe('status');
        const w = m(KoreAlert, { title: 'A', closeable: true });
        await w.get('button').trigger('click');
        expect(w.isVisible()).toBe(false);
        expect(w.emitted('close')).toHaveLength(1);
        expect(w.emitted('update:open')).toEqual([[false]]);
    });

    it('timeout espera mientras se mira', async () => {
        vi.useFakeTimers();
        const w = m(KoreAlert, { title: 'A', timeout: 2 });
        vi.advanceTimersByTime(1500);
        await w.trigger('mouseenter');
        vi.advanceTimersByTime(10_000);
        await nextTick();
        expect(w.isVisible()).toBe(true);
        await w.trigger('mouseleave');
        vi.advanceTimersByTime(1000);
        await nextTick();
        expect(w.isVisible()).toBe(false);
        expect(w.emitted('close')).toHaveLength(1);
    });
});

describe('card', () => {
    it('plegada no recibe el foco, y el botón de acción no queda dentro del de plegar', async () => {
        const w = m(KoreCard, { title: 'T', collapsible: true, open: false, 'onUpdate:open': (v: boolean) => w.setProps({ open: v }) }, { default: () => h('input'), action: () => h('button', { id: 'accion' }, 'x') });
        const boton = w.get('h3 button');
        expect(boton.attributes('aria-expanded')).toBe('false');
        const cuerpo = document.getElementById(boton.attributes('aria-controls')!)!;
        expect(cuerpo.hasAttribute('inert')).toBe(true);
        expect(boton.element.querySelector('#accion')).toBeNull();
        await boton.trigger('click');
        expect(boton.attributes('aria-expanded')).toBe('true');
        expect(cuerpo.hasAttribute('inert')).toBe(false);
    });

    it('con href el enlace es el título; sin título, toda la tarjeta', () => {
        const a = m(KoreCard, { title: 'T', href: '/x' }, { footer: () => h('button', 'b') });
        expect(a.element.tagName).toBe('DIV');
        expect(a.get('h3 a').attributes('href')).toBe('/x');
        expect(a.find('a button').exists()).toBe(false);
        expect(m(KoreCard, { href: '/x' }, { default: () => 'c' }).element.tagName).toBe('A');
    });

    it('aspecto: prop, componente, global y el suyo', () => {
        const borde = (props: object, kore: KoreOptions = {}) => m(KoreCard, props as any, {}, kore).classes().includes('border');
        expect(borde({})).toBe(true);
        expect(borde({}, { ui: { look: { bordered: false } } })).toBe(false);
        expect(borde({}, { ui: { look: { bordered: false }, card: { bordered: true } } })).toBe(true);
        expect(borde({ bordered: false }, { ui: { card: { bordered: true } } })).toBe(false);
    });

    it('silueta y velo', () => {
        expect(m(KoreCard, { skeleton: 5, title: 'T' }).attributes('role')).toBe('status');
        const w = m(KoreCard, { loading: true }, { default: () => 'c' });
        expect(w.attributes('aria-busy')).toBe('true');
        expect(w.find('[inert]').exists()).toBe(true);
    });
});

describe('page loading', () => {
    it('se abre desde el código, tapa la página, y con varias promesas espera a todas', async () => {
        const fondo = document.createElement('main');
        document.body.append(fondo);
        const { wrapper, kore } = montar(KorePageLoading);
        await fin();
        const velo = () => document.querySelector<HTMLElement>('[data-kore-page-loading]')!;
        const region = () => document.querySelector('[data-kore-layer] [role="status"]')!.textContent;
        expect(velo().style.display).toBe('none');
        let a!: (v: number) => void, b!: () => void;
        const pa = kore.pageLoading.during(new Promise<number>((r) => (a = r)), 'Uno');
        const pb = kore.pageLoading.during(() => new Promise<void>((r) => (b = r)), 'Dos');
        await fin();
        expect(velo().style.display).toBe('');
        expect(region()).toBe('Dos');
        expect(fondo.hasAttribute('inert')).toBe(true);
        b(); await pb; await fin();
        expect(region()).toBe('Uno');
        a(7);
        expect(await pa).toBe(7);
        await fin();
        expect(velo().style.display).toBe('none');
        expect(fondo.hasAttribute('inert')).toBe(false);
        await expect(kore.pageLoading.during(Promise.reject(new Error('no')))).rejects.toThrow('no');
        kore.pageLoading.open();
        await fin();
        expect(region()).toBe('Cargando');
        wrapper.unmount();
        expect(fondo.hasAttribute('inert')).toBe(false);
    });
});

describe('clipboard', () => {
    it('copia, lo dice y avisa', async () => {
        const writeText = vi.fn(async () => {});
        vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }));
        const w = m(KoreClipboard, { text: 'abc', label: 'Token', secret: true });
        expect(w.get('input').attributes('type')).toBe('password');
        expect(w.get('button').attributes('aria-label')).toBe('Copiar: Token');
        await w.get('button').trigger('click');
        await fin();
        expect(writeText).toHaveBeenCalledWith('abc');
        expect(w.emitted('copied')).toEqual([['abc']]);
        expect(w.get('[role="status"]').text()).toBe('Copiado');
    });

    it('pide el texto al pulsar, y si falla lo dice', async () => {
        const writeText = vi.fn(async () => {});
        vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }));
        const w = m(KoreClipboard, { text: async () => 'del servidor', variant: 'icon' });
        await w.get('button').trigger('click');
        await fin();
        expect(writeText).toHaveBeenCalledWith('del servidor');
        const mal = m(KoreClipboard, { text: () => Promise.reject(new Error('x')), variant: 'icon' });
        await mal.get('button').trigger('click');
        await fin();
        expect(mal.emitted('failed')).toHaveLength(1);
        expect(mal.get('[role="status"]').text()).toBe('No se pudo copiar');
    });
});

describe('progreso', () => {
    it('porcentaje, límites, formato y sin valor', () => {
        const barra = (props: object) => m(KoreProgress, props as any).get('[role="progressbar"]').attributes();
        expect(barra({ value: 5, max: 20 })['aria-valuenow']).toBe('25');
        expect(barra({ value: 50, max: 20 })['aria-valuenow']).toBe('100');
        expect(barra({ value: 0, max: 0 })['aria-valuenow']).toBe('0');
        expect(barra({ value: 2, max: 5, format: (v: number, x: number) => `${v} de ${x}` })['aria-valuetext']).toBe('2 de 5');
        expect(barra({})['aria-valuenow']).toBeUndefined();
        expect(m(KoreProgress, { value: 80, color: 'auto' }).html()).toContain('bg-kore-success');
        const c = m(KoreProgressCircle, { value: 40, label: 'Disco' });
        expect(c.attributes()).toMatchObject({ role: 'progressbar', 'aria-valuenow': '40', 'aria-label': 'Disco' });
        expect(c.text()).toBe('40%');
        expect(m(KoreProgressCircle, { value: 0 }).findAll('circle')).toHaveLength(1);
    });
});

describe('listas de datos', () => {
    it('descripciones con slot por elemento y texto para lo vacío', () => {
        const w = m(KoreDescriptions, { emptyText: '—', columns: 2, items: [{ label: 'Nombre', value: 'Ana' }, { label: 'Tel', value: null }, { key: 'x', label: 'X', value: 1 }] }, { 'item-x': ({ item }: any) => `[${item.value}]` });
        expect(w.findAll('dt').map((d) => d.text())).toEqual(['Nombre', 'Tel', 'X']);
        expect(w.findAll('dd').map((d) => d.text())).toEqual(['Ana', '—', '[1]']);
    });

    it('línea de tiempo: lista con fechas y color heredado', () => {
        const w = m(KoreTimeline, { color: 'success', items: [{ label: 'A', timestamp: '12 ene', datetime: '2026-01-12' }, { label: 'B', description: 'd', color: 'warning' }] });
        expect(w.element.tagName).toBe('OL');
        expect(w.get('time').attributes('datetime')).toBe('2026-01-12');
        const [a, b] = w.findAll('li');
        expect(a!.html()).toContain('bg-kore-success');
        expect(b!.html()).toContain('bg-kore-warning');
        expect(b!.text()).toContain('d');
    });
});

describe('stats', () => {
    beforeEach(() => vi.stubGlobal('matchMedia', () => ({ matches: true })));
    const w = (props: object, kore: KoreOptions = {}) => m(KoreStats, props as any, {}, kore);

    it('escribe el número según el idioma, y un texto tal cual', () => {
        expect(w({ value: 12345.5 }).get('.sr-only').text()).toBe('12.345,5');
        expect(w({ value: 12345.5 }, { locale: 'en' }).get('.sr-only').text()).toBe('12,345.5');
        expect(w({ value: 0.25, format: { style: 'percent' } }).get('.sr-only').text()).toMatch(/^25\s%$/);
        expect(w({ value: '3 h' }).get('.sr-only').text()).toBe('3 h');
    });

    it('variación: sube, baja, igual, invertida y sin anterior', () => {
        const texto = (props: object) => w(props).html();
        expect(texto({ value: 110, previousValue: 100 })).toMatch(/success-text[\s\S]*Sube[\s\S]*10%/);
        expect(texto({ value: 90, previousValue: 100 })).toMatch(/destructive-text[\s\S]*Baja/);
        expect(texto({ value: 90, previousValue: 100, invertTrend: true })).toMatch(/success-text[\s\S]*Baja/);
        expect(texto({ value: 100, previousValue: 100 })).not.toMatch(/Sube|Baja/);
        expect(texto({ value: 100, previousValue: 0 })).not.toContain('%');
        expect(texto({ value: 1, change: 12.5 })).toContain('12,5%');
        expect(texto({ value: 110, previousValue: 100, trend: 'none' })).not.toContain('%');
    });
});

describe('paginación', () => {
    const laravel = (page: number, pages: number, name = 'page', extra = '') => {
        const url = (p: number) => `https://x.test/u?${extra}${name}=${p}`;
        return { data: [{ id: 1 }], current_page: page, last_page: pages, from: 1, to: 1, total: pages, per_page: 1, first_page_url: url(1), last_page_url: url(pages), prev_page_url: page > 1 ? url(page - 1) : null, next_page_url: page < pages ? url(page + 1) : null, links: [] };
    };

    it('ventana de páginas: un salto nunca esconde una sola', () => {
        expect(pageWindow(1, 1, 2)).toEqual([1]);
        expect(pageWindow(1, 10, 2)).toEqual([1, 2, 3, null, 10]);
        expect(pageWindow(5, 10, 2)).toEqual([1, 2, 3, 4, 5, 6, 7, null, 10]);
        expect(pageWindow(6, 12, 2)).toEqual([1, null, 4, 5, 6, 7, 8, null, 12]);
        expect(pageWindow(10, 10, 2)).toEqual([1, null, 8, 9, 10]);
    });

    it('en el móvil, cinco huecos como mucho', () => {
        for (const siblings of [0, 1, 2, 4]) for (let pages = 1; pages <= 14; pages++) for (let page = 1; page <= pages; page++) {
            const slots = pageSlots(page, pages, siblings);
            const ver = (otro: string) => slots.filter((s) => s.only !== otro).map((s) => s.page);
            expect(ver('narrow')).toEqual(pageWindow(page, pages, siblings));
            expect(ver('wide').length).toBeLessThanOrEqual(5);
            expect(ver('wide')).toEqual(expect.arrayContaining([1, page, pages]));
        }
        expect(pageSlots(12, 24, 2).filter((s) => s.only !== 'wide').map((s) => s.page)).toEqual([1, null, 12, null, 24]);
    });

    it('la dirección de cada página sale de la primera y la última, se llame como se llame', () => {
        expect(readPaginator(laravel(2, 9)).url(5)).toBe('https://x.test/u?page=5');
        expect(readPaginator(laravel(2, 9, 'usuarios', 'q=a+b&orden=1&')).url(5)).toBe('https://x.test/u?q=a+b&orden=1&usuarios=5');
        const recurso = { data: [], links: { first: '/u?page=1', last: '/u?page=4', prev: null, next: '/u?page=2' }, meta: { current_page: 1, last_page: 4, total: 4 } };
        expect(readPaginator(recurso)).toMatchObject({ page: 1, pages: 4, next: '/u?page=2' });
        expect(readPaginator(recurso).url(3)).toBe('/u?page=3');
    });

    it('con paginador son enlaces del componente configurado', () => {
        const w = m(KorePagination, { paginator: laravel(2, 3), info: true, linkProps: { preserveScroll: true } }, {}, { link: Enlace });
        expect(w.get('nav').attributes('aria-label')).toBe('Paginación');
        expect(w.findAll('[data-link]').map((a) => a.attributes('href')!.slice(-6))).toEqual(['page=1', 'page=1', 'page=3', 'page=3']);
        expect(w.get('[data-link]').attributes('data-scroll')).toBe('true');
        expect(w.get('[aria-current="page"]').text()).toBe('2');
        expect(w.text()).toContain('Mostrando 1 a 1 de 3 resultados');
    });

    it('por cursor quedan las flechas', () => {
        const w = m(KorePagination, { paginator: { data: [], next_page_url: '/u?cursor=x', prev_page_url: null } });
        expect(w.findAll('a')).toHaveLength(1);
        expect(w.get('span[aria-disabled]').attributes('aria-label')).toBe('Anterior');
    });

    it('con v-model son botones, y al llegar al final no se pierde el foco', async () => {
        const w = m(KorePagination, { total: 30, perPage: 15, info: true });
        expect(w.text()).toContain('Mostrando 1 a 15 de 30');
        const siguiente = () => w.get<HTMLButtonElement>('[aria-label="Siguiente"]');
        siguiente().element.focus();
        await siguiente().trigger('click');
        expect(w.emitted('update:page')).toEqual([[2]]);
        expect(document.activeElement).toBe(siguiente().element);
        expect(siguiente().attributes('aria-disabled')).toBe('true');
        await siguiente().trigger('click');
        expect(w.emitted('update:page')).toHaveLength(1);
        expect(m(KorePagination, { total: 0 }).find('nav').exists()).toBe(false);
    });
});

describe('tabla', () => {
    const filas = [{ id: 7, nombre: 'Ana', cliente: { pais: 'MX' }, edad: 30 }, { id: 8, nombre: 'Luis', cliente: { pais: 'ES' }, edad: 41 }];
    const cabeceras = [{ key: 'nombre', label: 'Nombre', sortable: true }, { key: 'cliente.pais', label: 'País' }, { key: 'edad', label: 'Edad', align: 'right', format: (v: number) => `${v} años` }];

    it('pinta filas, valores de dentro, formatos y slots', () => {
        const w = m(KoreTable, { headers: cabeceras, rows: filas, caption: 'Personas' }, { 'cell-nombre': ({ value, index }: any) => `${index}:${value}` });
        expect(w.findAll('tbody tr').map((f) => f.findAll('td').map((c) => c.text()))).toEqual([['0:Ana', 'MX', '30 años'], ['1:Luis', 'ES', '41 años']]);
        expect(w.get('caption').text()).toBe('Personas');
        expect(w.findAll('td')[2]!.classes()).toContain('text-end');
        expect(m(KoreTable, { headers: ['A', 'B'], rows: [['1', '2']] }).findAll('td').map((c) => c.text())).toEqual(['1', '2']);
    });

    it('ordena por turnos: ascendente, descendente y nada', async () => {
        const w = m(KoreTable, { headers: cabeceras, rows: filas });
        const boton = w.get('th button');
        expect(w.get('th').attributes('aria-sort')).toBe('none');
        for (let i = 0; i < 3; i++) await boton.trigger('click');
        expect(w.emitted('update:sort')).toEqual([[{ key: 'nombre', direction: 'asc' }], [{ key: 'nombre', direction: 'desc' }], [null]]);
        expect(w.findAll('th')[1]!.attributes('aria-sort')).toBeUndefined();
    });

    it('vacía, silueta, velo y paginador', () => {
        expect(m(KoreTable, { headers: cabeceras, rows: [] }).get('tbody td').attributes('colspan')).toBe('3');
        expect(m(KoreTable, { headers: cabeceras, rows: [] }).text()).toContain('No se encontraron resultados');
        expect(m(KoreTable, { headers: cabeceras, skeleton: 2 }).findAll('tbody tr')).toHaveLength(2);
        expect(m(KoreTable, { headers: cabeceras, rows: filas, loading: true }).attributes('aria-busy')).toBe('true');
        const w = m(KoreTable, { headers: cabeceras, paginator: { data: filas, current_page: 1, last_page: 2, total: 4, from: 1, to: 2, first_page_url: '/u?page=1', last_page_url: '/u?page=2', next_page_url: '/u?page=2', prev_page_url: null } });
        expect(w.findAll('tbody tr')).toHaveLength(2);
        expect(w.get('nav a[aria-label="Siguiente"]').attributes('href')).toBe('/u?page=2');
    });
});

it('todo se pinta en el servidor y se hidrata sin diferencias', async () => {
    const slot = { default: () => 'x' };
    const { html } = await hidratar(() => h('div', [
        h(KoreAlert, { title: 'a', closeable: true }), h(KoreAvatar, { name: 'Ana', src: '/a.png' }), h(KoreAvatarGroup, { items: [{ name: 'A' }], max: 0 }), h(KoreBadge, { label: 1 }), h(KoreBoolean, { value: null }),
        h(KoreButtonGroup, null, slot), h(KoreCard, { title: 'c', collapsible: true }, slot), h(KoreCard, { title: 'c', href: 'https://x.test' }, slot), h(KoreChip, { label: 'c', removable: true }), h(KoreClipboard, { text: 'x' }),
        h(KoreDescriptions, { items: [{ label: 'a', value: 1 }] }), h(KoreDivider, { label: 'd' }), h(KoreEmptyState, { title: 'e' }), h(KoreKbd, { keys: 'mod+k' }), h(KoreLoading), h(KorePageLoading),
        h(KorePagination, { total: 50 }), h(KoreProgress, { value: 3 }), h(KoreProgressCircle, { value: 3 }), h(KoreResult, { status: 500 }), h(KoreSkeletonCard), h(KoreStats, { value: 12345, previousValue: 1000 }),
        h(KoreTable as any, { headers: ['a'], rows: [[1]] }), h(KoreTimeline, { items: [{ label: 't' }] }),
    ]));
    expect(html).toContain('12.345');
});
