/** Máscara, código de un solo uso, etiquetas, rango y valoración. */
import { Form } from '@inertiajs/vue3';
import { mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref, type Component } from 'vue';
import { createKoreUi, KoreInputOtp, KoreMaskable, KoreRange, KoreRating, KoreTagInput } from '../src';
import { hidratar } from './helpers';

const espera = () => new Promise((resolve) => setTimeout(resolve, 10));
let wrapper: VueWrapper;
afterEach(() => wrapper?.unmount());

/** Con v-model de verdad: el padre guarda y devuelve. */
function campo(componente: Component, valor: unknown, props: Record<string, unknown> = {}) {
    const modelo = ref<any>(valor);
    const eventos: unknown[] = [];
    const extra = ref<Record<string, unknown>>({});
    wrapper = mount(
        defineComponent({
            render: () =>
                h('form', [
                    h(componente as any, {
                        modelValue: modelo.value,
                        'onUpdate:modelValue': (v: unknown) => (modelo.value = v),
                        onComplete: (v: unknown) => eventos.push(v),
                        ...props,
                        ...extra.value,
                    }),
                ]),
        }),
        { attachTo: document.body, global: { plugins: [createKoreUi()] } },
    );
    return { modelo, eventos, extra, form: wrapper.element as HTMLFormElement };
}

/** Como el navegador: cambia el texto, deja el cursor y avisa. */
async function escribir(input: Pick<DOMWrapper<Element>, 'element'>, texto: string, cursor = texto.length, inputType = 'insertText') {
    const el = input.element as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, texto);
    el.setSelectionRange(cursor, cursor);
    el.dispatchEvent(new InputEvent('input', { inputType, bubbles: true }));
    await nextTick();
}

const pegar = async (input: Pick<DOMWrapper<Element>, 'element'>, texto: string) => {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.assign(event, { clipboardData: { getData: () => texto } });
    input.element.dispatchEvent(event);
    await nextTick();
    await nextTick();
    return event.defaultPrevented;
};

const datos = (form: HTMLFormElement) => [...new FormData(form).entries()];

describe('KoreMaskable', () => {
    const visible = () => wrapper.get('input:not([type=hidden], [data-kore-sentinel])');
    const texto = () => (visible().element as HTMLInputElement).value;

    it('enseña el formato y guarda el valor crudo', async () => {
        const { modelo, eventos, form } = campo(KoreMaskable, '55', { mask: '(##) ####-####', name: 'tel' });
        expect([texto(), visible().attributes('placeholder'), visible().attributes('inputmode')]).toEqual(['(55', '(__) ____-____', 'numeric']);
        await escribir(visible(), '(551');
        expect([texto(), modelo.value]).toEqual(['(55) 1', '551']);
        await escribir(visible(), '(55) 1x');
        expect([texto(), modelo.value]).toEqual(['(55) 1', '551']);
        expect(eventos).toEqual([]);
        await escribir(visible(), '(55) 1234-5678');
        expect(eventos).toEqual(['5512345678']);
        expect(datos(form)).toEqual([['tel', '5512345678']]);
    });

    it('emitFormatted guarda los literales', async () => {
        const { modelo } = campo(KoreMaskable, null, { mask: '##/##', emitFormatted: true });
        await escribir(visible(), '1225');
        expect(modelo.value).toBe('12/25');
    });

    it('un valor nuevo del padre, y otra máscara en caliente', async () => {
        const { modelo, extra } = campo(KoreMaskable, '1234', { mask: '##-##' });
        modelo.value = '9';
        await nextTick();
        expect(texto()).toBe('9');
        modelo.value = '1234';
        extra.value = { mask: '#.###' };
        await nextTick();
        expect(texto()).toBe('1.234');
    });

    it('autoClear vacía lo que está a medias, y clearable todo', async () => {
        const { modelo } = campo(KoreMaskable, '1234', { mask: '##-##', autoClear: true, clearable: true });
        await visible().trigger('blur');
        expect(modelo.value).toBe('1234');
        await escribir(visible(), '12-3', 4, 'deleteContentBackward');
        await visible().trigger('blur');
        expect([modelo.value, texto()]).toEqual(['', '']);
        await escribir(visible(), '1234');
        await wrapper.get('button').trigger('click');
        expect(modelo.value).toBe('');
        expect(document.activeElement).toBe(visible().element);
    });

    it('espera a que acabe la composición', async () => {
        const { modelo } = campo(KoreMaskable, '', { mask: 'AA' });
        await visible().trigger('compositionstart');
        (visible().element as HTMLInputElement).value = 'a';
        visible().element.dispatchEvent(new InputEvent('input', { isComposing: true }));
        expect(modelo.value).toBe('');
        await visible().trigger('compositionend');
        expect(modelo.value).toBe('a');
    });
});

describe('KoreInputOtp', () => {
    const input = () => wrapper.get('input');
    const casillas = () => wrapper.findAll('[data-kore-digit]').map((c) => c.text());

    it('se rellena, avisa al completarse y pinta los guiones', async () => {
        const { modelo, eventos, form } = campo(KoreInputOtp, '', { name: 'codigo', length: 4, separatorAfter: 2 });
        await input().trigger('focus');
        await escribir(input(), '1');
        expect([casillas(), modelo.value]).toEqual([['1', '', '', ''], '1']);
        await escribir(input(), '1234');
        expect([casillas(), eventos, datos(form)]).toEqual([['1', '2', '3', '4'], ['1234'], [['codigo', '1234']]]);
        expect(wrapper.text()).toBe('12–34');
    });

    it('numeric descarta letras y entiende cifras anchas; uppercase', async () => {
        const { modelo } = campo(KoreInputOtp, '', { numeric: true });
        await escribir(input(), 'a1２ 3');
        expect([modelo.value, (input().element as HTMLInputElement).value]).toEqual(['123', '123']);
        wrapper.unmount();
        const otro = campo(KoreInputOtp, '', { uppercase: true });
        await escribir(input(), 'ab1');
        expect(otro.modelo.value).toBe('AB1');
    });

    it('un código entero pegado sustituye a lo que hubiera', async () => {
        const { modelo } = campo(KoreInputOtp, '99', { numeric: true });
        expect(await pegar(input(), ' 123-456 ')).toBe(true);
        expect(modelo.value).toBe('123456');
        expect(await pegar(input(), '12')).toBe(false);
    });

    it('las flechas eligen casilla y el retroceso va hacia atrás', async () => {
        const { modelo } = campo(KoreInputOtp, '1234', { length: 4 });
        const el = input().element as HTMLInputElement;
        el.focus();
        await nextTick();
        expect([el.selectionStart, el.selectionEnd]).toEqual([3, 4]);
        await input().trigger('keydown', { key: 'ArrowLeft' });
        expect(el.selectionStart).toBe(2);
        await escribir(input(), '124', 2, 'deleteContentBackward');
        expect([modelo.value, el.selectionStart]).toEqual(['124', 1]);
    });

    it('vaciado desde fuera, y clear() vuelve a la primera casilla', async () => {
        const { modelo } = campo(KoreInputOtp, '1234', { length: 4, masked: true });
        expect(casillas()).toEqual(['•', '•', '•', '•']);
        expect(input().attributes('type')).toBe('password');
        modelo.value = '';
        await nextTick();
        expect(casillas()).toEqual(['', '', '', '']);
        modelo.value = '12';
        await nextTick();
        (wrapper.findComponent(KoreInputOtp).vm as any).clear();
        await nextTick();
        expect([modelo.value, document.activeElement === input().element]).toEqual(['', true]);
    });
});

describe('KoreInputOtp con teclados que escriben de golpe', () => {
    const digitos = () => wrapper.findAll('[data-kore-digit]').map((d) => d.text());
    const componer = async (texto: string, tipo = 'input') => {
        const el = wrapper.get('input').element;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, texto);
        el.dispatchEvent(tipo === 'input' ? new InputEvent('input', { isComposing: true, bubbles: true }) : new CompositionEvent(tipo, { bubbles: true, data: texto }));
        await nextTick();
    };

    it('lo que compone un teclado predictivo se ve, y el código completo no espera', async () => {
        const { modelo, eventos } = campo(KoreInputOtp, '', { length: 4 });
        await componer('ab');
        expect([digitos(), modelo.value, wrapper.get('input').element.value]).toEqual([['a', 'b', '', ''], '', 'ab']);
        await componer('abcd');
        await componer('abcd', 'compositionend');
        expect([modelo.value, eventos]).toEqual(['abcd', ['abcd']]);
    });

    it('la sugerencia del SMS sustituye a lo escrito', async () => {
        const { modelo } = campo(KoreInputOtp, '12', { length: 6 });
        const el = wrapper.get('input').element;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, '12987654');
        el.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: '987654', bubbles: true }));
        await nextTick();
        expect(modelo.value).toBe('987654');
    });
});

describe('KoreTagInput', () => {
    const input = () => wrapper.get('input:not([type=hidden], [data-kore-sentinel])');
    const texto = () => (input().element as HTMLInputElement).value;

    it('Intro y el separador añaden; Intro no envía el formulario', async () => {
        const { modelo, form } = campo(KoreTagInput, null, { name: 'temas' });
        await escribir(input(), ' vue ');
        const intro = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
        input().element.dispatchEvent(intro);
        await nextTick();
        expect([intro.defaultPrevented, modelo.value, texto()]).toEqual([true, ['vue'], '']);
        // Así llega en Android, donde la tecla no dice cuál es.
        await escribir(input(), 'rust,');
        expect([modelo.value, texto()]).toEqual([['vue', 'rust'], '']);
        expect(datos(form)).toEqual([['temas[]', 'vue'], ['temas[]', 'rust']]);
        expect(wrapper.get('[role=status]').text()).toBe('Añadida: rust');
    });

    it('lo que no se admite se queda escrito, con el motivo', async () => {
        const { modelo } = campo(KoreTagInput, ['a'], { max: 3, validate: (t: string) => (t === 'x' ? 'Esa no' : t !== 'y') });
        for (const [escrito, motivo] of [['a', '«a» ya está'], ['x', 'Esa no'], ['y', '«y» no es válida'], ['b,c,d', 'Máximo 3']] as const) {
            await escribir(input(), escrito);
            await input().trigger('keydown', { key: 'Enter' });
            expect(wrapper.get('[role=status]').text()).toBe(motivo);
        }
        expect([modelo.value, texto()]).toEqual([['a', 'b', 'c'], 'd']);
    });

    it('pegar separa por el separador y por líneas; un trozo en medio de una palabra es texto', async () => {
        const { modelo } = campo(KoreTagInput, [], { separator: [';', ','], transform: (t: string) => t.toLowerCase() });
        expect(await pegar(input(), 'Uno; dos,tres\ncuatro')).toBe(true);
        expect(modelo.value).toEqual(['uno', 'dos', 'tres', 'cuatro']);
        await escribir(input(), 'cin');
        expect(await pegar(input(), 'co')).toBe(false);
    });

    it('retroceso, flechas y foco al quitar', async () => {
        const { modelo } = campo(KoreTagInput, ['a', 'b', 'c'], {});
        await input().trigger('keydown', { key: 'Backspace' });
        expect(modelo.value).toEqual(['a', 'b']);
        (input().element as HTMLInputElement).focus();
        await input().trigger('keydown', { key: 'ArrowLeft' });
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Quitar etiqueta: b');
        const botones = () => wrapper.findAll('[data-kore-tag] button');
        await botones()[1]!.trigger('keydown', { key: 'ArrowLeft' });
        await botones()[0]!.trigger('keydown', { key: 'Delete' });
        await nextTick();
        expect(modelo.value).toEqual(['b']);
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Quitar etiqueta: b');
        await botones()[0]!.trigger('click');
        await nextTick();
        expect([modelo.value, document.activeElement === input().element]).toEqual([[], true]);
    });

    it('al salir añade, salvo que se le diga que no', async () => {
        const { modelo, extra } = campo(KoreTagInput, [], {});
        await escribir(input(), 'a');
        await input().trigger('blur');
        expect(modelo.value).toEqual(['a']);
        extra.value = { addOnBlur: false };
        await escribir(input(), 'b');
        await input().trigger('blur');
        expect(modelo.value).toEqual(['a']);
    });

    it('en solo lectura no hay botones y el retroceso no borra', async () => {
        const { modelo } = campo(KoreTagInput, ['a'], { readonly: true, clearable: true });
        await input().trigger('keydown', { key: 'Backspace' });
        expect([modelo.value, wrapper.find('button').exists()]).toEqual([['a'], false]);
    });
});

describe('KoreTagInput al salir y en solo lectura', () => {
    it('en solo lectura no se pega', async () => {
        const { modelo } = campo(KoreTagInput, ['a'], { readonly: true });
        expect(await pegar(wrapper.get('input:not([type=hidden], [data-kore-sentinel])'), 'b,c')).toBe(false);
        expect(modelo.value).toEqual(['a']);
    });

    it('al salir pulsando otra cosa espera a que se suelte', async () => {
        const { modelo } = campo(KoreTagInput, []);
        const input = wrapper.get<HTMLInputElement>('input:not([type=hidden], [data-kore-sentinel])');
        input.element.focus();
        await escribir(input, 'uno');
        document.body.dispatchEvent(new Event('mousedown', { bubbles: true }));
        input.element.blur();
        expect(modelo.value).toEqual([]);
        document.body.dispatchEvent(new Event('mouseup', { bubbles: true }));
        expect(modelo.value).toEqual(['uno']);
    });
});

describe('KoreTagInput al enviar', () => {
    it('lo que está a medias se añade antes de enviar, aunque el campo siga con el foco', async () => {
        const { modelo, form } = campo(KoreTagInput, []);
        const input = wrapper.get<HTMLInputElement>('input:not([type=hidden], [data-kore-sentinel])');
        input.element.focus();
        await escribir(input, 'uno');
        const alEnviar: unknown[] = [];
        form.addEventListener('submit', () => alEnviar.push(modelo.value));
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        expect(alEnviar).toEqual([['uno']]);
    });
});

describe('KoreRange, dónde puede estar un asa', () => {
    const asas = () => wrapper.findAll<HTMLInputElement>('input[type=range]').map((i) => Number(i.element.value));

    it('los valores fuera de paso se ven como los envía el navegador, y al tocarlos se corrigen', async () => {
        const { modelo } = campo(KoreRange, 33, { step: 10 });
        expect([asas(), modelo.value]).toEqual([[30], 33]);
        await wrapper.get('input[type=range]').setValue('30');
        expect(modelo.value).toBe(30);
        wrapper.unmount();
        campo(KoreRange, 100, { step: 30 });
        expect(asas()).toEqual([90]);
    });

    it('minDistance se ajusta al paso y los decimales salen limpios', async () => {
        const { modelo } = campo(KoreRange, [20, 50], { range: true, step: 10, minDistance: 15 });
        await wrapper.findAll('input[type=range]')[0]!.setValue('50');
        expect(modelo.value).toEqual([30, 50]);
        wrapper.unmount();
        const { modelo: finos } = campo(KoreRange, [0.2, 0.8], { range: true, min: 0, max: 1, step: 0.1 });
        await wrapper.findAll('input[type=range]')[1]!.setValue('0');
        expect(finos.value).toEqual([0.2, 0.3]);
    });

    it('un rango al revés se lee en orden', () => {
        campo(KoreRange, [80, 20], { range: true });
        expect(asas()).toEqual([20, 80]);
    });

    it('en solo lectura no se mueve', async () => {
        const { modelo } = campo(KoreRange, [20, 80], { range: true, readonly: true });
        await wrapper.findAll('input[type=range]')[0]!.setValue('50');
        await nextTick();
        expect([modelo.value, asas()]).toEqual([[20, 80], [20, 80]]);
    });

    it('con las dos asas juntas decide el sentido del arrastre', async () => {
        for (const [hasta, esperado] of [[10, [10, 30]], [60, [30, 60]]] as const) {
            const { modelo } = campo(KoreRange, [30, 30], { range: true, minDistance: 0 });
            const barra = wrapper.get('.touch-pan-y').element as HTMLElement;
            barra.getBoundingClientRect = () => ({ left: 0, width: 118 }) as DOMRect;
            barra.setPointerCapture = () => {};
            const mover = (tipo: string, valor: number) => barra.dispatchEvent(new MouseEvent(tipo, { clientX: 9 + valor, button: 0, bubbles: true }));
            mover('pointerdown', 30);
            expect(modelo.value).toEqual([30, 30]);
            mover('pointermove', hasta);
            mover('pointerup', hasta);
            expect(modelo.value).toEqual(esperado);
            wrapper.unmount();
        }
    });
});

describe('KoreRange', () => {
    const asas = () => wrapper.findAll('input');
    const mover = async (i: number, valor: number) => {
        await asas()[i]!.setValue(String(valor));
        await nextTick();
    };

    it('un asa: número, formato y extremos', async () => {
        const { modelo } = campo(KoreRange, 50, { label: 'Volumen', showValue: true, showLabels: true, format: (v: number) => `${v} %` });
        expect([asas().length, asas()[0]!.attributes('aria-valuetext')]).toEqual([1, '50 %']);
        await mover(0, 30);
        expect(modelo.value).toBe(30);
        expect(wrapper.text()).toContain('0 %');
        expect(wrapper.text()).toContain('30 %');
        expect(wrapper.get('[data-kore-fill]').attributes('style')).toContain('0.3 *');
    });

    it('sin valor se ve en el mínimo y no lo escribe', () => {
        const { modelo } = campo(KoreRange, null, { min: 10 });
        expect([modelo.value, (asas()[0]!.element as HTMLInputElement).value]).toEqual([null, '10']);
    });

    it('dos asas: no se cruzan, y cada una tiene nombre', async () => {
        const { modelo, form } = campo(KoreRange, ['20', 80], { range: true, max: 200, label: 'Precio', name: 'precio', minDistance: 10 });
        expect(asas().map((a) => a.attributes('aria-label'))).toEqual(['Precio — mínimo', 'Precio — máximo']);
        await mover(0, 150);
        expect([modelo.value, (asas()[0]!.element as HTMLInputElement).value]).toEqual([[70, 80], '70']);
        await mover(1, 0);
        expect([modelo.value, (asas()[1]!.element as HTMLInputElement).value]).toEqual([[70, 80], '80']);
        expect(datos(form)).toEqual([['precio[]', '70'], ['precio[]', '80']]);
    });

    it('pulsar la barra trae el asa más cercana', async () => {
        const { modelo } = campo(KoreRange, [20, 80], { range: true, step: 5 });
        const barra = asas()[0]!.element.parentElement!;
        barra.setPointerCapture = () => {};
        barra.getBoundingClientRect = () => ({ left: 0, width: 118 }) as DOMRect;
        const puntero = (tipo: string, x: number) => barra.dispatchEvent(new MouseEvent(tipo, { clientX: x, bubbles: true, button: 0 }));
        puntero('pointerdown', 9 + 33);
        await nextTick();
        expect(modelo.value).toEqual([35, 80]);
        puntero('pointermove', 9 + 41);
        await nextTick();
        puntero('pointerup', 0);
        puntero('pointermove', 9 + 60);
        await nextTick();
        expect(modelo.value).toEqual([40, 80]);
    });

    it('si el padre no acepta el valor, el asa vuelve', async () => {
        wrapper = mount(KoreRange, { props: { modelValue: 50, 'onUpdate:modelValue': () => {} }, global: { plugins: [createKoreUi()] } });
        await mover(0, 90);
        expect((asas()[0]!.element as HTMLInputElement).value).toBe('50');
    });
});

describe('KoreRating', () => {
    const notas = () => wrapper.findAll('[role=radio]');
    const grupo = () => wrapper.get('[role=radiogroup]');

    it('se pulsa, se quita pulsando otra vez, y una sola queda marcada', async () => {
        const { modelo, form } = campo(KoreRating, null, { name: 'nota', label: 'Servicio' });
        await notas()[2]!.trigger('click');
        expect([modelo.value, notas().map((n) => n.attributes('aria-checked'))]).toEqual([3, ['false', 'false', 'true', 'false', 'false']]);
        expect(notas()[2]!.attributes('aria-label')).toBe('3 de 5 estrellas');
        expect(datos(form)).toEqual([['nota', '3']]);
        await notas()[2]!.trigger('click');
        expect(modelo.value).toBeNull();
        modelo.value = 0;
        wrapper.unmount();
        const cero = campo(KoreRating, 0, { clearable: false });
        await notas()[1]!.trigger('click');
        await notas()[1]!.trigger('click');
        expect(cero.modelo.value).toBe(2);
    });

    it('teclado, con medias', async () => {
        const { modelo } = campo(KoreRating, 0, { allowHalf: true });
        expect(notas()).toHaveLength(10);
        const tecla = async (key: string) => {
            await wrapper.get('[tabindex="0"]').trigger('keydown', { key });
            await nextTick();
            return modelo.value;
        };
        expect(await tecla('ArrowRight')).toBe(0.5);
        expect(document.activeElement).toBe(notas()[0]!.element);
        expect(await tecla('ArrowLeft')).toBe(0.5);
        expect(await tecla('4')).toBe(4);
        expect(await tecla('ArrowUp')).toBe(4.5);
        expect(await tecla('End')).toBe(5);
        expect(await tecla('ArrowUp')).toBe(5);
        expect(await tecla('Backspace')).toBe(0);
    });

    it('en solo lectura es una imagen que dice la nota, con la media exacta', async () => {
        campo(KoreRating, 4.3, { readonly: true, label: 'Opiniones' });
        expect(wrapper.get('[role=img]').attributes('aria-label')).toBe('Opiniones: 4,3 de 5 estrellas');
        expect(notas()).toHaveLength(0);
        expect(wrapper.findAll('[data-kore-star]')).toHaveLength(5);
        const cortes = wrapper.findAll<HTMLElement>('[data-kore-star]').map((e) => Math.round(parseFloat(e.element.style.getPropertyValue('--kore-cut'))));
        expect(cortes).toEqual([0, 0, 0, 0, 70]);
    });

    it('al pasar el ratón se ve la nota sin guardarla, y las etiquetas la explican', async () => {
        const { modelo } = campo(KoreRating, 1, { stars: 3, labels: ['Mala', 'Regular', 'Buena'] });
        expect(wrapper.text()).toContain('Mala');
        const entra = new MouseEvent('pointerenter');
        Object.assign(entra, { pointerType: 'mouse' });
        notas()[2]!.element.dispatchEvent(entra);
        await nextTick();
        expect([wrapper.findAll('[data-kore-star]').length, modelo.value]).toEqual([3, 1]);
        expect(wrapper.text()).toContain('Buena');
        await grupo().trigger('pointerleave');
        expect(wrapper.findAll('[data-kore-star]')).toHaveLength(1);
        expect(notas()[1]!.attributes('aria-label')).toBe('2 de 3 estrellas, Regular');
    });
});

describe('dentro de un formulario', () => {
    const casos: [string, Component, unknown, unknown, Record<string, unknown>][] = [
        ['máscara', KoreMaskable, '12', '34', { mask: '#-#' }],
        ['código', KoreInputOtp, '12', '3456', {}],
        ['etiquetas', KoreTagInput, ['a', 'b'], ['c'], {}],
        ['rango', KoreRange, 10, 60, {}],
        ['rango doble', KoreRange, [10, 20], [50, 60], { range: true }],
        ['valoración', KoreRating, 2, 4, {}],
    ];

    it.each(casos)('%s vuelve a su valor con el reset del navegador', async (_, componente, inicial, otro, props) => {
        const { modelo, form } = campo(componente, inicial, { ...props, name: 'x' });
        const antes = datos(form);
        modelo.value = otro;
        await nextTick();
        expect(datos(form)).not.toEqual(antes);
        form.reset();
        await espera();
        await nextTick();
        expect(modelo.value).toEqual(inicial);
        expect(datos(form)).toEqual(antes);
    });

    it.each(casos)('%s, con reset(campo) de Inertia, que no avisa', async (_, componente, inicial, otro, props) => {
        const modelo = ref<any>(inicial);
        let slot: any;
        wrapper = mount(
            defineComponent({
                render: () =>
                    h(Form as any, { action: '/x', method: 'post' }, {
                        default: (s: any) => {
                            slot = s;
                            return [h(componente as any, { ...props, name: 'x', modelValue: modelo.value, 'onUpdate:modelValue': (v: unknown) => (modelo.value = v) })];
                        },
                    }),
            }),
            { attachTo: document.body, global: { plugins: [createKoreUi()] } },
        );
        await espera();
        modelo.value = otro;
        await espera();
        slot.reset(Array.isArray(inicial) ? 'x[]' : 'x');
        await espera();
        expect(JSON.parse(JSON.stringify(modelo.value))).toEqual(inicial);
    });

    it.each(casos)('%s se hidrata sin avisos y enlaza el error', async (_, componente, inicial, _otro, props) => {
        const { html } = await hidratar(componente, { ...props, modelValue: inicial, label: 'Campo', name: 'x', error: 'Falta', required: true });
        const error = /<p id="([^"]+-error)"/.exec(html)![1]!;
        expect(html).toContain(`aria-describedby="${error}"`);
    });
});
