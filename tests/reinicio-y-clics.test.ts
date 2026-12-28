/** Quién escribe en el control: el usuario, el padre que no acepta el cambio, o un formulario que se reinicia. */
import { enableAutoUnmount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, KeepAlive, nextTick, ref, type Component } from 'vue';
import {
    KoreCheckbox, KoreCheckboxGroup, KoreInput, KoreNumber, KorePassword, KoreRadio, KoreRadioGroup, KoreSelect, KoreTextarea, KoreToggle, provideKoreErrors,
} from '../src';
import { en } from '../src/locale/en';
import { focusableWithin } from '../src/utils/focus-trap';
import { montar } from './helpers';

enableAutoUnmount(afterEach);
afterEach(() => void vi.useRealTimers());

const espera = () => new Promise((resolve) => setTimeout(resolve, 5));

/** Controlado: `decide` devuelve el valor que se queda el padre. */
function controlado(componente: Component, inicial: unknown, props: Record<string, unknown> = {}, decide: (v: any) => unknown = (v) => v, slots = {}) {
    const valor = ref<any>(inicial);
    const extra = ref<Record<string, unknown>>({});
    const emitidos: unknown[] = [];
    const { wrapper } = montar(
        defineComponent({
            setup: () => () =>
                h('form', { onClick: () => (props.alPulsar as undefined | (() => void))?.() }, [
                    h(componente as any, { ...props, ...extra.value, modelValue: valor.value, 'onUpdate:modelValue': (v: unknown) => {
                        emitidos.push(v);
                        valor.value = decide(v);
                    } }, slots),
                ]),
        }),
    );
    return { wrapper, valor, extra, emitidos, input: (i = 0) => wrapper.findAll('input')[i]!.element };
}

/** Lo que hace `reset('campo')` de Inertia: asigna y no avisa. */
const inertia = (el: HTMLInputElement | HTMLTextAreaElement, valor: string | boolean) =>
    typeof valor === 'boolean' ? ((el as HTMLInputElement).checked = valor) : (el.value = valor);

describe('un clic no se confunde con un reinicio', () => {
    it('un cambio de otra prop al emitir no emite dos veces', async () => {
        const c = controlado(KoreToggle, false, {}, (v) => {
            c.extra.value = { loading: true };
            return v;
        });
        c.input().click();
        await espera();
        expect(c.emitidos).toEqual([true]);
    });

    it('un padre que no acepta el cambio y repinta', async () => {
        let veces = 0;
        const c = controlado(KoreRadioGroup, null, { options: ['a', 'b'] }, () => {
            c.extra.value = { hint: `Rechazado ${++veces}` };
            return null;
        });
        c.input(1).click();
        await espera();
        expect(c.emitidos).toEqual(['b']);
        expect(c.input(1).checked).toBe(false);
    });

    it('en solo lectura, repintar durante el clic no cambia el modelo', async () => {
        for (const [componente, props] of [[KoreCheckbox, {}], [KoreToggle, {}], [KoreRadio, { value: 'b' }]] as const) {
            const c: ReturnType<typeof controlado> = controlado(componente, componente === KoreRadio ? 'a' : false, {
                ...props,
                readonly: true,
                alPulsar: () => (c.extra.value = { label: 'Otra' }),
            });
            c.input().click();
            await espera();
            expect(c.emitidos).toEqual([]);
            expect(c.input().checked).toBe(false);
        }
    });

    it('`beforeChange` que dice que no, aunque se repinte', async () => {
        const c: ReturnType<typeof controlado> = controlado(KoreToggle, false, {
            beforeChange: () => false,
            alPulsar: () => (c.extra.value = { description: 'Otra' }),
        });
        c.input().click();
        await espera();
        expect(c.emitidos).toEqual([]);
        expect(c.input().checked).toBe(false);
    });

    it('un reinicio durante `beforeChange` manda sobre su respuesta', async () => {
        let responder!: (v: boolean) => void;
        const c = controlado(KoreToggle, false, { beforeChange: () => new Promise((r) => (responder = r)) });
        c.input().click();
        await espera();
        (c.wrapper.element as HTMLFormElement).reset();
        await espera();
        responder(true);
        await espera();
        expect(c.valor.value).toBe(false);
    });

    it('el select nativo emite una vez', async () => {
        const c = controlado(KoreSelect, 'a', { native: true, options: ['a', 'b'] }, (v) => {
            c.extra.value = { hint: 'x' };
            return v;
        });
        const select = c.wrapper.get('select').element;
        // Como el usuario: sin pasar por el setter del elemento.
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(select, 'b');
        select.dispatchEvent(new Event('input', { bubbles: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));
        await espera();
        expect(c.emitidos).toEqual(['b']);
    });
});

describe('reinicio parcial de Inertia', () => {
    it('actualiza el v-model al momento, sin esperar a otro repintado', async () => {
        for (const componente of [KoreInput, KoreTextarea, KorePassword]) {
            const c = controlado(componente, 'escrito', { counter: true, strength: true, autoResize: true });
            inertia(c.wrapper.get<HTMLInputElement>('input, textarea').element, '');
            await espera();
            expect(c.emitidos).toEqual(['']);
            expect(c.wrapper.find('[data-kore-strength]').exists()).toBe(false);
            c.wrapper.unmount();
        }
    });

    it('el número que se ve es el que se envía', async () => {
        const c = controlado(KoreNumber, 5, { name: 'n' });
        inertia(c.input(0), '1');
        await espera();
        expect(c.valor.value).toBe(1);
        expect(c.input(1).value).toBe('1');
    });

    it('casillas de un grupo: el reinicio completo con máximo no pierde ninguna', async () => {
        const c = controlado(KoreCheckboxGroup, ['a', 'b'], { name: 'g', options: ['a', 'b', 'c'], max: 2 });
        c.input(0).click();
        await espera();
        c.input(2).click();
        await espera();
        expect(c.valor.value).toEqual(['b', 'c']);
        inertia(c.input(1), true);
        inertia(c.input(2), false);
        c.wrapper.element.dispatchEvent(new CustomEvent('reset'));
        await espera();
        expect(c.valor.value).toEqual(['a', 'b']);
        expect([0, 1, 2].map((i) => c.input(i).checked)).toEqual([true, true, false]);
    });

    it('un control deshabilitado recupera su valor inicial', async () => {
        const c = controlado(KoreTextarea, 'fijo', { disabled: true });
        const el = c.wrapper.get('textarea').element;
        inertia(el, '');
        await espera();
        expect(c.valor.value).toBe('fijo');
        expect(el.value).toBe('fijo');
    });

    it('un gestor de contraseñas asigna y avisa: se emite una vez', async () => {
        const c = controlado(KoreInput, '');
        c.input().value = 'secreto';
        c.input().dispatchEvent(new Event('input', { bubbles: true }));
        await espera();
        expect(c.emitidos).toEqual(['secreto']);
    });
});

describe('casillas', () => {
    it.each([['0', false], ['false', false], ['1', true], [1, true], [0, false]])('%j del servidor', (valor, marcada) => {
        expect(controlado(KoreCheckbox, valor).input().checked).toBe(marcada);
        expect(controlado(KoreToggle, valor).input().checked).toBe(marcada);
    });

    it('con solo `false-value` se puede desmarcar', async () => {
        const c = controlado(KoreCheckbox, 'no', { falseValue: 'no' });
        expect(c.input().checked).toBe(false);
        c.input().click();
        await espera();
        c.input().click();
        await espera();
        expect(c.emitidos).toEqual([true, 'no']);
    });

    it('un «Seleccionar todo» rechazado no se arrastra', async () => {
        const c = controlado(KoreCheckboxGroup, [], { options: ['a', 'b', 'c'], selectAll: true }, (v) => (v.length === 3 ? [] : v));
        c.input(0).click();
        await espera();
        c.input(1).click();
        await espera();
        expect(c.valor.value).toEqual(['a']);
    });

    it('`tags[]` muestra el error de `tags`', () => {
        const { wrapper } = montar(
            defineComponent(() => {
                provideKoreErrors({ tags: 'Elige una' });
                return () => h(KoreCheckboxGroup as any, { name: 'tags[]', options: ['a'] });
            }),
        );
        expect(wrapper.get('[role="alert"]').text()).toBe('Elige una');
    });
});

describe('KoreNumber', () => {
    const boton = (c: ReturnType<typeof controlado>) => c.wrapper.get('[aria-label="Sumar"]').element as HTMLButtonElement;
    const puntero = (el: Element, tipo: string, pointerType: string) =>
        el.dispatchEvent(Object.assign(new MouseEvent(tipo, { bubbles: true, button: 0 }), { pointerType }));

    it('con el dedo suma al soltar, y no al empezar a desplazar la página', async () => {
        vi.useFakeTimers();
        const c = controlado(KoreNumber, 1);
        puntero(boton(c), 'pointerdown', 'touch');
        puntero(boton(c), 'pointercancel', 'touch');
        expect(c.emitidos).toEqual([]);

        puntero(boton(c), 'pointerdown', 'touch');
        puntero(boton(c), 'pointerup', 'touch');
        boton(c).click();
        await nextTick();
        expect(c.valor.value).toBe(2);

        puntero(boton(c), 'pointerdown', 'touch');
        await vi.advanceTimersByTimeAsync(400 + 75 * 2);
        puntero(boton(c), 'pointerup', 'touch');
        boton(c).click();
        await nextTick();
        expect(c.valor.value).toBe(4);
    });

    it('un decimal del servidor en un contador se ve como es', async () => {
        const c = controlado(KoreNumber, 12.5);
        expect(c.input(1).value).toBe('12,5');
        boton(c).click();
        await nextTick();
        expect(c.valor.value).toBe(13.5);
        expect(c.input(1).value).toBe('13,5');
    });

    it('los botones y las flechas emiten `change` una vez, con el valor ya puesto', async () => {
        const vistos: unknown[] = [];
        const c: ReturnType<typeof controlado> = controlado(KoreNumber, 1, { onChange: () => vistos.push(c.valor.value) });
        boton(c).click();
        expect(vistos).toEqual([2]);
        await nextTick();
        c.input(1).focus();
        c.input(1).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
        await nextTick();
        c.input(1).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
        expect(vistos).toEqual([2]);
        await nextTick();
        c.input(1).blur();
        expect(vistos).toEqual([2, 4]);
    });

    it('una flecha que el padre no acepta no se queda en el campo', async () => {
        const c = controlado(KoreNumber, 1, {}, () => 1);
        c.input(1).focus();
        c.input(1).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
        await espera();
        expect(c.input(1).value).toBe('1');
    });

    it('un Decimal con más cifras de las que caben se envía como vino', () => {
        const c = controlado(KoreNumber, '12345678901234567.89', { name: 'n', form: 'otro' });
        expect(c.input(0).value).toBe('12345678901234567.89');
        expect(c.input(0).getAttribute('form')).toBe('otro');
    });

    it('teclado numérico en el móvil, salvo que admita negativos', () => {
        const modo = (props: object) => controlado(KoreNumber, 1, props as never).input(1).inputMode || controlado(KoreNumber, 1, props as never).wrapper.findAll('input')[1]!.attributes('inputmode');
        expect([modo({}), modo({ step: 0.5 }), modo({ min: -5 })]).toEqual(['numeric', 'decimal', 'text']);
    });

    it('ocultarlo en un KeepAlive para la repetición', async () => {
        vi.useFakeTimers();
        const visible = ref(true);
        const emitidos: unknown[] = [];
        const { wrapper } = montar(
            defineComponent(() => () =>
                h(KeepAlive, () => (visible.value ? h(KoreNumber, { modelValue: 1, 'onUpdate:modelValue': (v: any) => emitidos.push(v) }) : null)),
            ),
        );
        puntero(wrapper.get('[aria-label="Sumar"]').element, 'pointerdown', 'mouse');
        visible.value = false;
        await nextTick();
        await vi.advanceTimersByTimeAsync(1000);
        expect(emitidos).toEqual([2]);
    });

    it('con el paquete de textos importado, los números salen en su idioma', () => {
        const { wrapper } = montar(KoreNumber, { props: { modelValue: 1.5, step: 0.1 }, kore: { locale: en } });
        expect(wrapper.findAll('input')[1]!.element.value).toBe('1.5');
    });
});

describe('otros', () => {
    it('el textarea respeta el `max-height` del consumidor y los saltos de Windows', () => {
        const c = controlado(KoreTextarea, 'a\r\nb', { style: 'max-height: 80px', counter: true });
        expect(c.wrapper.get('textarea').element.style.maxHeight).toBe('80px');
        expect(c.wrapper.get('[data-kore-counter]').text()).toBe('3');
        expect(c.emitidos).toEqual([]);
    });

    it('para el tabulador, un grupo de radios es una parada', () => {
        const caja = document.createElement('div');
        caja.innerHTML = '<button>x</button><input type="radio" name="g" id="a"><input type="radio" name="g" id="b"><input type="radio" name="g" id="c">';
        document.body.append(caja);
        const radios = caja.querySelectorAll('input');
        // jsdom no maqueta: sin esto todo está «oculto».
        for (const el of caja.children) Object.defineProperty(el, 'offsetParent', { value: caja });
        const ids = () => focusableWithin(caja).map((el) => el.id);
        expect(ids()).toEqual(['', 'a']);
        radios[1]!.focus();
        expect(ids()).toEqual(['', 'b']);
        radios[1]!.blur();
        radios[2]!.checked = true;
        expect(ids()).toEqual(['', 'c']);
        caja.remove();
    });
});
