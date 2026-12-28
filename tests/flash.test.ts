// @vitest-environment-options { "url": "http://localhost/inicio" }
/**
 * Contra el router REAL de Inertia, con un cliente HTTP de mentira: cuándo se
 * actualiza y se repite `flash` es cosa suya, y un doble no lo probaría.
 */
import { http, router, App } from '@inertiajs/vue3';
import { mount } from '@vue/test-utils';
import { renderToString } from '@vue/server-renderer';
import { createSSRApp, defineComponent, h, ref } from 'vue';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createKoreUi } from '../src';
import type { InternalToastStore } from '../src/composables/toast';
import { useKoreFlash } from '../src/inertia';

const Tardio = defineComponent(() => {
    useKoreFlash();
    return () => null;
});
const tardio = ref(false);

const Pagina = defineComponent({
    props: { extra: String },
    setup() {
        useKoreFlash();
        return () => h('div', tardio.value ? [h(Tardio)] : []);
    },
});

let respuesta: Record<string, unknown> = {};
let url = '/inicio';
http.setClient({
    request: async () => ({
        status: 200,
        headers: { 'x-inertia': 'true' },
        data: JSON.stringify({ component: 'Pagina', props: { errors: {} }, url, version: '1', ...respuesta }),
    }),
});

// Inertia recoloca el scroll al navegar y jsdom no lo implementa.
window.scrollTo = () => {};

const kore = createKoreUi();
const store = kore.toast as InternalToastStore;
const titulos = () => store.items.map((t) => t.title);
const esperar = () => new Promise((r) => setTimeout(r, 30));

async function visitar(destino: string, datos: Record<string, unknown>, opciones: object = {}) {
    url = destino;
    respuesta = datos;
    await new Promise<void>((resolve) => router.visit(destino, { ...opciones, onFinish: () => resolve() }));
    await esperar();
}

describe('useKoreFlash con Inertia', () => {
    let wrapper: ReturnType<typeof mount>;
    afterAll(() => wrapper?.unmount());

    const aviso = { toast: 'Guardado' };

    it('muestra el flash de la primera carga, una sola vez', async () => {
        wrapper = mount(App as never, {
            props: {
                initialPage: { component: 'Pagina', props: { errors: {} }, url: '/inicio', version: '1', flash: { toast: 'Bienvenido' }, rememberedState: {} },
                initialComponent: Pagina,
                resolveComponent: () => Pagina,
            } as never,
            global: { plugins: [kore] },
        });
        await esperar();
        expect(titulos()).toEqual(['Bienvenido']);
        store.clear();
    });

    it('dos envíos con el mismo texto dan dos toasts', async () => {
        const mostrar = vi.spyOn(store, 'show');
        await visitar('/uno', { flash: aviso }, { method: 'post' });
        await visitar('/uno', { flash: aviso }, { method: 'post' });
        expect(mostrar).toHaveBeenCalledTimes(2);
        expect(store.items[0]!.count).toBe(2);
        mostrar.mockRestore();
        store.clear();
    });

    it('ni el reload parcial, ni las props diferidas, ni volver atrás lo repiten', async () => {
        await visitar('/dos', { flash: aviso });
        expect(titulos()).toEqual(['Guardado']);
        store.clear();

        await visitar('/dos', {}, { only: ['extra'], preserveState: true });
        await visitar('/tres', { flash: aviso });
        store.clear();
        await visitar('/tres', { props: { errors: {}, extra: 'x' } }, { only: ['extra'], async: true, deferredProps: true, preserveState: true });
        // Inertia copia aquí el flash anterior en un objeto nuevo: un `watch` lo repetiría.
        expect(titulos()).toEqual([]);

        const navegado = new Promise<void>((resolve) => {
            router.once('navigate', () => resolve());
        });
        window.history.back();
        await navegado;
        await esperar();
        expect(window.location.pathname).not.toBe('/tres');
        expect(titulos()).toEqual([]);
    });

    it.each([['una cadena', 'Copiado'], ['un objeto', { title: 'Copiado' }]])(
        'un componente montado tarde no repite %s ya mostrado, ni tras copiarlo las props diferidas',
        async (_, valor) => {
            tardio.value = false;
            await visitar('/tarde', { flash: { toast: valor } });
            await visitar('/tarde', {}, { only: ['extra'], async: true, deferredProps: true, preserveState: true });
            store.clear();
            tardio.value = true;
            await esperar();
            expect(titulos()).toEqual([]);

            // Y sigue vivo para el siguiente, aunque repita el texto.
            await visitar('/tarde', { flash: { toast: valor } }, { method: 'post', preserveState: true });
            expect(store.items.map((t) => t.count)).toEqual([1]);
            store.clear();
            tardio.value = false;
        },
    );

    it('acepta objeto, lista y router.flash; ignora con aviso lo que no tenga la forma', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        await visitar('/cuatro', {
            flash: {
                toast: [
                    { type: 'error', title: 'No', description: null, timeout: null },
                    { title: 'Con tiempo', description: 'd', timeout: 9 },
                    { type: 'raro', title: 'x' },
                    { description: 'sin título' },
                    { title: 'x', timeout: '5' },
                    7,
                ],
            },
        });
        expect(store.items.map((t) => [t.type, t.title, t.timeout])).toEqual([['error', 'No', 0], ['default', 'Con tiempo', 9]]);
        expect(warn).toHaveBeenCalledTimes(4);
        warn.mockRestore();
        store.clear();

        router.flash('toast', { type: 'success', title: 'En cliente' });
        await esperar();
        expect(titulos()).toEqual(['En cliente']);
        store.clear();
    });

    it.each([['una cadena', 'Guardado'], ['un objeto', { title: 'Guardado' }]])('flashear otra clave no repite %s', async (_, valor) => {
        await visitar('/cinco', { flash: { toast: valor } });
        store.clear();
        router.flash('otra', 1);
        router.flash('otra', 2);
        await esperar();
        expect(titulos()).toEqual([]);
        // Pedirlo otra vez desde el cliente sí lo muestra.
        router.flash('toast', valor);
        await esperar();
        expect(titulos()).toEqual(['Guardado']);
        store.clear();
        // Y una respuesta que cambia las dos claves a la vez, también.
        await visitar('/cinco', { flash: { toast: valor, otra: 3 } }, { method: 'post' });
        expect(titulos()).toEqual(['Guardado']);
        store.clear();
    });

    it('al desmontar deja de escuchar', async () => {
        wrapper.unmount();
        router.flash('toast', 'nadie');
        await esperar();
        expect(titulos()).toEqual([]);
    });

    it('volver atrás hasta una carga completa no repite el flash de su HTML', async () => {
        const navegacion = vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type: 'back_forward' }] as never);
        const datos = document.createElement('script');
        datos.type = 'application/json';
        datos.dataset.page = 'app';
        datos.textContent = JSON.stringify({ flash: { toast: { title: 'Viejo' } } });
        document.body.append(datos);

        for (const [title, esperado] of [['Viejo', []], ['Nuevo', ['Nuevo']]] as const) {
            const kore2 = createKoreUi();
            const otra = mount(App as never, {
                props: {
                    initialPage: { component: 'Pagina', props: { errors: {} }, url: window.location.pathname, version: '1', flash: { toast: { title } }, rememberedState: {} },
                    initialComponent: Pagina,
                    resolveComponent: () => Pagina,
                } as never,
                global: { plugins: [kore2] },
            });
            await esperar();
            expect((kore2.toast as InternalToastStore).items.map((t) => t.title)).toEqual(esperado);
            otra.unmount();
        }
        datos.remove();
        navegacion.mockRestore();
    });

    it('un layout montado después muestra el flash pendiente, con otra clave, y no dos veces', async () => {
        const kore2 = createKoreUi();
        const store2 = kore2.toast as InternalToastStore;
        router.flash('aviso', 'Pendiente');
        const Doble = defineComponent(() => {
            useKoreFlash({ key: 'aviso' });
            useKoreFlash({ key: 'aviso' });
            return () => null;
        });
        // La App anterior dejó su página puesta: se monta otra con ese flash.
        const otra = mount(App as never, {
            props: {
                initialPage: { component: 'P', props: { errors: {} }, url: window.location.pathname, version: '1', flash: { aviso: 'Pendiente' }, rememberedState: {} },
                initialComponent: Doble,
                resolveComponent: () => Doble,
            } as never,
            global: { plugins: [kore2] },
        });
        await esperar();
        expect(store2.items.map((t) => [t.title, t.count])).toEqual([['Pendiente', 1]]);
        otra.unmount();
    });
});

describe('useKoreFlash en SSR', () => {
    it('no escucha ni muestra nada', async () => {
        const app = createKoreUi();
        const on = vi.spyOn(router, 'on');
        const Layout = defineComponent(() => {
            useKoreFlash();
            return () => h('div');
        });
        await renderToString(createSSRApp(Layout).use(app));
        expect(on).not.toHaveBeenCalled();
        expect((app.toast as InternalToastStore).items).toHaveLength(0);
    });
});
