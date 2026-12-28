import { Form } from '@inertiajs/vue3';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { createKoreUi, KoreDatepicker, KoreFloatLabel, KoreInput, KoreKeyValue, KoreSelect, KoreTextarea, provideKoreErrors } from '../src';
import { parsePairs, toObject, toPairs } from '../src/utils/pairs';
import { hidratar } from './helpers';

afterEach(() => (document.body.innerHTML = ''));
const fin = async () => { for (let i = 0; i < 4; i++) await nextTick(); };

function montar(inicial: unknown, props: Record<string, unknown> = {}) {
    const valor = ref<any>(inicial);
    const emitidos: unknown[] = [];
    const w = mount(
        defineComponent({
            setup() {
                provideKoreErrors({ 'meta.region': 'No existe' });
                return () => h(KoreKeyValue as any, { name: 'meta', label: 'Metadatos', modelValue: valor.value, 'onUpdate:modelValue': (v: unknown) => (emitidos.push(v), (valor.value = v)), ...props });
            },
        }),
        { attachTo: document.body, global: { plugins: [createKoreUi()] } },
    );
    const clave = (n: number) => w.get(`input[aria-label="Clave ${n}"]`);
    const dato = (n: number) => w.get(`input[aria-label="Valor ${n}"]`);
    const pares = () => w.findAll('[role="listitem"]').map((f) => f.findAll<HTMLInputElement>('input').map((i) => i.element.value));
    const pegar = async (n: number, texto: string) => {
        const e = Object.assign(new Event('paste', { bubbles: true, cancelable: true }), { clipboardData: { getData: () => texto } });
        clave(n).element.dispatchEvent(e);
        await fin();
        return e.defaultPrevented;
    };
    return { w, valor, emitidos, clave, dato, pares, pegar };
}

describe('pares', () => {
    it('lee los tres formatos', () => {
        const esperado = [{ key: 'a', value: '1' }, { key: 'b', value: '' }];
        expect(toPairs({ a: 1, b: null })).toEqual(esperado);
        expect(toPairs([{ key: 'a', value: 1 }, { key: 'b' }])).toEqual(esperado);
        expect(toPairs([['a', 1], ['b', null]])).toEqual(esperado);
        expect(toPairs(null)).toEqual([]);
        expect(Object.keys(toObject([{ key: '__proto__', value: 'x' }]))).toEqual(['__proto__']);
    });

    it('reconoce lo pegado', () => {
        expect(parsePairs('# nota\nexport A=1\nB="dos palabras"\n\nC.d=x=y')).toEqual([{ key: 'A', value: '1' }, { key: 'B', value: 'dos palabras' }, { key: 'C.d', value: 'x=y' }]);
        expect(parsePairs('Accept: text/html\nX-Id: 3')).toEqual([{ key: 'Accept', value: 'text/html' }, { key: 'X-Id', value: '3' }]);
        expect(parsePairs('{"a": 1, "b": {"c": 2}}')).toEqual([{ key: 'a', value: '1' }, { key: 'b', value: '{"c":2}' }]);
        expect(parsePairs('A=1')).toEqual([{ key: 'A', value: '1' }]);
        for (const texto of ['hola', 'https://a.test', '12:30', 'una frase\ncon dos líneas', '{roto', '']) expect(parsePairs(texto)).toBeNull();
    });
});

describe('KoreKeyValue', () => {
    it('guarda un objeto, sin las filas que no tienen clave', async () => {
        const { valor, emitidos, clave, dato, w, pares } = montar(null);
        await fin();
        expect(emitidos).toEqual([]);
        expect(pares()).toEqual([['', '']]);
        await dato(1).setValue('production');
        await fin();
        expect(emitidos).toEqual([]);
        await clave(1).setValue(' env ');
        await fin();
        expect(valor.value).toEqual({ env: 'production' });
        await w.get('[data-kore-add]').trigger('click');
        await fin();
        expect(valor.value).toEqual({ env: 'production' });
        expect(document.activeElement).toBe(clave(2).element);
    });

    it('una clave que pasa por otra igual al escribirla no pierde ningún valor', async () => {
        const { valor, clave } = montar({ env: '1', x: '2' });
        await clave(2).setValue('env');
        await fin();
        await clave(2).setValue('env2');
        await fin();
        expect(valor.value).toEqual({ env: '1', env2: '2' });
    });

    it('format="list": orden, claves repetidas y numéricas', async () => {
        const { valor, clave, w } = montar([{ key: '10', value: 'a' }, { key: '2', value: 'b' }], { format: 'list' });
        await clave(2).setValue('10');
        await fin();
        expect(valor.value).toEqual([{ key: '10', value: 'a' }, { key: '10', value: 'b' }]);
        expect(w.text()).not.toContain('repetida');
        expect(w.findAll('input[type=hidden]').map((i) => i.attributes('name'))).toEqual(['meta.0.key', 'meta.0.value', 'meta.1.key', 'meta.1.value']);
    });

    it('avisa de la clave repetida, de la que falta y del error del servidor, al salir de la fila', async () => {
        const { w, clave, dato } = montar({ a: '1', region: 'xx' });
        expect(w.text()).toContain('No existe');
        expect([clave(2).attributes('aria-invalid'), dato(2).attributes('aria-invalid')]).toEqual([undefined, 'true']);
        await w.get('[data-kore-add]').trigger('click');
        await fin();
        await clave(3).setValue('a');
        expect(w.text()).not.toContain('Clave repetida');
        (dato(1).element as HTMLElement).focus();
        await fin();
        expect(w.text()).toContain('Clave repetida');
        expect(clave(3).attributes('aria-invalid')).toBe('true');
        await clave(3).setValue('');
        await dato(3).setValue('huérfano');
        await fin();
        expect(w.text()).toContain('Falta la clave');
    });

    it('reordenar cambia el objeto', async () => {
        const { w, valor } = montar({ a: '1', b: '2' }, { reorderable: true });
        await w.get('[data-kore-grip]').trigger('keydown', { key: 'ArrowDown' });
        await fin();
        expect(Object.keys(valor.value)).toEqual(['b', 'a']);
    });

    it('quitar la última deja una vacía', async () => {
        const { w, valor, pares } = montar({ a: '1' });
        await w.get('[data-kore-remove]').trigger('click');
        await fin();
        expect([valor.value, pares()]).toEqual([{}, [['', '']]]);
        expect(w.get('[data-kore-remove]').attributes('disabled')).toBeDefined();
    });

    it('pegar crea una fila por par, hasta el máximo, y solo en una fila vacía', async () => {
        const { pegar, valor, clave } = montar({}, { max: 2 });
        expect(await pegar(1, 'A=1\nB=2\nC=3')).toBe(true);
        expect(valor.value).toEqual({ A: '1', B: '2' });
        expect(document.activeElement).toBe(clave(2).element);
        expect(await pegar(1, 'Z=1')).toBe(false);
    });

    it('en <Form> de Inertia', async () => {
        const valor = ref<any>({ 'a.b': '1' });
        let form: any;
        const w = mount(defineComponent({ render: () => h(Form as any, { action: '/x', method: 'post' }, { default: (s: any) => ((form = s), h(KoreKeyValue as any, { name: 'meta', modelValue: valor.value, 'onUpdate:modelValue': (v: any) => (valor.value = v) })) }) }), { attachTo: document.body, global: { plugins: [createKoreUi()] } });
        await fin();
        expect(form.getData()).toEqual({ meta: { 'a.b': '1' } });
        for (const campos of [[], ['meta']]) {
            await w.get('input[aria-label="Valor 1"]').setValue('2');
            await fin();
            expect([form.isDirty, valor.value]).toEqual([true, { 'a.b': '2' }]);
            form.reset(...campos);
            await fin();
            expect(valor.value).toEqual({ 'a.b': '1' });
        }
    });

    it('SSR, solo lectura y deshabilitado', async () => {
        const { html } = await hidratar(KoreKeyValue as any, { name: 'm', label: 'M', modelValue: { a: '1' }, suggestions: ['a', 'b'], reorderable: true });
        expect(html).toContain('<datalist');
        for (const estado of ['disabled', 'readonly']) {
            const { w } = montar({ a: '1' }, { [estado]: true, reorderable: true });
            expect(w.findAll('button')).toHaveLength(0);
            const enviados = [...new FormData(Object.assign(document.createElement('form'), { innerHTML: w.html() }))].length;
            expect(enviados).toBe(estado === 'readonly' ? 1 : 0);
        }
    });
});

describe('KoreFloatLabel', () => {
    function flotar(campo: any, props: any, inicial: unknown = null, variant = 'over') {
        const valor = ref<any>(inicial);
        const w = mount(defineComponent({ render: () => h(KoreFloatLabel, { label: 'Nombre', variant: variant as any }, () => h(campo, { modelValue: valor.value, 'onUpdate:modelValue': (v: any) => (valor.value = v), ...props })) }), { attachTo: document.body, global: { plugins: [createKoreUi()] } });
        const etiqueta = () => w.get<HTMLLabelElement>('.kore-float-label > label');
        return { w, valor, etiqueta, arriba: () => etiqueta().classes().includes('-top-2.5') };
    }

    it('nombra al campo y sube con el foco o con valor', async () => {
        const { w, etiqueta, arriba, valor } = flotar(KoreInput, {});
        await nextTick();
        const input = w.get('input').element;
        expect(etiqueta().element.htmlFor).toBe(input.id);
        expect(arriba()).toBe(false);
        input.focus();
        await nextTick();
        expect(arriba()).toBe(true);
        input.blur();
        await nextTick();
        expect(arriba()).toBe(false);
        // Desde fuera, sin que el usuario toque nada.
        valor.value = 'Ana';
        await fin();
        expect(arriba()).toBe(true);
    });

    it('con select, fecha y textarea', async () => {
        for (const [campo, props, lleno] of [
            [KoreSelect, { options: { a: 'A' }, placeholder: 'Elige' }, 'a'],
            [KoreSelect, { options: { a: 'A' }, native: true }, 'a'],
            [KoreDatepicker, {}, '2026-03-05'],
            [KoreTextarea, {}, 'x'],
        ] as const) {
            const { arriba, valor, etiqueta, w } = flotar(campo, props);
            await fin();
            expect(arriba()).toBe(false);
            expect(w.find(`#${etiqueta().element.htmlFor}`).exists()).toBe(true);
            valor.value = lleno;
            await fin();
            expect(arriba()).toBe(true);
            w.unmount();
        }
    });

    it('en el servidor ya sale arriba si el campo trae valor', async () => {
        const con = (v: string) => hidratar(KoreFloatLabel, { label: 'Nombre' }, { default: () => [h(KoreInput, { modelValue: v })] });
        expect((await con('Ana')).html).toContain('-top-2.5');
        expect((await con('')).html).not.toContain('-top-2.5');
    });
});
