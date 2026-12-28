import { flushPromises } from '@vue/test-utils';
import { defineComponent, h, KeepAlive, nextTick, onUnmounted, ref, type Ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KoreModal, KoreToaster } from '../src';
import { useLayer } from '../src/composables/layers';
import { isScrollLocked, releaseScrollLock } from '../src/utils/scroll-lock';
import { hidratar, montar } from './helpers';

type Montado = ReturnType<typeof montar>['wrapper'];
const montados: Montado[] = [];

function crear(...args: Parameters<typeof montar>) {
    const { wrapper } = montar(...args);
    montados.push(wrapper);
    return wrapper;
}

const contenido = () => [h('input', { id: 'campo' }), h('button', { id: 'guardar' }, 'Guardar')];
const modal = (props = {}, slots: Record<string, unknown> = { default: contenido }) => crear(KoreModal, { props, slots: slots as never });

const dialogos = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"]')];
const visibles = () => dialogos().filter((d) => d.style.display !== 'none');
const dialogo = () => dialogos()[0]!;
const contenedor = (d = dialogo()) => d.parentElement!.parentElement!;
const escape = (extra = {}) => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, ...extra }));
const puntero = (el: Element, tipo: string, clientY = 0) => el.dispatchEvent(new MouseEvent(tipo, { bubbles: true, composed: true, clientY }));
const frame = () => new Promise((r) => requestAnimationFrame(r));

/** `suelta` es donde cae el click; por defecto, donde se ha pulsado. */
function pulsar(el: Element, suelta = el): void {
    puntero(el, 'pointerdown');
    puntero(suelta, 'click');
}

beforeEach(() => {
    window.scrollTo = vi.fn() as never;
    HTMLElement.prototype.setPointerCapture = vi.fn();
    // jsdom no calcula layout: sin esto no hay nada enfocable.
    Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
        configurable: true,
        get(this: HTMLElement) { return this.closest('[style*="display: none"]') ? null : this.parentNode; },
    });
});

afterEach(() => {
    montados.splice(0).forEach((w) => w.unmount());
    releaseScrollLock();
    document.body.innerHTML = '';
});

describe('abrir y cerrar', () => {
    it('no monta el contenido hasta que se abre', async () => {
        const slot = vi.fn(contenido);
        const wrapper = modal({ open: false }, { default: slot });
        await flushPromises();

        expect(slot).not.toHaveBeenCalled();
        expect(dialogos()).toHaveLength(0);

        await wrapper.setProps({ open: true });
        await flushPromises();
        expect(visibles()).toHaveLength(1);
        expect(wrapper.emitted('opened')).toHaveLength(1);
    });

    it('abierto de inicio se abre al montar', async () => {
        const wrapper = modal({ open: true });
        await flushPromises();

        expect(visibles()).toHaveLength(1);
        expect(isScrollLocked()).toBe(true);
        expect(wrapper.emitted('opened')).toHaveLength(1);
    });

    it('al cerrar desmonta el contenido, salvo destroyOnClose a false', async () => {
        const wrapper = modal({ open: true });
        await flushPromises();
        await wrapper.setProps({ open: false });
        await flushPromises();
        expect(dialogos()).toHaveLength(0);

        await wrapper.setProps({ destroyOnClose: false, open: true });
        await flushPromises();
        document.querySelector<HTMLInputElement>('#campo')!.value = 'memoria';
        await wrapper.setProps({ open: false });
        await flushPromises();
        expect(dialogos()).toHaveLength(1);
        expect(visibles()).toHaveLength(0);
        await wrapper.setProps({ open: true });
        await flushPromises();
        expect(document.querySelector<HTMLInputElement>('#campo')!.value).toBe('memoria');
    });

    it('los tres slots reciben close, y el cierre avisa en orden', async () => {
        const wrapper = modal({ open: true }, {
            header: ({ close }: { close: () => void }) => h('button', { id: 'h', onClick: close }),
            default: ({ close }: { close: () => void }) => h('button', { id: 'd', onClick: close }),
            footer: ({ close }: { close: () => void }) => h('button', { id: 'f', onClick: close }),
        });
        for (const id of ['h', 'd', 'f']) {
            await wrapper.setProps({ open: true });
            await flushPromises();
            document.getElementById(id)!.click();
            await flushPromises();
            await wrapper.setProps({ open: false });
        }

        expect(wrapper.emitted('update:open')).toEqual([[false], [false], [false]]);
        expect(wrapper.emitted('close')).toEqual([['api'], ['api'], ['api']]);
        expect(wrapper.emitted('closed')).toHaveLength(3);
    });

    it('espera a que acabe la animación de salida para quitarse', async () => {
        const wrapper = modal({ open: true });
        await flushPromises();
        let acabar!: () => void;
        const finished = new Promise<void>((r) => (acabar = r));
        // Una animación infinita del consumidor no cuenta: solo las transiciones.
        dialogo().getAnimations = () => [{ transitionProperty: 'opacity', finished }, { finished: new Promise(() => {}) }] as never;

        await wrapper.setProps({ open: false });
        await flushPromises();
        expect(wrapper.emitted('close')).toHaveLength(1);
        expect(wrapper.emitted('closed')).toBeUndefined();
        expect(dialogos()).toHaveLength(1);
        // La página ya es utilizable mientras tanto.
        expect(isScrollLocked()).toBe(false);

        acabar();
        await flushPromises();
        expect(wrapper.emitted('closed')).toHaveLength(1);
        expect(dialogos()).toHaveLength(0);
    });

    it('reabrir a media salida no lo desmonta', async () => {
        const wrapper = modal({ open: true });
        await flushPromises();
        let acabar!: () => void;
        const finished = new Promise<void>((r) => (acabar = r));
        dialogo().getAnimations = () => [{ transitionProperty: 'opacity', finished }] as never;
        await wrapper.setProps({ open: false });
        await wrapper.setProps({ open: true });
        acabar();
        await flushPromises();

        expect(visibles()).toHaveLength(1);
        expect(wrapper.emitted('closed')).toBeUndefined();
        expect(isScrollLocked()).toBe(true);
    });

    it('abrir y cerrar en el mismo tick no deja nada tomado', async () => {
        const wrapper = modal({ open: false });
        void wrapper.setProps({ open: true });
        await nextTick();
        await wrapper.setProps({ open: false });
        await flushPromises();

        expect(isScrollLocked()).toBe(false);
        expect(dialogos()).toHaveLength(0);
    });
});

describe('aspecto', () => {
    it('cada tipo lleva sus clases y su animación', async () => {
        const clases = async (props: Record<string, unknown>) => {
            const wrapper = modal({ open: true, ...props });
            await flushPromises();
            const r = { panel: dialogo().className, caja: dialogo().parentElement!.className };
            wrapper.unmount();
            return r;
        };

        const centrado = await clases({});
        expect(centrado.panel).toContain('my-auto rounded-kore-xl border border-kore-border kore-pop');
        expect(centrado.panel).toContain('lg:max-w-2xl');
        expect(centrado.caja).toContain('justify-center');
        expect(centrado.caja).not.toContain('text-center');

        const derecha = await clases({ type: 'drawer', size: 'md' });
        expect(derecha.panel).toContain('kore-drawer');
        expect(derecha.panel).toContain('sm:max-w-md');
        expect(derecha.panel).not.toContain('--kore-drawer-from');
        expect(derecha.caja).toContain('justify-end');
        const izquierda = await clases({ type: 'drawer', position: 'left' });
        expect(izquierda.panel).toContain('[--kore-drawer-from:-100%]');
        expect(izquierda.caja).toContain('justify-start');

        expect((await clases({ type: 'bottom-sheet' })).caja).toContain('items-end');
        const completo = await clases({ type: 'fullscreen' });
        expect(completo.panel).toContain('max-w-full');
        expect(completo.caja).toContain('items-stretch');
    });

    it('el desenfoque sale de la configuración y la prop manda', async () => {
        const velo = () => document.querySelector('.bg-kore-backdrop\\/50')!.className;
        const wrapper = crear(KoreModal, { props: { open: true }, kore: { overlay: { backdropBlur: true } } });
        await flushPromises();
        expect(velo()).toContain('backdrop-blur-sm');
        await wrapper.setProps({ backdropBlur: false });
        expect(velo()).not.toContain('backdrop-blur-sm');
    });

    it('sin movimiento por prop o por el contenedor donde está escrito', async () => {
        const raiz = () => document.querySelector<HTMLElement>('[data-kore-layer="modal"]')!.dataset.koreMotion;
        const suelto = modal({ open: true, animated: false });
        await flushPromises();
        expect(raiz()).toBe('off');
        suelto.unmount();

        crear(() => h('div', { 'data-kore-motion': 'off' }, h('p', h(KoreModal, { open: true }))));
        await flushPromises();
        expect(raiz()).toBe('off');
    });
});

describe('accesibilidad', () => {
    it('se nombra y describe solo con nodos que existen', async () => {
        const wrapper = modal({ open: true, title: 'Editar', description: 'Los datos' });
        await flushPromises();
        const nodo = (attr: string) => document.getElementById(dialogo().getAttribute(attr) ?? '')?.textContent;

        expect(dialogo().getAttribute('aria-modal')).toBe('true');
        expect(nodo('aria-labelledby')).toBe('Editar');
        expect(nodo('aria-describedby')).toBe('Los datos');

        await wrapper.setProps({ title: undefined, description: undefined });
        expect(dialogo().hasAttribute('aria-labelledby')).toBe(false);
        expect(dialogo().hasAttribute('aria-describedby')).toBe(false);
    });

    it('con cabecera propia el título pasa a aria-label', async () => {
        modal({ open: true, title: 'Editar', description: 'x' }, { header: () => h('h2', 'Otra cosa') });
        await flushPromises();

        expect(dialogo().getAttribute('aria-label')).toBe('Editar');
        expect(dialogo().hasAttribute('aria-labelledby')).toBe(false);
        expect(dialogo().hasAttribute('aria-describedby')).toBe(false);
    });

    it('los atributos van al panel y pueden nombrarlo', async () => {
        modal({ open: true, class: 'mia', 'data-x': '1', 'aria-labelledby': 'fuera' });
        await flushPromises();

        expect(dialogo().classList.contains('mia')).toBe(true);
        expect(dialogo().dataset.x).toBe('1');
        expect(dialogo().getAttribute('aria-labelledby')).toBe('fuera');
    });

    it('el botón de cerrar tiene nombre y se puede quitar', async () => {
        const wrapper = modal({ open: true });
        await flushPromises();
        const boton = dialogo().querySelector<HTMLElement>('[aria-label="Cerrar"]')!;
        await wrapper.setProps({ closable: false });
        expect(dialogo().querySelector('[aria-label="Cerrar"]')).toBeNull();
        await wrapper.setProps({ closable: true });
        dialogo().querySelector<HTMLElement>('[aria-label="Cerrar"]')!.click();
        await flushPromises();

        expect(boton).toBeTruthy();
        expect(wrapper.emitted('close')).toEqual([['button']]);
    });

    it('lo de detrás queda inerte, también lo que llega después, y las capas sueltas no', async () => {
        document.body.innerHTML = '<main></main><aside inert></aside>';
        const [main, aside] = [...document.body.children] as HTMLElement[];
        const wrapper = modal({ open: true });
        await flushPromises();
        const raiz = document.querySelector('[data-kore-layer="modal"]')!;
        expect(main!.hasAttribute('inert')).toBe(true);
        expect(raiz.hasAttribute('inert')).toBe(false);

        const tarde = document.createElement('div');
        const lista = document.createElement('div');
        lista.setAttribute('data-kore-layer', '');
        document.body.append(tarde, lista);
        await flushPromises();
        expect(tarde.hasAttribute('inert')).toBe(true);
        expect(lista.hasAttribute('inert')).toBe(false);

        await wrapper.setProps({ open: false });
        await flushPromises();
        expect(main!.hasAttribute('inert')).toBe(false);
        expect(tarde.hasAttribute('inert')).toBe(false);
        // Lo puso el consumidor: no es nuestro.
        expect(aside!.hasAttribute('inert')).toBe(true);
    });
});

describe('Escape y clic fuera', () => {
    it('cierran, y cada uno se puede apagar por prop o por configuración', async () => {
        const wrapper = modal({ open: true });
        await flushPromises();
        expect(escape()).toBe(false);
        await flushPromises();
        await wrapper.setProps({ open: false });
        await wrapper.setProps({ open: true });
        await flushPromises();
        pulsar(contenedor());
        await flushPromises();
        expect(wrapper.emitted('close')).toEqual([['escape'], ['backdrop']]);
        wrapper.unmount();

        const fijo = crear(KoreModal, { props: { open: true, closeOnEscape: false }, kore: { overlay: { closeOnClickAway: false } } });
        await flushPromises();
        escape();
        pulsar(contenedor());
        await flushPromises();
        expect(fijo.emitted('update:open')).toBeUndefined();
        await fijo.setProps({ closeOnClickAway: true });
        pulsar(contenedor());
        await flushPromises();
        expect(fijo.emitted('update:open')).toEqual([[false]]);
    });

    it('un clic que empieza o acaba dentro no cierra', async () => {
        const wrapper = modal({ open: true });
        await flushPromises();
        const dentro = document.querySelector('#campo')!;

        pulsar(dentro, contenedor());
        pulsar(contenedor(), dentro);
        pulsar(dentro);
        await flushPromises();
        expect(wrapper.emitted('update:open')).toBeUndefined();
    });

    it('pulsar algo que desaparece al pulsarlo no cuenta como clic fuera', async () => {
        const wrapper = modal({ open: true });
        await flushPromises();
        const boton = document.querySelector<HTMLElement>('#guardar')!;
        boton.addEventListener('pointerdown', () => boton.remove());
        puntero(boton, 'pointerdown');
        puntero(contenedor(), 'click');
        await flushPromises();

        expect(wrapper.emitted('update:open')).toBeUndefined();
    });

    it('beforeClose puede impedirlo, también con una promesa, y sabe la causa', async () => {
        const beforeClose = vi.fn<(r: string) => boolean | Promise<boolean>>(() => false);
        const wrapper = modal({ open: true, beforeClose });
        await flushPromises();
        escape();
        await flushPromises();
        expect(wrapper.emitted('update:open')).toBeUndefined();

        let responder!: (v: boolean) => void;
        beforeClose.mockImplementation(() => new Promise((r) => (responder = r)));
        pulsar(contenedor());
        escape();
        await flushPromises();
        // Mientras pregunta, no vuelve a preguntar.
        expect(beforeClose.mock.calls).toEqual([['escape'], ['backdrop']]);
        responder(true);
        await flushPromises();
        expect(wrapper.emitted('update:open')).toEqual([[false]]);
    });

    it('una respuesta de beforeClose que llega tarde no cierra la siguiente apertura', async () => {
        const respuestas: ((v: boolean) => void)[] = [];
        const wrapper = modal({ open: true, beforeClose: () => new Promise((r) => respuestas.push(r)) });
        await flushPromises();
        escape();
        await wrapper.setProps({ open: false });
        await flushPromises();
        await wrapper.setProps({ open: true });
        await flushPromises();

        // La nueva pregunta por su cuenta, sin esperar a la anterior.
        escape();
        expect(respuestas).toHaveLength(2);
        respuestas[0]!(true);
        await flushPromises();
        expect(wrapper.emitted('update:open')).toBeUndefined();
        respuestas[1]!(true);
        await flushPromises();
        expect(wrapper.emitted('update:open')).toEqual([[false]]);
    });

    it('con un select abierto encima, ni Escape ni el clic fuera se llevan el modal', async () => {
        const Lista = defineComponent(() => {
            const abierta = ref(true);
            const capa = useLayer(() => cerrar());
            const cerrar = () => { abierta.value = false; capa.close(); };
            // Como un select: se cierra al pulsar fuera, antes de que llegue el click.
            document.addEventListener('pointerdown', cerrar, true);
            onUnmounted(() => document.removeEventListener('pointerdown', cerrar, true));
            return () => h('button', { id: 'lista', onClick: () => { abierta.value = true; capa.open(); } }, String(abierta.value));
        });
        const wrapper = modal({ open: true }, { default: () => h(Lista) });
        await flushPromises();
        const lista = document.querySelector<HTMLElement>('#lista')!;

        lista.click();
        escape();
        await flushPromises();
        expect(lista.textContent).toBe('false');
        expect(wrapper.emitted('update:open')).toBeUndefined();

        lista.click();
        pulsar(contenedor());
        await flushPromises();
        expect(lista.textContent).toBe('false');
        expect(wrapper.emitted('update:open')).toBeUndefined();

        pulsar(contenedor());
        await flushPromises();
        expect(wrapper.emitted('update:open')).toEqual([[false]]);
    });
});

describe('foco', () => {
    it('entra en el primer control y no en el aspa, y vuelve al disparador', async () => {
        document.body.innerHTML = '<button id="disparador"></button>';
        document.getElementById('disparador')!.focus();
        const wrapper = modal({ open: true, title: 'Editar' });
        await flushPromises();
        await frame();
        expect(document.activeElement!.id).toBe('campo');

        await wrapper.setProps({ open: false });
        expect(document.activeElement!.id).toBe('disparador');
    });

    it('autofocus manda, y sin nada enfocable lo toma el panel', async () => {
        const uno = modal({ open: true }, { default: () => [h('input'), h('input', { id: 'este', autofocus: true })] });
        await flushPromises();
        await frame();
        expect(document.activeElement!.id).toBe('este');
        uno.unmount();

        modal({ open: true, closable: false }, { default: () => 'Solo texto' });
        await flushPromises();
        await frame();
        expect(document.activeElement).toBe(dialogo());
    });
});

describe('uno sobre otro', () => {
    function anidados(): { a: Ref<boolean>; b: Ref<boolean>; montado: Ref<boolean> } {
        const a = ref(false);
        const b = ref(false);
        const montado = ref(true);
        crear(() => [
            h('button', { id: 'abre-a', onClick: () => (a.value = true) }),
            montado.value && h(KoreModal, { open: a.value, 'onUpdate:open': (v: boolean) => (a.value = v), title: 'A' }, () => [
                h('button', { id: 'abre-b', onClick: () => (b.value = true) }),
                h(KoreModal, { open: b.value, 'onUpdate:open': (v: boolean) => (b.value = v), title: 'B' }, () => h('input', { id: 'en-b' })),
            ]),
        ]);
        return { a, b, montado };
    }

    async function abrirLosDos() {
        const estado = anidados();
        for (const id of ['abre-a', 'abre-b']) {
            document.getElementById(id)!.focus();
            document.getElementById(id)!.click();
            await flushPromises();
            await frame();
        }
        return estado;
    }

    it('Escape cierra de arriba abajo y el foco vuelve en cadena', async () => {
        const { a, b } = await abrirLosDos();
        const [raizA, raizB] = [...document.querySelectorAll('[data-kore-layer="modal"]')];
        expect(document.activeElement!.id).toBe('en-b');
        expect(raizA!.hasAttribute('inert')).toBe(true);
        expect(raizB!.hasAttribute('inert')).toBe(false);

        // La tecla mantenida no se lleva los dos.
        escape();
        escape({ repeat: true });
        await flushPromises();
        expect([a.value, b.value]).toEqual([true, false]);
        expect(document.activeElement!.id).toBe('abre-b');
        expect(raizA!.hasAttribute('inert')).toBe(false);
        expect(isScrollLocked()).toBe(true);

        escape();
        await flushPromises();
        expect(a.value).toBe(false);
        expect(document.activeElement!.id).toBe('abre-a');
        expect(isScrollLocked()).toBe(false);
    });

    it('el clic fuera cierra solo el de arriba', async () => {
        const { a, b } = await abrirLosDos();
        pulsar(contenedor(visibles()[1]));
        await flushPromises();

        expect([a.value, b.value]).toEqual([true, false]);
    });

    it('cerrar los dos a la vez devuelve el foco al primer disparador', async () => {
        const { a, b } = await abrirLosDos();
        a.value = b.value = false;
        await flushPromises();

        expect(document.activeElement!.id).toBe('abre-a');
        expect(isScrollLocked()).toBe(false);
        expect(document.querySelectorAll('[inert]')).toHaveLength(0);
    });

    it('desmontar la página con los dos abiertos lo suelta todo', async () => {
        const { montado } = await abrirLosDos();
        montado.value = false;
        await flushPromises();

        expect(dialogos()).toHaveLength(0);
        expect(isScrollLocked()).toBe(false);
        expect(document.body.style.position).toBe('');
        expect(document.querySelectorAll('[inert]')).toHaveLength(0);
        expect(document.activeElement!.id).toBe('abre-a');
        const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        document.body.dispatchEvent(tab);
        expect(tab.defaultPrevented).toBe(false);
        expect(escape()).toBe(true);
    });

    it('uno conservado que se abre encima de otro más reciente queda delante', async () => {
        const conservado = modal({ open: true, destroyOnClose: false, title: 'Conservado' });
        await flushPromises();
        await conservado.setProps({ open: false });
        await flushPromises();
        modal({ open: true, title: 'Reciente' });
        await flushPromises();
        await conservado.setProps({ open: true });
        await flushPromises();

        expect(dialogos().map((d) => d.querySelector('h2')!.textContent)).toEqual(['Reciente', 'Conservado']);
        await conservado.setProps({ destroyOnClose: true, open: false });
        await flushPromises();
        expect(dialogos()).toHaveLength(1);
    });

    it('dentro de un KeepAlive, cambiar de página lo suelta y volver lo retoma', async () => {
        const dentro = ref(true);
        const Pagina = defineComponent({ render: () => h('div', h(KoreModal, { open: true })) });
        const Otra = defineComponent({ render: () => h('div') });
        crear(() => h(KeepAlive, () => h(dentro.value ? Pagina : Otra)));
        await flushPromises();
        expect(isScrollLocked()).toBe(true);
        dentro.value = false;
        await flushPromises();
        expect(isScrollLocked()).toBe(false);
        // Está en <body>: tiene que esconderse, sin perder lo escrito.
        const raiz = document.querySelector<HTMLElement>('[data-kore-layer="modal"]')!;
        expect(raiz.style.display).toBe('none');
        dentro.value = true;
        await flushPromises();
        expect(isScrollLocked()).toBe(true);
        expect(document.querySelector('[data-kore-layer="modal"]')).toBe(raiz);
        expect(raiz.style.display).toBe('');
    });

    it('guardado por un KeepAlive no se abre hasta volver', async () => {
        const dentro = ref(true);
        const abierto = ref(false);
        const Pagina = defineComponent({ render: () => h('div', h(KoreModal, { open: abierto.value })) });
        crear(() => h(KeepAlive, () => (dentro.value ? h(Pagina) : h('p'))));
        await flushPromises();
        dentro.value = false;
        await flushPromises();
        abierto.value = true;
        await flushPromises();
        expect(isScrollLocked()).toBe(false);
        expect(visibles()).toHaveLength(0);
        dentro.value = true;
        await flushPromises();
        expect(isScrollLocked()).toBe(true);
    });
});

describe('deslizar el bottom-sheet', () => {
    async function deslizar(hasta: number, fin = 'pointerup') {
        const wrapper = modal({ open: true, type: 'bottom-sheet' });
        await flushPromises();
        const asa = document.querySelector('[data-kore-swipe]')!;
        puntero(asa, 'pointerdown', 100);
        puntero(asa, 'pointermove', hasta);
        await nextTick();
        const durante = dialogo().style.translate;
        puntero(asa, fin, hasta);
        await flushPromises();
        return { wrapper, durante };
    }

    it('sigue al dedo y cierra pasado el umbral', async () => {
        const { wrapper, durante } = await deslizar(190);

        expect(durante).toBe('0px 90px');
        expect(wrapper.emitted('close')).toEqual([['swipe']]);
    });

    it('cerrado con el dedo puesto, se vuelve a abrir en su sitio', async () => {
        const wrapper = modal({ open: true, type: 'bottom-sheet', destroyOnClose: false });
        await flushPromises();
        const asa = document.querySelector('[data-kore-swipe]')!;
        puntero(asa, 'pointerdown', 100);
        puntero(asa, 'pointermove', 160);
        await wrapper.setProps({ open: false });
        await flushPromises();
        await wrapper.setProps({ open: true });
        await flushPromises();
        expect(dialogo().style.translate).toBeFalsy();
        puntero(asa, 'pointermove', 300);
        await nextTick();
        expect(dialogo().style.translate).toBeFalsy();
    });

    it('si no llega, si va hacia arriba o si el sistema lo interrumpe, vuelve', async () => {
        for (const [hasta, fin] of [[170, 'pointerup'], [20, 'pointerup'], [300, 'pointercancel']] as const) {
            const { wrapper } = await deslizar(hasta, fin);
            expect(wrapper.emitted('update:open')).toBeUndefined();
            expect(dialogo().style.translate).toBeFalsy();
            wrapper.unmount();
        }
    });

    it('los demás tipos no llevan asa', async () => {
        modal({ open: true });
        await flushPromises();
        expect(document.querySelector('[data-kore-swipe]')).toBeNull();
    });
});

describe('persistente', () => {
    it('desde fuera no se cierra y avisa; con el aspa sí', async () => {
        const wrapper = modal({ open: true, persistent: true });
        await flushPromises();
        const animate = (dialogo().animate = vi.fn());
        dialogo().style.setProperty('--kore-duration-base', '180ms');
        expect(escape()).toBe(false);
        pulsar(contenedor());
        await flushPromises();
        expect(wrapper.emitted('update:open')).toBeUndefined();
        expect(animate.mock.calls.map(([, o]) => o.duration)).toEqual([180, 180]);

        // Un minificador puede escribirlo en segundos, y sin movimiento es cero.
        dialogo().style.setProperty('--kore-duration-base', '.18s');
        escape();
        expect(animate.mock.calls[2]![1].duration).toBe(180);
        dialogo().style.setProperty('--kore-duration-base', '0ms');
        escape();
        expect(animate).toHaveBeenCalledTimes(3);

        dialogo().querySelector<HTMLElement>('[aria-label="Cerrar"]')!.click();
        await flushPromises();
        expect(wrapper.emitted('close')).toEqual([['button']]);
    });
});

describe('cargando', () => {
    it('tapa el contenido, lo anuncia y devuelve el foco a donde estaba', async () => {
        const wrapper = modal({ open: true });
        await flushPromises();
        const estado = () => dialogo().querySelector('[role="status"]')!.textContent;
        document.getElementById('guardar')!.focus();
        expect(estado()).toBe('');

        await wrapper.setProps({ loading: true });
        expect(dialogo().getAttribute('aria-busy')).toBe('true');
        expect(estado()).toBe('Cargando');
        expect(document.getElementById('guardar')!.closest('[inert]')).not.toBeNull();
        expect(document.activeElement).toBe(dialogo());

        await wrapper.setProps({ loading: false });
        await flushPromises();
        expect(dialogo().querySelector('[inert]')).toBeNull();
        expect(document.activeElement!.id).toBe('guardar');
    });

    it('si se abre cargando, el foco entra en el contenido al llegar', async () => {
        const wrapper = modal({ open: true, loading: true });
        await flushPromises();
        await frame();
        expect(document.activeElement).toBe(dialogo());
        await wrapper.setProps({ loading: false });
        await flushPromises();
        expect(document.activeElement!.id).toBe('campo');
    });
});

describe('a dónde va el foco', () => {
    it('initialFocus por selector o función', async () => {
        for (const initialFocus of ['#guardar', () => document.getElementById('guardar')]) {
            const wrapper = modal({ open: true, initialFocus });
            await flushPromises();
            await frame();
            expect(document.activeElement!.id).toBe('guardar');
            wrapper.unmount();
        }
    });

    it('returnFocus por selector o función, o a ninguna parte', async () => {
        document.body.innerHTML = '<button id="origen"></button><button id="otro"></button>';
        for (const [returnFocus, esperado] of [['#otro', 'otro'], [() => document.getElementById('otro'), 'otro'], ['#no-existe', 'origen'], [true, 'origen'], [false, 'campo']] as const) {
            document.getElementById('origen')!.focus();
            const wrapper = modal({ open: true, returnFocus, destroyOnClose: false });
            await flushPromises();
            await frame();
            await wrapper.setProps({ open: false });
            expect(document.activeElement!.id).toBe(esperado);
            wrapper.unmount();
        }
    });
});

describe('cajón por los cuatro lados', () => {
    it.each([
        ['top', 'items-start', '[--kore-slide-offset:-100%]'],
        ['bottom', 'items-end', '[--kore-slide-offset:100%]'],
    ])('%s', async (position, caja, desplaza) => {
        modal({ open: true, type: 'drawer', position });
        await flushPromises();

        expect(dialogo().parentElement!.classList.contains(caja)).toBe(true);
        expect(dialogo().className).toContain(`kore-slide-down ${desplaza}`);
        // A lo ancho, salvo que se pida otra cosa.
        expect(dialogo().classList.contains('max-w-full')).toBe(true);
    });
});

describe('puntos de parada', () => {
    // La pantalla de jsdom mide 768: los puntos quedan en 192, 384 y 691.
    const abrir = async (props = {}) => {
        const wrapper = modal({ open: true, type: 'bottom-sheet', snapPoints: [0.5, 0.25, 0.9], ...props });
        await flushPromises();
        return wrapper;
    };
    const asa = () => document.querySelector<HTMLElement>('[data-kore-swipe]')!;
    async function arrastrar(delta: number, fin = 'pointerup') {
        puntero(asa(), 'pointerdown', 400);
        puntero(asa(), 'pointermove', 400 + delta);
        await nextTick();
        const durante = dialogo().style.transform;
        puntero(asa(), fin, 400 + delta);
        await flushPromises();
        return durante;
    }
    const ultimo = (w: Montado) => w.emitted('update:snap')?.at(-1)?.[0];

    it('empieza en el más bajo y se para en el más cercano', async () => {
        const wrapper = await abrir();
        expect(dialogo().style.height).toBe('90dvh');

        expect(await arrastrar(-150)).toContain('- 150px');
        expect(ultimo(wrapper)).toBe(1);
        await arrastrar(-250);
        expect(ultimo(wrapper)).toBe(2);
        await arrastrar(10);
        expect(ultimo(wrapper)).toBe(2);
        await arrastrar(480);
        expect(ultimo(wrapper)).toBe(0);
        expect(wrapper.emitted('close')).toBeUndefined();
        await arrastrar(150);
        expect(wrapper.emitted('close')).toEqual([['swipe']]);
        // La próxima vez, desde el principio.
        expect(ultimo(wrapper)).toBe(0);
    });

    it('no sube más allá del más alto, y una interrupción no lo mueve', async () => {
        const wrapper = await abrir({ snap: 2 });
        const quieto = dialogo().style.transform;
        expect(await arrastrar(-300)).toBe(quieto);
        await arrastrar(400, 'pointercancel');
        expect(wrapper.emitted('update:snap')).toBeUndefined();
    });

    it('se maneja sin arrastrar: tocando el asa o con el teclado', async () => {
        const wrapper = await abrir();
        expect(asa().getAttribute('role')).toBe('slider');
        expect(asa().getAttribute('aria-label')).toBe('Altura del panel');
        const tecla = async (key: string) => {
            asa().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
            await nextTick();
            return Number(asa().getAttribute('aria-valuenow'));
        };
        expect([await tecla('ArrowUp'), await tecla('End'), await tecla('ArrowUp'), await tecla('ArrowDown'), await tecla('Home')]).toEqual([2, 3, 3, 2, 1]);
        await arrastrar(0);
        expect(ultimo(wrapper)).toBe(1);
    });

    it('sin puntos de parada el asa no es un control', async () => {
        await abrir({ snapPoints: undefined });
        expect(asa().hasAttribute('role')).toBe(false);
        expect(asa().hasAttribute('tabindex')).toBe(false);
    });
});

describe('con los avisos', () => {
    it('un toast se puede pulsar con el modal abierto y no lo cierra', async () => {
        const wrapper = modal({ open: true });
        await flushPromises();
        const { wrapper: avisos, kore } = montar(KoreToaster);
        montados.push(avisos);
        kore.toast.success('Guardado', { timeout: 0 });
        await new Promise((r) => setTimeout(r, 150));
        const region = document.querySelector('[data-kore-toaster]')!;
        const boton = region.querySelector<HTMLElement>('button')!;

        expect(region.closest('[inert]')).toBeNull();
        pulsar(boton);
        await flushPromises();
        expect(wrapper.emitted('update:open')).toBeUndefined();
        expect(isScrollLocked()).toBe(true);
    });
});

describe('SSR', () => {
    it('cerrado y abierto de inicio se hidratan sin diferencias', async () => {
        for (const open of [false, true]) {
            const { html, teleports } = await hidratar(KoreModal, { open, title: 'Editar' }, { default: () => 'Hola' });
            // Inertia no recoge los teleports: pintarlo en el servidor lo perdería.
            expect(html).not.toContain('Hola');
            expect(teleports).toEqual({});
        }
    });
});
