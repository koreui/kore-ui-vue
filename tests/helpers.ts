import { renderToString } from '@vue/server-renderer';
import { mount, type VueWrapper } from '@vue/test-utils';
import { createSSRApp, h, type Component } from 'vue';
import { expect, vi } from 'vitest';
import { createKoreUi, type KoreOptions } from '../src';

type Props = Record<string, unknown>;
type Slots = Record<string, (props?: never) => unknown>;

/** Monta dentro del documento (foco, teclado y teleports lo necesitan) con la librería instalada. */
export function montar(componente: Component, opciones: { props?: Props; slots?: Slots; kore?: KoreOptions } = {}) {
    const kore = createKoreUi(opciones.kore);
    const wrapper: VueWrapper = mount(componente, {
        props: opciones.props,
        slots: opciones.slots as never,
        attachTo: document.body,
        global: { plugins: [kore] },
    });
    return { wrapper, kore };
}

/**
 * Renderiza en el servidor e hidrata en el cliente, y falla si Vue avisa de
 * cualquier diferencia. Devuelve el HTML del servidor.
 */
export async function hidratar(componente: Component, props: Props = {}, slots: Slots = {}, kore: KoreOptions = {}) {
    const crear = () => {
        const app = createSSRApp({ render: () => h(componente, props, slots) });
        app.use(createKoreUi(kore));
        return app;
    };

    const ventana = globalThis.window;
    const documento = globalThis.document;
    vi.stubGlobal('window', undefined);
    vi.stubGlobal('document', undefined);
    let html: string;
    const teleports: Record<string, string> = {};
    try {
        const ctx: { teleports?: Record<string, string> } = {};
        html = await renderToString(crear(), ctx);
        Object.assign(teleports, ctx.teleports);
    } finally {
        vi.stubGlobal('window', ventana);
        vi.stubGlobal('document', documento);
    }

    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const raiz = document.createElement('div');
    raiz.innerHTML = html;
    document.body.append(raiz);
    const app = crear();
    app.mount(raiz);
    await Promise.resolve();
    expect(aviso.mock.calls.flat().map(String)).toEqual([]);
    expect(error.mock.calls.flat().map(String)).toEqual([]);
    app.unmount();
    raiz.remove();

    return { html, teleports };
}
