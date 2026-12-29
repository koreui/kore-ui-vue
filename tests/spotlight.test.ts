import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, nextTick, ref } from 'vue';
import { KoreModals, KoreSpotlight, useSpotlight, useSpotlightItems, type KoreSpotlightItem, type SpotlightStore } from '../src';
import { fuzzySearch } from '../src/utils/fuzzy';
import { hidratar, montar } from './helpers';

const montados: VueWrapper[] = [];
let mando!: SpotlightStore;
const Mando = defineComponent({ setup: () => ((mando = useSpotlight()), () => null) });

function crear(props: Record<string, unknown> = {}, extra = '', setup: () => object = () => ({})) {
    const { wrapper } = montar(defineComponent({
        components: { KoreModals, KoreSpotlight, Mando },
        template: `<button id="fuera">Fuera</button><KoreSpotlight v-bind="props" /><Mando />${extra}`,
        setup: () => ({ props, ...setup() }),
    }));
    montados.push(wrapper);
    return wrapper;
}

const pausa = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const asentar = async (ms = 0): Promise<void> => {
    await nextTick();
    await pausa(ms);
    await nextTick();
};
const q = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector<T>(s)!;
const opciones = (): string[] => [...document.querySelectorAll('[role="option"]')].map((o) => o.querySelector('.truncate.text-sm')!.textContent!);
const campo = (): HTMLInputElement => q<HTMLInputElement>('[role="combobox"]');
const tecla = (key: string, el: Element = document.activeElement ?? document.body, extra: KeyboardEventInit = {}): KeyboardEvent => {
    for (const ahora = Date.now(); Date.now() === ahora; );
    const evento = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra });
    el.dispatchEvent(evento);
    return evento;
};
const escribir = async (texto: string): Promise<void> => {
    campo().value = texto;
    campo().dispatchEvent(new Event('input', { bubbles: true }));
    await asentar();
};
const seVe = (): boolean => q('[role="dialog"]') !== null && q('[role="dialog"]').style.display !== 'none';

beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) { return this.parentElement; });
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
});
afterEach(() => {
    montados.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = '';
    localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

const ITEMS: KoreSpotlightItem[] = [
    { name: 'Usuarios', group: 'Ir a', href: '#usuarios', synonyms: ['personas'] },
    { name: 'Facturación', group: 'Ir a', href: '#facturas' },
    { name: 'Vaciar caché', description: 'Borra lo guardado', hidden: true },
];

describe('búsqueda aproximada', () => {
    const buscar = (texto: string): string[] => fuzzySearch(texto, ITEMS).map((i) => i.name);
    it('sin acentos, por sinónimos, por letras sueltas y por la descripción', () => {
        expect(buscar('facturacion')).toEqual(['Facturación']);
        expect(buscar('perso')).toEqual(['Usuarios']);
        expect(buscar('usrs')).toEqual(['Usuarios']);
        expect(buscar('guardado')).toEqual(['Vaciar caché']);
        expect(buscar('zzz')).toEqual([]);
    });
    it('las palabras en cualquier orden, y no unas letras sueltas', () => {
        const buscarEn = (texto: string): string[] => fuzzySearch(texto, [{ name: 'Nuevo usuario' }, { name: 'Restablecer contraseña' }]).map((i) => i.name);
        expect(buscarEn('usuario nuevo')).toEqual(['Nuevo usuario']);
        expect(buscarEn('nuevo  usuario')).toEqual(['Nuevo usuario']);
        expect(buscarEn('usuario viejo')).toEqual([]);
        expect(buscarEn('cosa')).toEqual([]);
    });
});

describe('KoreSpotlight', () => {
    it('Ctrl+K la abre con el foco dentro y Escape la cierra y lo devuelve', async () => {
        crear({ items: ITEMS });
        q('#fuera').focus();
        expect(tecla('k', document.activeElement!, { ctrlKey: true }).defaultPrevented).toBe(true);
        await asentar();
        expect(seVe()).toBe(true);
        expect(document.activeElement).toBe(campo());
        expect(opciones()).toEqual(['Usuarios', 'Facturación']);
        tecla('Escape');
        await asentar();
        expect(seVe()).toBe(false);
        expect(document.activeElement).toBe(q('#fuera'));
        expect(document.body.style.overflow).toBe('');
    });

    it('deja pasar el atajo que ya ha atendido otro, y `shortcut: false` lo apaga', async () => {
        crear({ items: ITEMS });
        q('#fuera').addEventListener('keydown', (e) => e.preventDefault());
        tecla('k', q('#fuera'), { metaKey: true });
        await asentar();
        expect(mando.isOpen).toBe(false);
        montados.splice(0).forEach((w) => w.unmount());
        crear({ items: ITEMS, shortcut: false });
        tecla('k', document.body, { ctrlKey: true });
        expect(mando.isOpen).toBe(false);
    });

    it('se busca y se elige con el teclado; la acción corre con todo cerrado', async () => {
        const visto: boolean[] = [];
        const action = vi.fn(() => void visto.push(mando.isOpen));
        crear({ items: [...ITEMS, { name: 'Tema oscuro', action }] });
        mando.open();
        await asentar();
        await escribir('os');
        tecla('ArrowDown');
        await asentar();
        const activa = document.getElementById(campo().getAttribute('aria-activedescendant')!)!;
        expect(activa.getAttribute('aria-selected')).toBe('true');
        await escribir('oscuro');
        expect(opciones()).toEqual(['Tema oscuro']);
        tecla('Enter');
        await asentar();
        expect(action).toHaveBeenCalledOnce();
        expect(visto).toEqual([false]);
    });

    it('no elige mientras se compone una palabra en japonés', async () => {
        crear({ items: ITEMS });
        mando.open();
        await asentar();
        tecla('Enter', campo(), { isComposing: true });
        await asentar();
        expect(mando.isOpen).toBe(true);
    });

    it('los pasos: lista, texto validado, y volver con retroceso', async () => {
        const action = vi.fn();
        crear({
            items: [{
                name: 'Invitar', action, steps: [
                    { type: 'select', placeholder: 'Rol', options: { admin: 'Administrador', lector: 'Lector' } },
                    { type: 'input', placeholder: 'Correo', validate: (t: string) => (t.includes('@') ? null : 'No es un correo') },
                ],
            }],
        });
        mando.open();
        await asentar();
        tecla('Enter');
        await asentar();
        expect(opciones()).toEqual(['Administrador', 'Lector']);
        await escribir('lec');
        tecla('Enter');
        await asentar();
        expect(campo().placeholder).toBe('Correo');
        await escribir('ana');
        tecla('Enter');
        await asentar();
        expect(q('[role="status"]').textContent).toBe('No es un correo');
        expect(action).not.toHaveBeenCalled();
        await escribir('');
        tecla('Backspace');
        await asentar();
        expect(campo().placeholder).toBe('Rol');
        await escribir('admin');
        tecla('Enter');
        await asentar();
        await escribir('ana@b.es');
        tecla('Enter');
        await asentar();
        expect(action).toHaveBeenCalledWith('admin', 'ana@b.es');
    });

    it('enseña las que comparten nombre o id en grupos distintos, y las del mismo grupo y dirección una vez', async () => {
        crear({ items: [
            { name: 'Nuevo', group: 'Clientes', href: '#c' }, { name: 'Nuevo', group: 'Pedidos', href: '#p' }, { name: 'C++' }, { name: 'C#' },
            { id: 2, name: 'Ana', group: 'Clientes' }, { id: 2, name: 'Pedido 2', group: 'Pedidos' }, { id: 2, name: 'Repetida', group: 'Clientes' },
        ] });
        mando.open();
        await asentar();
        expect(opciones().sort()).toEqual(['Ana', 'C#', 'C++', 'Nuevo', 'Nuevo', 'Pedido 2']);
    });

    it('al elegir con el ratón, el paso siguiente recibe el foco', async () => {
        crear({ items: [{ name: 'Invitar', steps: [
            { type: 'select', placeholder: 'Rol', options: { lector: 'Lector' } }, { type: 'input', placeholder: 'Correo' },
        ], action: vi.fn() }] });
        mando.open();
        await asentar();
        for (let i = 0; i < 2; i++) {
            (document.activeElement as HTMLElement).blur();
            q('[role="option"]').click();
            await asentar();
        }
        expect(document.activeElement).toBe(campo());
    });

    it('el atajo sirve en un teclado ruso y con Mayúsculas en «/», y si se mantiene no llega al navegador', async () => {
        crear({ items: ITEMS });
        expect(tecla('л', document.body, { code: 'KeyK', ctrlKey: true }).defaultPrevented).toBe(true);
        expect(mando.isOpen).toBe(true);
        expect(tecla('k', document.body, { ctrlKey: true, repeat: true }).defaultPrevented).toBe(true);
        expect(mando.isOpen).toBe(true);
        montados.splice(0).forEach((w) => w.unmount());
        crear({ items: ITEMS, shortcut: '/' });
        tecla('/', document.body, { code: 'Digit7', ctrlKey: true, shiftKey: true });
        expect(mando.isOpen).toBe(true);
    });

    it('sin recientes no guarda lo que se elige', async () => {
        crear({ items: [{ id: 'a', name: 'Inicio', action: () => undefined }], showRecent: false });
        mando.open();
        await asentar();
        tecla('ArrowDown', campo());
        tecla('Enter', campo());
        await asentar();

        expect(seVe()).toBe(false);
        expect(localStorage.length).toBe(0);
    });

    it('un reciente estropeado no rompe nada', async () => {
        localStorage.setItem('kore-spotlight-recent', JSON.stringify([{ id: 'a', name: 'Mal', href: { x: 1 } }]));
        crear({ items: ITEMS });
        mando.open();
        await asentar();
        expect(opciones()).toEqual(['Usuarios', 'Facturación']);
    });

    it('busca en el servidor, con espera, y tira lo que llega tarde', async () => {
        const pendientes: Record<string, (r: KoreSpotlightItem[]) => void> = {};
        const search = vi.fn((texto: string) => new Promise<KoreSpotlightItem[]>((r) => (pendientes[texto] = r)));
        crear({ items: ITEMS, search, debounce: 5 });
        mando.open();
        await asentar();
        await escribir('an');
        await asentar(15);
        await escribir('ana');
        await asentar(15);
        expect(search.mock.calls.map(([t]) => t)).toEqual(['an', 'ana']);
        pendientes.ana!([{ name: 'Ana Ruiz' }]);
        await asentar();
        pendientes.an!([{ name: 'Antonio' }]);
        await asentar();
        expect(opciones()).toEqual(['Ana Ruiz']);
    });

    it('si el servidor falla, lo dice', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        crear({ search: () => Promise.reject(new Error('500')), debounce: 0 });
        mando.open();
        await asentar();
        await escribir('ana');
        await asentar(5);
        expect(q('[role="status"]').textContent).toBe('No se pudo cargar');
    });

    it('recuerda lo último, lo repite aunque no esté en la lista si tiene dirección, y se borra', async () => {
        localStorage.setItem('kore-spotlight-recent', JSON.stringify([{ id: 'pedido-7', name: 'Pedido 7', href: '#p7' }, { id: 'perdido', name: 'Sin dirección' }]));
        crear({ items: ITEMS });
        mando.open();
        await asentar();
        expect(opciones()).toEqual(['Pedido 7', 'Usuarios', 'Facturación']);
        [...document.querySelectorAll<HTMLElement>('[role="option"]')][1]!.click();
        await asentar();
        mando.open();
        await asentar();
        expect(opciones().slice(0, 2)).toEqual(['Usuarios', 'Pedido 7']);
        [...document.querySelectorAll<HTMLElement>('[role="dialog"] button')].at(-1)!.click();
        await asentar();
        expect(opciones()).toEqual(['Usuarios', 'Facturación']);
        expect(localStorage.getItem('kore-spotlight-recent')).toBeNull();
    });

    it('una página añade sus entradas mientras está en pantalla', async () => {
        const esta = ref(true);
        const Pagina = defineComponent({ setup: () => (useSpotlightItems(() => [{ name: 'De la página' }]), () => null) });
        crear({ items: ITEMS }, '<component :is="Pagina" v-if="esta" />', () => ({ Pagina, esta }));
        await asentar();
        mando.open('página');
        await asentar();
        expect(opciones()).toEqual(['De la página']);
        esta.value = false;
        await asentar();
        expect(opciones()).toEqual([]);
        expect(q('[role="status"]').textContent).toContain('página');
    });

    it('al navegar se cierra, y al desmontar no deja nada', async () => {
        const w = crear({ items: ITEMS });
        mando.open();
        await asentar();
        document.dispatchEvent(new CustomEvent('inertia:navigate'));
        await asentar();
        expect(mando.isOpen).toBe(false);
        mando.open();
        await asentar();
        montados.splice(0);
        w.unmount();
        expect(document.body.style.overflow).toBe('');
        expect(mando.isOpen).toBe(false);
    });

    it('en el servidor no pinta nada', async () => {
        expect((await hidratar(KoreSpotlight, { items: ITEMS })).html).toBe('<!--v-if-->');
    });
});
