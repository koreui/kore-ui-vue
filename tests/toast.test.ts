import { flushPromises } from '@vue/test-utils';
import { defineComponent, h, isReactive, nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createKoreUi, KoreToaster, useToast, type KoreOptions } from '../src';
import { hidratar, montar } from './helpers';

let desmontar: (() => void) | undefined;

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
    desmontar?.();
    desmontar = undefined;
    vi.useRealTimers();
    document.body.innerHTML = '';
    document.documentElement.removeAttribute('data-kore-motion');
});

/** Deja pasar el tiempo y que Vue pinte. */
async function pasar(ms = 0) {
    await nextTick();
    await vi.advanceTimersByTimeAsync(ms);
    await nextTick();
}

async function toaster(kore?: KoreOptions) {
    const montado = montar(KoreToaster, { kore });
    desmontar = () => montado.wrapper.unmount();
    await pasar(100);
    return { ...montado, toast: montado.kore.toast };
}

const toasts = () => [...document.querySelectorAll<HTMLElement>('.kore-toast')];
const titulos = () => toasts().map((t) => t.querySelector('[data-toast-title]')!.textContent);
const primero = () => toasts()[0]!;
const boton = (texto: string) => [...primero().querySelectorAll('button')].find((b) => b.textContent === texto)!;
const evento = (el: Element, tipo: string, init: object = {}) =>
    el.dispatchEvent(Object.assign(new Event(tipo, { bubbles: true }), init));
/** El foco es de verdad: el toast comprueba dónde está, no solo el evento. */
function apuntar(tipo: string): void {
    const cerrar = primero().querySelector<HTMLElement>('[data-toast-close]')!;
    if (tipo === 'focus') cerrar.focus();
    else if (tipo === 'blur') cerrar.blur();
    else evento(primero(), tipo);
}
const region = (rol: 'status' | 'alert') => document.querySelector(`[data-kore-toaster] [role="${rol}"]`)!;

describe('store', () => {
    it('cada tipo tiene su duración', async () => {
        const { toast } = await toaster({ toast: { maxVisible: 10 } });
        toast.success('s');
        toast.info('i');
        toast.warning('w');
        toast.error('e');
        toast.question('q');
        toast.loading('l');

        await pasar(5300);
        expect(titulos()).toEqual(['w', 'e', 'q', 'l']);
        await pasar(3000);
        expect(titulos()).toEqual(['e', 'q', 'l']);
    });

    it('timeout propio, y 0 lo deja fijo sin barra', async () => {
        const { toast } = await toaster();
        toast.success('corto', { timeout: 1 });
        toast.success('fijo', { timeout: 0 });
        await pasar(1300);

        expect(titulos()).toEqual(['fijo']);
        expect(primero().querySelector('.kore-toast-progress')).toBeNull();
    });

    it('show acepta una cadena', async () => {
        const { toast } = await toaster();
        toast.show('Hola');
        await pasar();
        expect(titulos()).toEqual(['Hola']);
    });

    it('agrupa los idénticos, reinicia su tiempo y respeta la descripción', async () => {
        const { toast } = await toaster();
        const a = toast.success('¡Listo!', { description: 'Guardado' });
        await pasar(4000);
        expect(toast.success('¡Listo!', { description: 'Guardado' })).toBe(a);
        toast.success('¡Listo!', { description: 'Borrado' });
        await pasar(4000);

        expect(titulos()).toEqual(['¡Listo!', '¡Listo!']);
        expect(primero().textContent).toContain('(2)');
    });

    it('no agrupa con acciones, con group: false ni con uno que se cierra', async () => {
        const { toast } = await toaster();
        const accion = { label: 'Deshacer', onClick() {} };
        toast.info('a', { action: accion });
        toast.info('a', { action: accion });
        toast.info('b', { group: false });
        toast.info('b', { group: false });
        const c = toast.info('c');
        toast.dismiss(c);
        expect(toast.info('c')).not.toBe(c);
    });

    it('sole quita los demás', async () => {
        const { toast } = await toaster();
        toast.info('a');
        toast.info('b', { sole: true });
        await pasar();
        expect(titulos()).toEqual(['b']);
    });

    it('dismiss avisa con onClose una vez y quita tras la salida', async () => {
        const { toast } = await toaster();
        const onClose = vi.fn();
        const id = toast.success('a', { onClose });
        await pasar(20);
        toast.dismiss(id);
        toast.dismiss(id);
        await pasar(299);
        expect(primero().classList).toContain('opacity-0');
        await pasar(1);
        expect(toasts()).toHaveLength(0);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('sin movimiento se quita al momento', async () => {
        const { toast } = await toaster({ motion: false });
        toast.dismiss(toast.info('a'));
        await pasar(0);
        expect(toasts()).toHaveLength(0);
    });

    it('clear vacía todo', async () => {
        const { toast } = await toaster();
        toast.info('a');
        toast.error('b');
        await pasar();
        toast.clear();
        await pasar();
        expect(toasts()).toHaveLength(0);
    });

    it('loading no se cierra a mano y update lo resuelve con los valores del tipo', async () => {
        const { toast } = await toaster();
        const id = toast.loading('Importando');
        await pasar(60_000);
        expect(primero().querySelector('[data-toast-close]')).toBeNull();
        expect(primero().querySelector('svg.animate-spin')).not.toBeNull();

        toast.update(id, { type: 'success', title: 'Importado', description: '40 filas' });
        await pasar();
        expect(primero().dataset.resolving).toBe('true');
        await pasar(200);
        expect(primero().dataset.resolving).toBe('false');
        expect(primero().querySelector('svg.animate-spin')).toBeNull();
        expect(primero().textContent).toContain('40 filas');
        expect(primero().querySelector('[data-toast-close]')).not.toBeNull();
        await pasar(5100);
        expect(toasts()).toHaveLength(0);
    });

    it('promise: resuelve con el valor y devuelve la misma promesa', async () => {
        const { toast } = await toaster();
        let resolver!: (v: number) => void;
        const promesa = new Promise<number>((r) => (resolver = r));
        const devuelta = toast.promise(promesa, {
            loading: { title: 'Guardando', description: 'Un momento' },
            success: (n) => `Guardados ${n}`,
            error: 'Mal',
        });
        await pasar();
        expect(devuelta).toBe(promesa);
        expect(titulos()).toEqual(['Guardando']);

        resolver(3);
        await flushPromises();
        await pasar();
        expect(titulos()).toEqual(['Guardados 3']);
        expect(primero().textContent).not.toContain('Un momento');
    });

    it('promise: el fallo queda fijo como error y quien espera lo recibe', async () => {
        const { toast } = await toaster();
        const devuelta = toast.promise(Promise.reject(new Error('sin red')), {
            loading: 'Guardando',
            success: 'Bien',
            error: (e) => ({ title: 'No se guardó', description: (e as Error).message }),
        });

        await expect(devuelta).rejects.toThrow('sin red');
        await pasar(60_000);
        expect(primero().dataset.type).toBe('error');
        expect(primero().textContent).toContain('sin red');
    });

    it('cada aplicación tiene sus toasts', () => {
        const a = createKoreUi().toast as unknown as { items: unknown[]; info(t: string): number };
        const b = createKoreUi().toast as unknown as { items: unknown[] };
        a.info('solo en a');
        expect(a.items).toHaveLength(1);
        expect(b.items).toHaveLength(0);
    });

    it('sin toaster montado no arranca temporizadores', () => {
        createKoreUi().toast.success('a');
        expect(vi.getTimerCount()).toBe(0);
    });
});

describe('useToast', () => {
    const Sonda = defineComponent(() => {
        useToast();
        return () => null;
    });

    it('sin plugin da un error claro', async () => {
        const { mount } = await import('@vue/test-utils');
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(() => mount(Sonda)).toThrow('createKoreUi()');
        expect(() => useToast()).toThrow('createKoreUi()');
    });
});

describe('KoreToaster', () => {
    it('las regiones vivas están antes del primer toast', async () => {
        const kore = createKoreUi();
        kore.toast.success('Antes de montar');
        const { mount } = await import('@vue/test-utils');
        const wrapper = mount(KoreToaster, { global: { plugins: [kore] } });
        desmontar = () => wrapper.unmount();
        await nextTick();

        expect(region('status').getAttribute('aria-live')).toBe('polite');
        expect(region('alert').getAttribute('aria-live')).toBe('assertive');
        expect(region('status').textContent).toBe('');
        expect(toasts()).toHaveLength(0);

        await pasar(100);
        expect(region('status').textContent).toBe('Antes de montar');
        expect(document.querySelector('[role="region"]')!.getAttribute('aria-label')).toBe('Notificaciones');
    });

    it('anuncia los errores como urgentes, el resto educadamente, y las repeticiones', async () => {
        const { toast } = await toaster();
        toast.success('Guardado', { description: 'Todo bien' });
        toast.error('Falló');
        await pasar();
        expect(region('status').textContent).toBe('Guardado. Todo bien');
        expect(region('alert').textContent).toBe('Falló');
        expect(toasts().some((t) => t.hasAttribute('role'))).toBe(false);

        toast.error('Falló');
        await pasar();
        expect(region('alert').children).toHaveLength(2);
        await pasar(7000);
        expect(region('alert').children).toHaveLength(0);
    });

    it('no roba el foco, el botón de cerrar tiene nombre y cierra', async () => {
        const { toast } = await toaster();
        const input = document.body.appendChild(document.createElement('input'));
        input.focus();
        toast.error('e');
        await pasar(20);
        expect(document.activeElement).toBe(input);

        const cerrar = primero().querySelector<HTMLButtonElement>('[data-toast-close]')!;
        expect(cerrar.getAttribute('aria-label')).toBe('Cerrar notificación');
        cerrar.click();
        await pasar(300);
        expect(toasts()).toHaveLength(0);
    });

    it('va teleportado al body, por encima y marcado como capa', async () => {
        const { toast, wrapper } = await toaster();
        toast.info('a');
        await pasar();
        const raiz = document.querySelector('[data-kore-toaster]')!;
        expect(raiz.parentElement).toBe(document.body);
        expect(wrapper.element.contains?.(raiz) ?? false).toBe(false);
        expect(raiz.hasAttribute('data-kore-layer')).toBe(true);
        expect(document.querySelector<HTMLElement>('[data-position]')!.style.zIndex).toBe('60');
        expect(primero().classList).toContain('pointer-events-auto');
    });

    it('una pila por posición', async () => {
        const { toast } = await toaster({ toast: { position: 'bottom-left' } });
        toast.info('a');
        toast.info('b', { position: 'top-center' });
        await pasar();
        const pilas = [...document.querySelectorAll<HTMLElement>('[data-position]')];
        expect(pilas.map((p) => p.dataset.position)).toEqual(['bottom-left', 'top-center']);
        expect(pilas[0]!.classList).toContain('flex-col-reverse');
        expect(pilas[1]!.classList).toContain('items-center');
    });

    it('máximo visible: los que esperan no gastan tiempo', async () => {
        const { toast } = await toaster({ toast: { maxVisible: 2 } });
        ['a', 'b', 'c'].forEach((t) => toast.success(t));
        await pasar();
        expect(titulos()).toEqual(['a', 'b']);
        expect(document.querySelector('[data-toast-hidden]')!.textContent!.trim()).toBe('1 más');

        await pasar(5300);
        expect(titulos()).toEqual(['c']);
        await pasar(4000);
        expect(titulos()).toEqual(['c']);
    });

    it.each([
        ['el ratón encima', 'mouseenter', 'mouseleave'],
        ['el foco dentro', 'focus', 'blur'],
    ])('pausa con %s y sigue con lo que quedaba', async (_, entrar, salir) => {
        const { toast } = await toaster();
        toast.success('a');
        await pasar(3000);
        apuntar(entrar);
        await pasar(20_000);
        expect(primero().querySelector<HTMLElement>('.kore-toast-progress')!.style.animationPlayState).toBe('paused');

        apuntar(salir);
        await pasar(1900);
        expect(toasts()).toHaveLength(1);
        await pasar(500);
        expect(toasts()).toHaveLength(0);
    });

    it('pausa con la pestaña oculta', async () => {
        const estado = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
        const { toast } = await toaster();
        toast.success('a');
        await pasar(1000);
        estado.mockReturnValue('hidden');
        document.dispatchEvent(new Event('visibilitychange'));
        await pasar(60_000);
        expect(toasts()).toHaveLength(1);

        estado.mockReturnValue('visible');
        document.dispatchEvent(new Event('visibilitychange'));
        await pasar(4500);
        expect(toasts()).toHaveLength(0);
    });

    it.each(['mouseenter', 'focus'])('plegado: se despliega y se pliega con retardo (%s)', async (entrar) => {
        const { toast } = await toaster();
        toast.success('a', { description: 'd', expanded: false, timeout: 0 });
        await pasar();
        const cuerpo = () => primero().querySelector('[data-toast-body]')!;
        const salir = entrar === 'mouseenter' ? 'mouseleave' : 'blur';

        expect(cuerpo().classList).toContain('grid-rows-[0fr]');
        apuntar(entrar);
        await pasar(149);
        expect(cuerpo().classList).toContain('grid-rows-[0fr]');
        await pasar(1);
        expect(cuerpo().classList).toContain('grid-rows-[1fr]');
        apuntar(salir);
        await pasar(299);
        expect(cuerpo().classList).toContain('grid-rows-[1fr]');
        await pasar(1);
        expect(cuerpo().classList).toContain('grid-rows-[0fr]');
    });

    it('con descripción nace desplegado y no se pliega al salir', async () => {
        const { toast } = await toaster();
        toast.success('a', { description: 'd' });
        await pasar();
        evento(primero(), 'mouseenter');
        await pasar(200);
        evento(primero(), 'mouseleave');
        await pasar(400);
        expect(primero().querySelector('[data-toast-body]')!.classList).toContain('grid-rows-[1fr]');
    });

    it('las acciones y la confirmación ejecutan su función y cierran', async () => {
        const { toast } = await toaster();
        const onClick = vi.fn();
        toast.success('Borrado', { action: { label: 'Deshacer', onClick } });
        await pasar();
        boton('Deshacer').click();
        await pasar(300);
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(toasts()).toHaveLength(0);

        const si = vi.fn();
        const no = vi.fn();
        toast.question('¿Descartar?', { confirm: { label: 'Sí', onClick: si }, cancel: { label: 'No', onClick: no } });
        await pasar();
        boton('No').click();
        await pasar(300);
        expect([si.mock.calls.length, no.mock.calls.length]).toEqual([0, 1]);
        expect(toasts()).toHaveLength(0);
    });

    async function deslizar(dx: number) {
        const el = primero().querySelector('[data-toast-title]')!;
        evento(el, 'pointerdown', { clientX: 100, pointerId: 1 });
        evento(el, 'pointermove', { clientX: 100 + dx, pointerId: 1 });
        await nextTick();
        const estilo = primero().style.transform;
        evento(el, 'pointerup', { clientX: 100 + dx, pointerId: 1 });
        await pasar(300);
        return estilo;
    }

    it('deslizar hacia el borde cierra; poco o hacia dentro, no', async () => {
        const { toast } = await toaster();
        toast.error('a');
        await pasar();
        await deslizar(-80);
        await deslizar(25);
        expect(toasts()).toHaveLength(1);
        expect(await deslizar(80)).toBe('translateX(20px)');
        expect(toasts()).toHaveLength(0);
    });

    it('no se desliza si no es cerrable o está apagado', async () => {
        const { toast } = await toaster();
        toast.error('a', { dismissible: false });
        await pasar();
        await deslizar(80);
        expect(toasts()).toHaveLength(1);
        desmontar!();

        const otro = await toaster({ toast: { swipeToDismiss: false } });
        otro.toast.error('b');
        await pasar();
        await deslizar(80);
        expect(titulos()).toEqual(['b']);
    });

    it('al desmontar no deja temporizadores que cierren nada', async () => {
        const { toast, wrapper } = await toaster();
        toast.success('a');
        await pasar();
        wrapper.unmount();
        desmontar = undefined;
        expect(vi.getTimerCount()).toBe(0);
    });

    it('se hidrata sin avisos y el servidor no pinta toasts', async () => {
        vi.useRealTimers();
        const Pagina = defineComponent(() => {
            useToast().success('En el servidor');
            return () => h(KoreToaster);
        });
        const { html } = await hidratar(Pagina);
        expect(html).not.toContain('En el servidor');
    });
});

function diferida() {
    let resolve!: () => void;
    let reject!: (e: unknown) => void;
    const promise = new Promise<void>((a, b) => ((resolve = a), (reject = b)));
    return { promise, resolve, reject };
}

async function toasterCon(opciones: { props?: Record<string, unknown>; slots?: Record<string, unknown>; kore?: KoreOptions }) {
    const montado = montar(KoreToaster, opciones as never);
    desmontar = () => montado.wrapper.unmount();
    await pasar(100);
    return { ...montado, toast: montado.kore.toast };
}

describe('pila plegada', () => {
    const pila = () => document.querySelector<HTMLElement>('[data-stack]')!;
    const huecos = () => [...document.querySelectorAll<HTMLElement>('[data-toast-slot]')];

    async function apilar(kore?: KoreOptions) {
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(60);
        const montado = await toasterCon({ props: { stacked: true }, kore });
        ['a', 'b', 'c'].forEach((t) => montado.toast.success(t));
        await pasar(20);
        return montado;
    }

    it('de fábrica no hay pila', async () => {
        const { toast } = await toaster();
        toast.info('a');
        await pasar();
        expect(pila()).toBeNull();
        expect(huecos()[0]!.className).toBe('contents');
        expect(huecos()[0]!.hasAttribute('inert')).toBe(false);
    });

    it('el más nuevo delante; los de detrás asoman escalados e inertes', async () => {
        await apilar();
        expect(titulos()).toEqual(['c', 'b', 'a']);
        expect(pila().dataset.stack).toBe('collapsed');
        expect(pila().style.height).toBe('88px');
        expect(huecos().map((h) => h.style.transform)).toEqual([
            'translateY(0px) scale(1)',
            'translateY(14px) scale(0.95)',
            'translateY(28px) scale(0.9)',
        ]);
        expect(huecos().map((h) => h.hasAttribute('inert'))).toEqual([false, true, true]);
        expect(huecos()[0]!.className).toContain('transition-[transform,height,opacity]');
    });

    it.each([
        ['el ratón', 'mouseenter', 'mouseleave'],
        ['el foco', 'focusin', 'focusout'],
    ])('se despliega y pliega con retardo con %s, y el tiempo se para', async (_, entrar, salir) => {
        await apilar();
        evento(pila(), entrar);
        await pasar(149);
        expect(pila().dataset.stack).toBe('collapsed');
        await pasar(1);
        expect(pila().dataset.stack).toBe('expanded');
        expect(huecos()[2]!.style.transform).toBe('translateY(144px) scale(1)');
        expect(pila().style.height).toBe('204px');
        await pasar(20_000);
        expect(toasts()).toHaveLength(3);

        evento(pila(), salir);
        await pasar(299);
        expect(pila().dataset.stack).toBe('expanded');
        await pasar(1);
        expect(pila().dataset.stack).toBe('collapsed');
    });

    it('al tocar se despliega y al tocar fuera se pliega', async () => {
        await apilar();
        pila().click();
        await pasar(150);
        expect(pila().dataset.stack).toBe('expanded');
        evento(document.body, 'pointerdown');
        await pasar(300);
        expect(pila().dataset.stack).toBe('collapsed');
    });

    it('sin movimiento no hay transición', async () => {
        await apilar({ motion: false });
        expect(huecos()[0]!.className).not.toContain('transition');
    });
});

describe('deshacer', () => {
    async function preparar() {
        const { toast } = await toaster();
        const onUndo = vi.fn();
        const onCommit = vi.fn();
        const id = toast.undo('Borrado', { onUndo, onCommit, timeout: 2 });
        await pasar(20);
        return { toast, id, onUndo, onCommit };
    }

    it('al caducar confirma una sola vez', async () => {
        const { toast, id, onUndo, onCommit } = await preparar();
        await pasar(2400);
        toast.dismiss(id);
        toast.clear();
        expect([onCommit.mock.calls.length, onUndo.mock.calls.length]).toEqual([1, 0]);
    });

    it('deshacer nunca confirma', async () => {
        const { onUndo, onCommit } = await preparar();
        boton('Deshacer').click();
        await pasar(5000);
        expect([onCommit.mock.calls.length, onUndo.mock.calls.length]).toEqual([0, 1]);
        expect(toasts()).toHaveLength(0);
    });

    it.each(['cerrar', 'clear', 'sole', 'key'])('irse sin deshacer (%s) confirma', async (como) => {
        const { toast } = await toaster();
        const onCommit = vi.fn();
        toast.undo('Borrado', { onUndo() {}, onCommit, key: 'k' });
        await pasar(20);
        if (como === 'cerrar') primero().querySelector<HTMLElement>('[data-toast-close]')!.click();
        if (como === 'clear') toast.clear();
        if (como === 'sole') toast.info('otro', { sole: true });
        if (como === 'key') toast.info('otro', { key: 'k' });
        await pasar(6000);
        expect(onCommit).toHaveBeenCalledTimes(1);
    });

    it('un deshacer asíncrono que falla no confirma al cerrar', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const { toast } = await toaster();
        const onCommit = vi.fn();
        const espera = diferida();
        const id = toast.undo('Borrado', { onUndo: () => espera.promise, onCommit, timeout: 2 });
        await pasar(20);
        boton('Deshacer').click();
        await pasar(10_000);
        expect(toasts()).toHaveLength(1);
        espera.reject(new Error('no'));
        await pasar();
        toast.dismiss(id);
        expect(onCommit).not.toHaveBeenCalled();
    });
});

describe('acciones asíncronas', () => {
    const botones = () => [...primero().querySelectorAll<HTMLButtonElement>('[data-toast-body] button')];

    it('muestra carga, ignora el doble clic y cierra al resolver', async () => {
        const { toast } = await toaster();
        const espera = diferida();
        const onClick = vi.fn(() => espera.promise);
        const otra = vi.fn();
        toast.success('a', { actions: [{ label: 'Enviar', onClick }, { label: 'Ver', onClick: otra }] });
        await pasar(20);

        botones()[0]!.click();
        botones()[0]!.click();
        await pasar(20_000);
        botones()[1]!.click();
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(otra).not.toHaveBeenCalled();
        expect(botones()[0]!.getAttribute('aria-busy')).toBe('true');
        expect(botones()[1]!.getAttribute('aria-disabled')).toBe('true');
        expect(botones()[0]!.querySelector('svg')).not.toBeNull();

        espera.resolve();
        await pasar(300);
        expect(toasts()).toHaveLength(0);
    });

    it('si falla sigue abierto, lo dice y deja reintentar', async () => {
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { toast } = await toaster();
        const onClick = vi.fn().mockRejectedValueOnce(new Error('no')).mockResolvedValue(undefined);
        toast.success('a', { expanded: false, action: { label: 'Enviar', onClick } });
        await pasar(20);

        botones()[0]!.click();
        await pasar(60_000);
        expect(primero().querySelector('[data-toast-error]')!.textContent).toBe('No se pudo completar la acción');
        expect(primero().querySelector('[data-toast-body]')!.classList).toContain('grid-rows-[1fr]');
        expect(botones()[0]!.getAttribute('aria-disabled')).toBeNull();
        expect(consola).toHaveBeenCalled();

        botones()[0]!.click();
        await pasar(300);
        expect(toasts()).toHaveLength(0);
    });

    it('el fallo se anuncia como urgente', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const { toast } = await toaster();
        toast.success('a', { action: { label: 'x', onClick: () => Promise.reject(new Error('no')) } });
        await pasar(20);
        botones()[0]!.click();
        await pasar();
        expect(region('alert').textContent).toBe('No se pudo completar la acción');
    });
});

describe('contenido propio', () => {
    const Archivo = defineComponent({
        props: { nombre: String, datos: Object },
        emits: ['dismiss'],
        setup(props, { emit }) {
            return () => h('button', { class: 'mio', onClick: () => emit('dismiss') }, props.nombre);
        },
    });

    it('pinta el componente con sus props sin volverlas reactivas, y puede cerrarse', async () => {
        const { toast } = await toaster();
        const datos = { a: { b: 1 } };
        toast.show({ title: 'Archivo subido', component: Archivo, props: { nombre: 'foto.png', datos } });
        await pasar(20);

        const item = (toast as unknown as { items: { props: Record<string, unknown> }[] }).items[0]!;
        expect(isReactive(item.props.datos)).toBe(false);
        expect(primero().querySelector('.mio')!.textContent).toBe('foto.png');
        expect(primero().querySelector('[data-toast-title]')).toBeNull();
        expect(region('status').textContent).toBe('Archivo subido');

        primero().querySelector<HTMLElement>('.mio')!.click();
        await pasar(300);
        expect(toasts()).toHaveLength(0);
    });

    it('el slot toast sustituye el contenido de todos y recibe dismiss', async () => {
        const { toast } = await toasterCon({
            slots: {
                toast: ({ toast: t, dismiss }: { toast: { title: string }; dismiss: () => void }) =>
                    h('button', { class: 'slot', onClick: dismiss }, t.title.toUpperCase()),
            },
        });
        toast.success('hola');
        await pasar(20);
        expect(primero().querySelector('.slot')!.textContent).toBe('HOLA');
        primero().querySelector<HTMLElement>('.slot')!.click();
        await pasar(300);
        expect(toasts()).toHaveLength(0);
    });

    it('el slot icon sustituye el icono, también en pila', async () => {
        const { toast } = await toasterCon({
            props: { stacked: true },
            slots: { icon: ({ toast: t }: { toast: { type: string } }) => h('i', { class: 'icono' }, t.type) },
        });
        toast.success('hola');
        await pasar(20);
        expect(primero().querySelector('.icono')!.textContent).toBe('success');
    });
});

describe('key', () => {
    it('actualiza el que ya está, reinicia su tiempo y lo vuelve a anunciar', async () => {
        const { toast } = await toaster();
        const id = toast.loading('Subiendo 1 de 2', { key: 'subida' });
        await pasar(20);
        expect(toast.success('Subido', { key: 'subida', timeout: 2 })).toBe(id);
        await pasar(200);
        expect(titulos()).toEqual(['Subido']);
        expect(region('status').textContent).toContain('Subido');
        await pasar(1500);
        toast.success('Subido otra vez', { key: 'subida', timeout: 2 });
        await pasar(1500);
        expect(titulos()).toEqual(['Subido otra vez']);
        await pasar(1000);
        expect(toasts()).toHaveLength(0);
    });

    it('una promesa antigua no pisa al que reutilizó su clave', async () => {
        const { toast } = await toaster();
        const vieja = diferida();
        void toast.promise(vieja.promise, { loading: { title: 'vieja', key: 'k' }, success: 'vieja lista', error: 'x' });
        toast.info('nueva', { key: 'k' });
        vieja.resolve();
        await pasar(20);
        expect(titulos()).toEqual(['nueva']);
    });
});

describe('ocultos', () => {
    it('«N más» los despliega', async () => {
        const { toast } = await toaster({ toast: { maxVisible: 1 } });
        ['a', 'b', 'c'].forEach((t) => toast.info(t, { timeout: 0 }));
        await pasar();
        const mas = document.querySelector<HTMLButtonElement>('[data-toast-hidden]')!;
        expect(mas.textContent!.trim()).toBe('2 más');
        mas.click();
        await pasar();
        expect(titulos()).toEqual(['a', 'b', 'c']);
        expect(document.querySelector('[data-toast-hidden]')).toBeNull();
    });
});

describe('un aviso que cambia bajo el puntero', () => {
    const conAccion = async (onClick: () => unknown) => {
        const { toast } = await toaster();
        toast.error('Falló', { key: 's', action: { label: 'Reintentar', onClick } });
        await pasar();
        return toast;
    };

    it('caduca aunque desaparezca el botón que tenía el foco o el ratón', async () => {
        const toast = await conAccion(() => toast.success('Subido', { key: 's', timeout: 1 }));
        evento(primero(), 'mouseenter');
        boton('Reintentar').focus();
        boton('Reintentar').click();
        await pasar();
        expect(titulos()).toEqual(['Subido']);
        await pasar(3000);
        // El ratón sigue encima.
        expect(titulos()).toEqual(['Subido']);
        evento(document.body, 'mouseover');
        await pasar(1400);
        expect(toasts()).toHaveLength(0);
    });

    it('una acción asíncrona que lo sustituye no deja bloqueado al nuevo', async () => {
        const ver = vi.fn();
        const toast = await conAccion(async () => {
            toast.success('Subido', { key: 's', timeout: 0, action: { label: 'Ver', onClick: ver } });
            await Promise.resolve();
        });
        boton('Reintentar').click();
        await pasar();
        expect(boton('Ver').getAttribute('aria-disabled')).toBeNull();
        boton('Ver').click();
        expect(ver).toHaveBeenCalledOnce();
    });
});

describe('volver a montar el toaster', () => {
    it('no reinicia el tiempo ni repite el anuncio', async () => {
        const { toast, wrapper, kore } = await toaster();
        toast.success('a');
        await pasar(3000);
        wrapper.unmount();
        await pasar(60_000);

        const { mount } = await import('@vue/test-utils');
        const otro = mount(KoreToaster, { attachTo: document.body, global: { plugins: [kore] } });
        desmontar = () => otro.unmount();
        await pasar(100);
        expect(region('status').textContent).toBe('');
        expect(primero().querySelector<HTMLElement>('.kore-toast-progress')!.style.animationDelay).toMatch(/^-(2|3)\d{3}ms$/);
        await pasar(1700);
        expect(toasts()).toHaveLength(1);
        await pasar(600);
        expect(toasts()).toHaveLength(0);
    });
});
