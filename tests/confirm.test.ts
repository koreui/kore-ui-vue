import { flushPromises, mount } from '@vue/test-utils';
import { Trash } from '@lucide/vue';
import { defineComponent, h, onMounted, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KoreConfirm, useConfirm, type KoreConfirmOptions, type KoreOptions } from '../src';
import { isScrollLocked, releaseScrollLock } from '../src/utils/scroll-lock';
import { hidratar, montar } from './helpers';

const montados: { unmount(): void }[] = [];

function anfitrion(kore?: KoreOptions) {
    const montado = montar(KoreConfirm, { kore });
    montados.push(montado.wrapper);
    return montado;
}

const dialogo = () => document.querySelector<HTMLElement>('[role="alertdialog"]');
const titulo = () => dialogo()?.querySelector('h2')?.textContent;
const boton = (texto: string) => [...dialogo()!.querySelectorAll('button')].find((b) => b.textContent!.trim() === texto)!;
const escape = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
const frame = () => new Promise((r) => requestAnimationFrame(r));

function clicFuera(): void {
    const contenedor = dialogo()!.parentElement!.parentElement!;
    for (const tipo of ['pointerdown', 'click']) contenedor.dispatchEvent(new MouseEvent(tipo, { bubbles: true }));
}

/** Pregunta y anota la respuesta cuando llega. */
function preguntar(ask: (o: KoreConfirmOptions | string) => Promise<boolean>, opciones: KoreConfirmOptions | string) {
    const r: { valor?: boolean } = {};
    void ask(opciones).then((v) => (r.valor = v));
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

describe('respuesta', () => {
    it('confirmar da true, y cancelar o Escape, false', async () => {
        const { kore } = anfitrion();
        for (const [accion, esperado] of [
            [() => boton('Confirmar').click(), true],
            [() => boton('Cancelar').click(), false],
            [escape, false],
        ] as const) {
            const r = preguntar(kore.confirm.ask, '¿Seguir?');
            await flushPromises();
            expect(titulo()).toBe('¿Seguir?');
            accion();
            await flushPromises();
            expect(r.valor).toBe(esperado);
            expect(dialogo()).toBeNull();
        }
        expect(isScrollLocked()).toBe(false);
    });

    it('el clic fuera no cierra de fábrica; si se activa, da false', async () => {
        const uno = anfitrion();
        const r = preguntar(uno.kore.confirm.ask, 'x');
        await flushPromises();
        clicFuera();
        await flushPromises();
        expect(r).toEqual({});
        uno.wrapper.unmount();
        await flushPromises();
        // Desmontar el anfitrión también responde.
        expect(r.valor).toBe(false);

        const { kore } = anfitrion({ confirm: { closeOnClickAway: true } });
        const s = preguntar(kore.confirm.ask, 'x');
        await flushPromises();
        clicFuera();
        await flushPromises();
        expect(s.valor).toBe(false);
    });

    it('persistent solo admite los botones', async () => {
        const { kore } = anfitrion({ confirm: { closeOnClickAway: true } });
        const r = preguntar(kore.confirm.ask, { title: 'x', persistent: true });
        await flushPromises();
        escape();
        clicFuera();
        await flushPromises();
        expect(r).toEqual({});
        boton('Confirmar').click();
        await flushPromises();
        expect(r.valor).toBe(true);
    });

    it('dos preguntas seguidas se encolan', async () => {
        const { kore } = anfitrion();
        const a = preguntar(kore.confirm.ask, 'A');
        const b = preguntar(kore.confirm.ask, 'B');
        await flushPromises();
        expect(titulo()).toBe('A');

        // Doble clic: la segunda pulsación no responde a la siguiente pregunta.
        const confirmar = boton('Confirmar');
        confirmar.click();
        confirmar.click();
        await flushPromises();
        expect(a.valor).toBe(true);
        expect(b).toEqual({});
        expect(titulo()).toBe('B');
        boton('Cancelar').click();
        await flushPromises();
        expect(b.valor).toBe(false);
    });

    it('desmontar el anfitrión responde false también a las que esperaban', async () => {
        const { wrapper, kore } = anfitrion();
        const a = preguntar(kore.confirm.ask, 'A');
        const b = preguntar(kore.confirm.ask, 'B');
        await flushPromises();
        wrapper.unmount();
        await flushPromises();

        expect([a.valor, b.valor]).toEqual([false, false]);
        expect(isScrollLocked()).toBe(false);
    });
});

describe('onConfirm', () => {
    function diferida() {
        let resolve!: () => void;
        let reject!: (e: unknown) => void;
        const promesa = new Promise<void>((a, b) => { resolve = a; reject = b; });
        return { promesa, resolve, reject };
    }

    it('mientras trabaja, carga y no se puede cerrar; al terminar da true', async () => {
        const { kore } = anfitrion({ confirm: { closeOnClickAway: true } });
        const tarea = diferida();
        const onConfirm = vi.fn(() => tarea.promesa);
        const r = preguntar(kore.confirm.ask, { title: 'x', onConfirm });
        await flushPromises();
        boton('Confirmar').click();
        boton('Confirmar').click();
        await flushPromises();
        expect(boton('Confirmar').getAttribute('aria-busy')).toBe('true');
        expect(dialogo()!.getAttribute('aria-busy')).toBe('true');
        expect(document.activeElement).toBe(dialogo());

        escape();
        clicFuera();
        boton('Cancelar').click();
        await flushPromises();
        expect(r).toEqual({});
        tarea.resolve();
        await flushPromises();
        expect(r.valor).toBe(true);
        expect(dialogo()).toBeNull();
        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it('si falla sigue abierto con el error, y se puede reintentar o cancelar', async () => {
        const { kore } = anfitrion();
        const onConfirm = vi.fn<() => Promise<void>>().mockRejectedValueOnce(new Error('Tiene facturas')).mockRejectedValueOnce({ status: 500 }).mockResolvedValueOnce();
        const r = preguntar(kore.confirm.ask, { title: 'x', onConfirm });
        await flushPromises();
        const error = () => dialogo()!.querySelector('[role="alert"]')?.textContent;

        boton('Confirmar').click();
        await flushPromises();
        expect(error()).toBe('Tiene facturas');
        expect(document.activeElement).toBe(boton('Confirmar'));
        boton('Confirmar').click();
        await flushPromises();
        expect(error()).toBe('No se pudo completar la acción');
        expect(r).toEqual({});
        boton('Confirmar').click();
        await flushPromises();
        expect(r.valor).toBe(true);

        // El error no pasa a la siguiente.
        void kore.confirm.ask('Otra');
        await flushPromises();
        expect(error()).toBeUndefined();
    });

    it('si se desmonta el anfitrión a medias, responde false y no toca nada después', async () => {
        const { wrapper, kore } = anfitrion();
        const tarea = diferida();
        const r = preguntar(kore.confirm.ask, { title: 'x', onConfirm: () => tarea.promesa });
        await flushPromises();
        boton('Confirmar').click();
        wrapper.unmount();
        await flushPromises();
        expect(r.valor).toBe(false);
        tarea.reject(new Error('tarde'));
        await flushPromises();
        expect(isScrollLocked()).toBe(false);
    });
});

describe('preguntar desde onConfirm', () => {
    it('sale encima, y su respuesta deja seguir a la primera', async () => {
        const { kore } = anfitrion();
        const { ask } = kore.confirm;
        const dialogos = () => [...document.querySelectorAll('[role="alertdialog"] h2')].map((t) => t.textContent);
        let dentro: boolean | undefined;
        const r = preguntar(ask, { title: 'Borrar', onConfirm: async () => { dentro = await ask('¿También sus facturas?'); } });
        await flushPromises();
        boton('Confirmar').click();
        await flushPromises();
        expect(dialogos()).toEqual(['Borrar', '¿También sus facturas?']);

        [...document.querySelectorAll('[role="alertdialog"]')][1]!.querySelectorAll('button')[1]!.click();
        await flushPromises();
        expect([dentro, r.valor]).toEqual([true, true]);
        expect(dialogos()).toEqual([]);
        expect(isScrollLocked()).toBe(false);

        const otra = preguntar(ask, 'Otra');
        await flushPromises();
        escape();
        await flushPromises();
        expect(otra.valor).toBe(false);
    });
});

describe('al cambiar de página', () => {
    afterEach(() => window.history.replaceState(null, '', '/'));
    const navegar = async () => {
        window.history.pushState(null, '', '/otra');
        document.dispatchEvent(new Event('inertia:navigate'));
        await flushPromises();
    };

    it('responde false a la abierta y a las que esperaban', async () => {
        const { kore } = anfitrion();
        const a = preguntar(kore.confirm.ask, 'a');
        const b = preguntar(kore.confirm.ask, 'b');
        await flushPromises();
        await navegar();
        expect([a.valor, b.valor]).toEqual([false, false]);
        expect(dialogo()).toBeNull();
    });

    it('espera a onConfirm: true si acaba bien, y si falla se cierra', async () => {
        const { kore } = anfitrion();
        for (const [bien, esperado] of [[true, true], [false, false]] as const) {
            window.history.replaceState(null, '', '/');
            let terminar!: () => void;
            const r = preguntar(kore.confirm.ask, { title: 'x', onConfirm: () => new Promise<void>((si, no) => (terminar = bien ? si : () => no(new Error('y')))) });
            await flushPromises();
            boton('Confirmar').click();
            await flushPromises();
            await navegar();
            expect(r.valor).toBeUndefined();
            terminar();
            await flushPromises();
            expect(r.valor).toBe(esperado);
            expect(dialogo()).toBeNull();
        }
    });
});

describe('requireText', () => {
    it('no se confirma hasta escribirlo, tampoco con Intro', async () => {
        const { kore } = anfitrion();
        const r = preguntar(kore.confirm.ask, { title: 'x', type: 'destructive', requireText: 'acme' });
        await flushPromises();
        await frame();
        const campo = dialogo()!.querySelector('input')!;
        const escribir = async (texto: string) => {
            campo.value = texto;
            campo.dispatchEvent(new Event('input', { bubbles: true }));
            await flushPromises();
        };
        const intro = async () => {
            campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
            await flushPromises();
        };
        expect(dialogo()!.querySelector('label')!.textContent).toContain('Escribe «acme» para confirmar');
        expect(document.activeElement).toBe(campo);

        await intro();
        await escribir('acm');
        await intro();
        expect(boton('Confirmar').disabled).toBe(true);
        expect(r).toEqual({});
        await escribir('acme ');
        expect(boton('Confirmar').disabled).toBe(false);
        await intro();
        expect(r.valor).toBe(true);
    });

    it('lo escrito no pasa a la siguiente pregunta', async () => {
        const { kore } = anfitrion();
        for (let i = 0; i < 2; i++) {
            void kore.confirm.ask({ title: 'x', requireText: 'si' });
            await flushPromises();
            const campo = dialogo()!.querySelector('input')!;
            expect(campo.value).toBe('');
            campo.value = 'si';
            campo.dispatchEvent(new Event('input', { bubbles: true }));
            await flushPromises();
            boton('Confirmar').click();
            await flushPromises();
        }
    });
});

describe('contenido propio', () => {
    it('el slot sustituye a la descripción, con los datos de la pregunta', async () => {
        const { wrapper, kore } = montar(KoreConfirm, {
            slots: { default: (({ options, confirm }: { options: KoreConfirmOptions; confirm: () => void }) =>
                h('button', { id: 'mio', onClick: confirm }, (options.data as { filas: number }).filas)) as never },
        });
        montados.push(wrapper);
        const r = preguntar(kore.confirm.ask, { title: 'Borrar', data: { filas: 3 } });
        await flushPromises();
        const mio = document.getElementById('mio')!;
        expect(mio.textContent).toBe('3');
        expect(document.getElementById(dialogo()!.getAttribute('aria-describedby')!)!.contains(mio)).toBe(true);
        expect(titulo()).toBe('Borrar');
        mio.click();
        await flushPromises();
        expect(r.valor).toBe(true);
    });
});

describe('anfitrión y plugin', () => {
    it('sin anfitrión avisa y responde false en vez de colgarse', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { kore } = montar({ render: () => null });
        const r = preguntar(kore.confirm.ask, 'x');
        await flushPromises();

        expect(r.valor).toBe(false);
        expect(error.mock.calls.flat().join()).toContain('<KoreConfirm />');
    });

    it('sin plugin, un error que dice qué falta', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(() => mount({ setup: () => { useConfirm(); return () => null; } })).toThrow('createKoreUi()');
    });

    it('una página puede preguntar antes de que se monte el layout', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const Pagina = defineComponent(() => {
            const confirmar = useConfirm();
            onMounted(() => void confirmar('Al entrar'));
            return () => null;
        });
        montados.push(montar(() => [h(Pagina), h(KoreConfirm)]).wrapper);
        await flushPromises();

        expect(titulo()).toBe('Al entrar');
        expect(error).not.toHaveBeenCalled();
    });

    it('con dos anfitriones pinta uno, y si se va, sigue el otro', async () => {
        const primero = ref(true);
        const { wrapper, kore } = montar(() => [primero.value && h(KoreConfirm, { key: 1 }), h(KoreConfirm, { key: 2 })]);
        montados.push(wrapper);
        const r = preguntar(kore.confirm.ask, 'x');
        await flushPromises();
        expect(document.querySelectorAll('[role="alertdialog"]')).toHaveLength(1);

        primero.value = false;
        await flushPromises();
        expect(document.querySelectorAll('[role="alertdialog"]')).toHaveLength(1);
        boton('Confirmar').click();
        await flushPromises();
        expect(r.valor).toBe(true);
    });
});

describe('aspecto y accesibilidad', () => {
    it('se nombra con el título y se describe solo si hay descripción', async () => {
        const { kore } = anfitrion();
        void kore.confirm.ask({ title: '¿Borrar?', description: 'No hay vuelta atrás.' });
        await flushPromises();
        const nodo = (attr: string) => document.getElementById(dialogo()!.getAttribute(attr)!)?.textContent;
        expect(nodo('aria-labelledby')).toBe('¿Borrar?');
        expect(nodo('aria-describedby')).toBe('No hay vuelta atrás.');
        expect(dialogo()!.getAttribute('aria-modal')).toBe('true');
        boton('Cancelar').click();

        void kore.confirm.ask('Sin más');
        await flushPromises();
        expect(titulo()).toBe('Sin más');
        expect(dialogo()!.hasAttribute('aria-describedby')).toBe(false);
    });

    it('el foco va a cancelar cuando el botón es rojo, y a confirmar si no', async () => {
        const { kore } = anfitrion();
        for (const [type, enfocado, color] of [
            ['destructive', 'Cancelar', 'bg-kore-destructive'],
            ['warning', 'Cancelar', 'bg-kore-destructive'],
            ['question', 'Confirmar', 'bg-kore-primary'],
            ['info', 'Confirmar', 'bg-kore-primary'],
            ['success', 'Confirmar', 'bg-kore-primary'],
        ] as const) {
            void kore.confirm.ask({ title: type, type });
            await flushPromises();
            await frame();
            expect(document.activeElement!.textContent!.trim()).toBe(enfocado);
            expect(boton('Confirmar').classList.contains(color)).toBe(true);
            boton('Cancelar').click();
            await flushPromises();
        }
    });

    it('textos, icono y tamaño propios', async () => {
        const { kore } = anfitrion({ locale: 'en', confirm: { size: 'sm' } });
        void kore.confirm.ask('Sure?');
        await flushPromises();
        expect(boton('Confirm')).toBeTruthy();
        expect(dialogo()!.classList.contains('sm:max-w-sm')).toBe(true);
        boton('Cancel').click();
        await flushPromises();

        void kore.confirm.ask({ title: 'x', confirmText: 'Sí, borrar', cancelText: 'Volver', icon: Trash, size: 'lg' });
        await flushPromises();
        expect(boton('Sí, borrar')).toBeTruthy();
        expect(boton('Volver')).toBeTruthy();
        expect(dialogo()!.querySelector('svg.lucide-trash')).not.toBeNull();
        expect(dialogo()!.classList.contains('md:max-w-lg')).toBe(true);
    });

    it('se hidrata sin diferencias', async () => {
        const { html } = await hidratar(KoreConfirm);
        expect(html).not.toContain('alertdialog');
    });
});
