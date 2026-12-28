import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h, onMounted } from 'vue';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { KoreModals, useModal, useModalInstance, type KoreModalCloseReason, type KoreModalInstance } from '../src';
import { isScrollLocked, releaseScrollLock } from '../src/utils/scroll-lock';
import { hidratar, montar } from './helpers';

interface Usuario { id: number; nombre: string }

const montados: { unmount(): void }[] = [];

function anfitrion() {
    const { wrapper, kore } = montar(KoreModals);
    montados.push(wrapper);
    return { wrapper, modal: kore.modal };
}

/** Cierra emitiendo `close`. */
const Editar = defineComponent({
    props: { usuario: { type: Object as () => Usuario, required: true } },
    emits: { close: (_usuario?: Usuario) => true },
    setup: (props, { emit }) => () => [
        h('input', { id: 'nombre', value: props.usuario.nombre }),
        h('button', { id: 'guardar', onClick: () => emit('close', { ...props.usuario, nombre: 'Eva' }) }),
    ],
});

/** Cierra con la instancia, que deja a mano. */
let instancia: KoreModalInstance<number>;
const Contador = defineComponent(() => {
    instancia = useModalInstance<number>();
    return () => h('button', { id: 'crudo', onClick: instancia.close as never });
});

const ana: Usuario = { id: 1, nombre: 'Ana' };
const dialogos = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"]')];
const escape = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));

function anotar<T>(promesa: Promise<T>) {
    const r: { valor?: T; resuelta: boolean } = { resuelta: false };
    void promesa.then((v) => Object.assign(r, { valor: v, resuelta: true }));
    return r;
}

beforeEach(() => {
    window.scrollTo = vi.fn() as never;
    Object.defineProperty(HTMLElement.prototype, 'offsetParent', { configurable: true, get(this: HTMLElement) { return this.parentNode; } });
});

afterEach(() => {
    montados.splice(0).forEach((w) => w.unmount());
    releaseScrollLock();
    document.body.innerHTML = '';
});

describe('useModal', () => {
    it('abre el componente con sus props y las opciones del modal, y devuelve lo que emite', async () => {
        const { modal } = anfitrion();
        const promesa = modal.open(Editar, { usuario: ana }, { size: 'sm', title: 'Editar', class: 'mia' });
        expectTypeOf(promesa).resolves.toEqualTypeOf<Usuario | undefined>();
        const r = anotar(promesa);
        await flushPromises();

        expect(document.querySelector<HTMLInputElement>('#nombre')!.value).toBe('Ana');
        expect(dialogos()[0]!.classList.contains('sm:max-w-sm')).toBe(true);
        expect(dialogos()[0]!.classList.contains('mia')).toBe(true);
        expect(dialogos()[0]!.querySelector('h2')!.textContent).toBe('Editar');

        document.getElementById('guardar')!.click();
        await flushPromises();
        expect(r.valor).toEqual({ id: 1, nombre: 'Eva' });
        expect(dialogos()).toHaveLength(0);
        expect(isScrollLocked()).toBe(false);
    });

    it('los tipos: props obligatorias, y el resultado indicado a mano', () => {
        const { modal } = anfitrion();
        const comprobar = () => {
            // @ts-expect-error falta `usuario`
            void modal.open(Editar);
            // @ts-expect-error `usuario` no es un número
            void modal.open(Editar, { usuario: 3 });
            expectTypeOf(modal.open(Contador)).resolves.toBeUnknown();
            expectTypeOf(modal.open<number>(Contador)).resolves.toEqualTypeOf<number | undefined>();
        };
        expect(comprobar).toBeTypeOf('function');
    });

    it('la instancia cierra con un valor, y descartar da undefined', async () => {
        const { modal } = anfitrion();
        const con = anotar(modal.open<number>(Contador));
        await flushPromises();
        void instancia.close(7);
        await flushPromises();
        expect(con.valor).toBe(7);

        const sin = anotar(modal.open<number>(Contador));
        await flushPromises();
        escape();
        await flushPromises();
        expect(sin).toEqual({ valor: undefined, resuelta: true });

        // `@click="close"` pasa el evento: no es una respuesta.
        const crudo = anotar(modal.open<number>(Contador));
        await flushPromises();
        document.getElementById('crudo')!.click();
        await flushPromises();
        expect(crudo).toEqual({ valor: undefined, resuelta: true });
    });

    it('uno abierto desde otro se apila y cada uno responde lo suyo', async () => {
        const { modal } = anfitrion();
        const a = anotar(modal.open(Editar, { usuario: ana }));
        await flushPromises();
        const b = anotar(modal.open<number>(Contador));
        await flushPromises();
        expect(dialogos()).toHaveLength(2);

        void instancia.close(2);
        await flushPromises();
        expect(b.valor).toBe(2);
        expect(a.resuelta).toBe(false);
        expect(dialogos()).toHaveLength(1);
        document.getElementById('guardar')!.click();
        await flushPromises();
        expect(a.valor?.nombre).toBe('Eva');
    });

    it('beforeClose del componente manda sobre la opción y puede retener también el valor', async () => {
        const { modal } = anfitrion();
        const opcion = vi.fn(() => false);
        const r = anotar(modal.open<number>(Contador, null, { beforeClose: opcion }));
        await flushPromises();
        expect(await instancia.close(1)).toBe(false);
        expect(opcion).toHaveBeenCalledWith('api');

        const motivos: KoreModalCloseReason[] = [];
        instancia.beforeClose((motivo) => { motivos.push(motivo); return motivo === 'escape'; });
        expect(await instancia.close(2)).toBe(false);
        // El valor retenido no se cuela en un cierre posterior.
        escape();
        await flushPromises();
        expect(motivos).toEqual(['api', 'escape']);
        expect(r).toEqual({ valor: undefined, resuelta: true });
        expect(opcion).toHaveBeenCalledTimes(1);
    });

    it('closeAll y desmontar el anfitrión resuelven todo', async () => {
        const { wrapper, modal } = anfitrion();
        const a = anotar(modal.open(Editar, { usuario: ana }, { beforeClose: () => false }));
        const b = anotar(modal.open<number>(Contador));
        await flushPromises();
        modal.closeAll();
        await flushPromises();
        expect([a.resuelta, b.resuelta]).toEqual([true, true]);
        expect(dialogos()).toHaveLength(0);

        const c = anotar(modal.open<number>(Contador));
        await flushPromises();
        wrapper.unmount();
        await flushPromises();
        expect(c).toEqual({ valor: undefined, resuelta: true });
        expect(isScrollLocked()).toBe(false);
    });
});

describe('al cambiar de página', () => {
    afterEach(() => window.history.replaceState(null, '', '/'));

    it.each(['popstate', 'inertia:navigate'])('cierra los de la anterior sin preguntar, y deja los de la nueva (%s)', async (tipo) => {
        const { modal } = anfitrion();
        const viejo = anotar(modal.open<number>(Contador, null, { beforeClose: () => false }));
        await flushPromises();

        // Filtrar o paginar no es cambiar de página.
        window.history.pushState(null, '', '/?pagina=2');
        (tipo === 'popstate' ? window : document).dispatchEvent(new Event(tipo));
        await flushPromises();
        expect(viejo.resuelta).toBe(false);

        window.history.pushState(null, '', '/otra');
        const nuevo = anotar(modal.open(Editar, { usuario: ana }));
        (tipo === 'popstate' ? window : document).dispatchEvent(new Event(tipo));
        await flushPromises();
        expect(viejo).toEqual({ valor: undefined, resuelta: true });
        expect(nuevo.resuelta).toBe(false);
        expect(dialogos()).toHaveLength(1);
    });
});

describe('anfitrión y plugin', () => {
    it('sin anfitrión avisa y resuelve undefined', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { kore } = montar({ render: () => null });
        const r = anotar(kore.modal.open<number>(Contador));
        await flushPromises();

        expect(r.resuelta).toBe(true);
        expect(error.mock.calls.flat().join()).toContain('<KoreModals />');
    });

    it('sin plugin o fuera de un modal, un error que dice qué falta', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(() => mount({ setup: () => { useModal(); return () => null; } })).toThrow('createKoreUi()');
        expect(() => montar({ setup: () => { useModalInstance(); return () => null; } })).toThrow('useModal()');
    });

    it('se puede abrir en el onMounted de una página, antes que el layout', async () => {
        const Pagina = defineComponent(() => {
            const modal = useModal();
            onMounted(() => void modal.open(Contador));
            return () => null;
        });
        montados.push(montar(() => [h(Pagina), h(KoreModals)]).wrapper);
        await flushPromises();
        expect(dialogos()).toHaveLength(1);
    });

    it('se hidrata sin diferencias', async () => {
        const { teleports } = await hidratar(KoreModals);
        expect(teleports).toEqual({});
    });
});
