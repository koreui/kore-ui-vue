/** Los fallos que encontró la revisión de presentación y datos. */
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, KeepAlive, nextTick, ref } from 'vue';
import {
    createKoreUi, KoreAlert, KoreAvatar, KoreAvatarGroup, KoreButton, KoreCard, KoreChip, KoreClipboard, KoreDescriptions, KoreKbd, KorePagination, KoreProgress,
    KoreStats, KoreTable, KoreTimeline,
} from '../src';
import { readPaginator } from '../src/utils/paginator';
import { hidratar } from './helpers';

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});
const Enlace = defineComponent({
    props: ['href', 'method'],
    setup: (p, { slots, attrs }) => () => h(p.method ? 'button' : 'a', { ...attrs, href: p.href, 'data-link': '' }, slots.default?.()),
});
const pintar = (render: () => any, kore = {}) => mount(defineComponent(() => render), { attachTo: document.body, global: { plugins: [createKoreUi(kore)] } });
const pagina = (page: number, pages: number, url = (p: number) => `/u?page=${p}`) => ({
    data: [{ id: page }], current_page: page, last_page: pages, from: 1, to: 1, total: pages, per_page: 1, links: [],
    first_page_url: url(1), last_page_url: url(pages), prev_page_url: page > 1 ? url(page - 1) : null, next_page_url: page < pages ? url(page + 1) : null,
});

describe('paginación', () => {
    it('un ancla en la dirección no estropea los números', () => {
        expect(readPaginator(pagina(1, 9, (p) => `/u?page=${p}#lista`)).url(5)).toBe('/u?page=5#lista');
    });

    it('fuera de rango hay pie, y «Anterior» lleva a la última que existe', () => {
        const w = pintar(() => h(KoreTable, { headers: ['A'], paginator: { ...pagina(99, 12), data: [], from: null, to: null } as any }));
        expect(w.get('[aria-label="Anterior"]').attributes('href')).toBe('/u?page=12');
    });

    it('una sola página de un paginador simple no deja un pie vacío', () => {
        const w = pintar(() => h(KoreTable, { headers: ['A'], paginator: { data: [{ id: 1 }], current_page: 1, prev_page_url: null, next_page_url: null } as any }));
        expect(w.find('nav').exists()).toBe(false);
        expect(w.element.children).toHaveLength(1);
    });

    it('con Link se quita el dominio, que tras un proxy puede ser otro; con <a> se deja', () => {
        const paginator = pagina(1, 3, (p) => `http://interno:8000/u?page=${p}`);
        expect(pintar(() => h(KorePagination, { paginator }), { link: Enlace }).get('[aria-label="Siguiente"]').attributes('href')).toBe('/u?page=2');
        expect(pintar(() => h(KorePagination, { paginator })).get('[aria-label="Siguiente"]').attributes('href')).toBe('http://interno:8000/u?page=2');
    });

    it('el foco se queda en el número elegido, y al acabarse las páginas no se pierde', async () => {
        const p = ref(1);
        const w = pintar(() => h(KorePagination, { paginator: pagina(p.value, 3) }));
        const foco = () => document.activeElement?.getAttribute('aria-label');
        w.get<HTMLElement>('[aria-label="Ir a la página 2"]').element.focus();
        p.value = 2;
        await flushPromises();
        expect(foco()).toBe('Ir a la página 2');
        w.get<HTMLElement>('[aria-label="Siguiente"]').element.focus();
        p.value = 3;
        await flushPromises();
        expect(document.activeElement?.tagName).toBe('A');
    });

    it('si hay menos páginas, el v-model baja con ellas', async () => {
        const page = ref(5);
        const total = ref<number | undefined>(undefined);
        pintar(() => h(KorePagination, { page: page.value, total: total.value, perPage: 10, 'onUpdate:page': (v?: number) => (page.value = v!) }));
        await nextTick();
        expect(page.value).toBe(5);
        total.value = 50;
        await nextTick();
        expect(page.value).toBe(5);
        total.value = 8;
        await nextTick();
        expect(page.value).toBe(1);
    });
});

describe('tabla', () => {
    it('ids repetidos: al actualizar no sobran filas', async () => {
        const rows = ref([{ id: 1, n: 'a' }, { id: 1, n: 'b' }, { id: 2, n: 'c' }]);
        const w = pintar(() => h(KoreTable<{ id: number; n: string }>, { headers: [{ key: 'n' }], rows: rows.value }));
        rows.value = [{ id: 2, n: 'c' }, { id: 1, n: 'b' }, { id: 1, n: 'a' }, { id: 3, n: 'd' }];
        await nextTick();
        expect(w.findAll('tbody tr').map((r) => r.text())).toEqual(['c', 'b', 'a', 'd']);
        rows.value = [{ id: 3, n: 'd' }];
        await nextTick();
        expect(w.findAll('tbody tr')).toHaveLength(1);
    });

    it('skeleton sin decidir no es una silueta', () => {
        for (const skeleton of [undefined, null] as any[]) {
            expect(pintar(() => h(KoreTable, { headers: ['A'], rows: [], skeleton })).find('table').exists()).toBe(true);
            expect(pintar(() => h(KoreCard, { title: 'T', skeleton })).text()).toBe('T');
        }
    });

    it('el foco vuelve tras el velo, y el pie también queda debajo', async () => {
        const loading = ref(false);
        const w = pintar(() => h(KoreTable, { headers: [{ key: 'n', sortable: true }], rows: [{ n: 1 }], loading: loading.value }, { pagination: () => h('button', 'pie') }));
        const boton = w.get<HTMLElement>('th button').element;
        boton.focus();
        loading.value = true;
        await nextTick();
        expect(w.findAll('[inert]')).toHaveLength(2);
        // jsdom no quita el foco a lo que pasa a `inert`.
        boton.blur();
        loading.value = false;
        await nextTick();
        expect(document.activeElement).toBe(boton);
    });

    it('el slot de cabecera cambia el texto y conserva el botón de ordenar', () => {
        const w = pintar(() => h(KoreTable, { headers: [{ key: 'n', sortable: true }], rows: [], sort: { key: 'n', direction: 'asc' } }, { 'header-n': ({ direction }: any) => `N ${direction}` } as any));
        expect(w.get('th button').text()).toBe('N asc');
    });
});

describe('tarjeta con enlace', () => {
    it('sin título, el enlace la cubre, tiene nombre y no envuelve a los botones', () => {
        const w = pintar(() => h(KoreCard, { href: '/x' }, { header: () => 'Cabecera', footer: () => h('button', 'b') }));
        expect(w.element.tagName).toBe('DIV');
        expect(w.find('a button').exists()).toBe(false);
        const enlace = w.get('a');
        expect(document.getElementById(enlace.attributes('aria-labelledby')!)?.textContent).toBe('Cabecera');
    });

    it('lo que no es de la caja va al enlace', () => {
        const w = pintar(() => h(KoreCard, { title: 'T', href: '/i.pdf', download: '', rel: 'noopener', class: 'mt-4', id: 'c' } as any));
        expect(w.attributes()).toMatchObject({ id: 'c' });
        expect(w.classes()).toContain('mt-4');
        expect(w.attributes('download')).toBeUndefined();
        expect(w.get('a').attributes()).toMatchObject({ download: '', rel: 'noopener', href: '/i.pdf' });
    });
});

it('un enlace absoluto con method se hidrata sin avisos y acaba siendo del componente configurado', async () => {
    const usado = vi.fn();
    const Espia = defineComponent(() => (usado(), () => h('button', { 'data-link': '' })));
    const { html } = await hidratar(KoreButton as any, { href: `${location.origin}/salir`, method: 'post', label: 'Salir' }, {}, { link: Espia });
    expect(html).toMatch(/^<a /);
    expect(usado).toHaveBeenCalledOnce();
});

it('la cifra que llega tras una silueta se cuenta', async () => {
    const vistos: ((e: unknown[]) => void)[] = [];
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('IntersectionObserver', class { constructor(cb: any) { vistos.push(cb); } observe(n: unknown) { if (!(n instanceof Element)) throw new TypeError('no es un nodo'); } disconnect() {} });
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    const p = ref({ value: 0, skeleton: true });
    const w = pintar(() => h(KoreStats, p.value));
    p.value = { value: 1234, skeleton: false };
    await nextTick();
    vistos.at(-1)!([{ isIntersecting: true }]);
    vi.advanceTimersByTime(1100);
    await nextTick();
    expect(w.get('p [aria-hidden="true"]').text()).toBe('1234');
});

describe('aviso con timeout', () => {
    it('espera mientras quede el ratón encima o el foco dentro', async () => {
        vi.useFakeTimers();
        const close = vi.fn();
        const w = pintar(() => h(KoreAlert, { title: 'T', timeout: 2, onClose: close }, { action: () => h('button', 'b') }));
        await w.trigger('mouseenter');
        w.get<HTMLElement>('button').element.focus();
        await w.trigger('mouseleave');
        vi.advanceTimersByTime(9000);
        expect(close).not.toHaveBeenCalled();
        w.get<HTMLElement>('button').element.blur();
        vi.advanceTimersByTime(2100);
        expect(close).toHaveBeenCalledOnce();
    });

    it('fuera de pantalla con KeepAlive no cuenta', async () => {
        vi.useFakeTimers();
        const visto = ref(true);
        const close = vi.fn();
        pintar(() => h(KeepAlive, null, { default: () => (visto.value ? h(KoreAlert, { title: 'T', timeout: 2, onClose: close }) : h('i')) }));
        visto.value = false;
        await nextTick();
        vi.advanceTimersByTime(9000);
        expect(close).not.toHaveBeenCalled();
        visto.value = true;
        await nextTick();
        vi.advanceTimersByTime(2100);
        expect(close).toHaveBeenCalledOnce();
    });
});

describe('etiquetas en una lista', () => {
    const montar = (apagadas: string[] = []) => {
        const lista = ref(['a', 'b', 'c', 'd']);
        const w = pintar(() => h('ul', lista.value.map((e) => h('li', { key: e }, [h(KoreChip, { label: e, removable: true, disabled: apagadas.includes(e), onRemove: () => (lista.value = lista.value.filter((x) => x !== e)) })]))));
        return { lista, foco: () => document.activeElement?.getAttribute('aria-label'), boton: (e: string) => w.get<HTMLElement>(`[aria-label="Quitar: ${e}"]`) };
    };

    it('el foco pasa a la siguiente que se pueda quitar', async () => {
        const { foco, boton } = montar(['c']);
        boton('b').element.focus();
        await boton('b').trigger('keydown', { key: 'Delete' });
        await flushPromises();
        expect(foco()).toBe('Quitar: d');
    });

    it('mantener la tecla quita una, no todas', async () => {
        const { lista, boton } = montar();
        boton('a').element.focus();
        await boton('a').trigger('keydown', { key: 'Delete' });
        await flushPromises();
        await boton('b').trigger('keydown', { key: 'Delete', repeat: true });
        expect(lista.value).toEqual(['b', 'c', 'd']);
    });
});

describe('detalles', () => {
    it('un grupo de avatares no vuelca los demás datos de la persona', () => {
        const html = pintar(() => h(KoreAvatarGroup, { items: [{ id: 7, name: 'Ana Ruiz', email: 'ana@x.test' }] as any })).html();
        expect(html).not.toMatch(/ana@x\.test|id="7"/);
        expect(html).toContain('AR');
    });

    it('iniciales de emojis compuestos, banderas y «ß»', () => {
        const de = (name: string) => pintar(() => h(KoreAvatar, { name })).get('[aria-hidden="true"]').text();
        expect([de('🇲🇽 Mex'), de('👨‍👩‍👧 Familia'), de('ß x')]).toEqual(['🇲🇽M', '👨‍👩‍👧F', 'ßX']);
    });

    it('portapapeles: el fallo se ve', async () => {
        const w = pintar(() => h(KoreClipboard, { text: () => Promise.reject(new Error('servidor')), variant: 'icon' }));
        await w.get('button').trigger('click');
        await flushPromises();
        expect(w.get('svg').classes()).toContain('text-kore-destructive-text');
    });

    it('progreso automático sin valor no alarma, y NaN no se escribe', () => {
        const w = pintar(() => h(KoreProgress, { color: 'auto', value: NaN, showValue: true }));
        expect(w.html()).not.toMatch(/NaN|bg-kore-destructive/);
    });

    it('un texto vacío cuenta como dato que falta', () => {
        expect(pintar(() => h(KoreDescriptions, { items: [{ label: 'a', value: '' }], emptyText: '—' })).get('dd').text()).toBe('—');
    });

    it('la tecla + en una combinación', () => {
        expect(pintar(() => h(KoreKbd, { keys: 'mod++' })).findAll('kbd kbd').at(-1)!.text()).toBe('+');
    });

    it('la línea de tiempo cambia de lado en un idioma de derecha a izquierda', () => {
        const linea = (variant: 'left' | 'right') => pintar(() => h(KoreTimeline, { variant, items: [{ label: 'a' }] })).get('.kore-timeline-connector').classes();
        expect(linea('left')).toContain('rtl:right-[15px]');
        expect(linea('right')).toContain('rtl:left-[15px]!');
    });
});
