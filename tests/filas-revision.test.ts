/** Casos de la revisión de filas, pares y etiqueta flotante. */
import { Form, useForm } from '@inertiajs/vue3';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineAsyncComponent, defineComponent, h, nextTick, reactive, ref, watch } from 'vue';
import {
    createKoreUi, KoreColorPicker, KoreFloatLabel, KoreInput, KoreInputOtp, KoreKeyValue, KoreRepeater, KoreSelect, KoreTagInput, provideKoreErrors,
} from '../src';

afterEach(() => (document.body.innerHTML = ''));

const CAMPOS = [{ key: 'p', label: 'P' }];
const espera = (ms = 10) => new Promise((r) => setTimeout(r, ms));
const pintar = (render: () => any, setup: () => void = () => {}) =>
    mount(defineComponent({ setup() { setup(); return render; } }), { attachTo: document.body, global: { plugins: [createKoreUi()] } });

function campo(C: any, props: any, inicial: any, recibe?: (v: any, x: any) => void, slots: any = {}, setup?: () => void) {
    const v = ref<any>(inicial);
    const extra = ref<any>(props);
    const emitidos: any[] = [];
    const r = ref<any>();
    const w = pintar(() => h(C, { ref: r, name: 'l', label: 'F', ...extra.value, modelValue: v.value, 'onUpdate:modelValue': (x: any) => {
        emitidos.push(x);
        if (recibe) recibe(v, x); else v.value = x;
    } }, slots), setup);
    return { v, extra, emitidos, r, w };
}
const boton = (w: any, texto: string) => w.findAll('button').find((b: any) => b.text() === texto || b.attributes('aria-label') === texto)!;
const anidado = (min?: number) => campo(KoreRepeater, { min, addLabel: 'Fuera' }, [{ s: [{ x: '1' }] }, { s: [{ x: '2' }, { x: '3' }] }], undefined, {
    row: ({ row, name }: any) => h(KoreRepeater as any, { name: name('s'), addLabel: 'Dentro', fields: [{ key: 'x' }], modelValue: row.s, 'onUpdate:modelValue': (x: any) => (row.s = x) }),
});
const deFuera = (w: any, selector: string) => w.findAll(selector).filter((b: any) => b.element.closest('[data-kore-rows]') === w.get('[data-kore-rows]').element);
const errores = (w: any) => w.findAll('[role="listitem"]').map((f: any) => `${f.get('input:not([type=hidden])').element.value}:${f.find('p').exists() ? f.get('p').text() : '-'}`);

describe('filas', () => {
    it('un cambio que la fila hace justo después de otro no se pierde', async () => {
        for (const pausa of [() => null, () => nextTick(), () => Promise.resolve()]) {
            const Fila = defineComponent({
                props: ['row'],
                setup(p: any) {
                    watch(() => p.row.p, async () => { await pausa(); p.row.precio = 99; });
                    return () => h(KoreInput, { modelValue: p.row.p, 'onUpdate:modelValue': (x: any) => (p.row.p = x) });
                },
            });
            const { v, w } = campo(KoreRepeater, {}, [{ p: '', precio: 0 }], undefined, { row: ({ row }: any) => h(Fila, { row }) });
            await w.get('input[type=text]').setValue('abc');
            await espera();
            expect(v.value).toEqual([{ p: 'abc', precio: 99 }]);
            w.unmount();
        }
    });

    it('un padre lento y filas nuevas con un id distinto cada vez: una sola emisión', async () => {
        let k = 0;
        const { emitidos, v } = campo(KoreRepeater, { fields: CAMPOS, min: 1, newRow: () => ({ id: ++k, p: '' }) }, [], () => {});
        await espera();
        expect(emitidos).toEqual([[{ id: 1, p: '' }]]);
        v.value = emitidos[0];
        await espera();
        v.value = [];
        await espera();
        expect(emitidos.at(-1)).toEqual([{ id: 2, p: '' }]);
        expect(emitidos).toHaveLength(2);
    });

    it('un cambio rechazado no se vuelve a emitir como si fuera otro', async () => {
        const { emitidos, w } = campo(KoreRepeater, { fields: CAMPOS, min: 2 }, [{ p: 'a' }], () => {});
        await espera();
        const antes = emitidos.length;
        await w.get('input[name="l.0.p"]').setValue('b');
        await espera();
        expect(emitidos.slice(antes)).toEqual([[{ p: 'b' }, { p: '' }]]);
    });

    it('un padre que copia instancias de clase no entra en bucle', async () => {
        class Dinero { constructor(public n: number) {} }
        const { emitidos, w } = campo(KoreRepeater, { fields: CAMPOS }, [{ p: 'a', d: new Dinero(1) }], (v, x) => (v.value = x.map((f: any) => ({ ...f, d: new Dinero(f.d.n) }))));
        await w.get('input[name="l.0.p"]').setValue('b');
        await espera();
        expect(emitidos.length).toBeLessThan(3);
    });

    it('anidadas: al quitar una de fuera, el foco va al botón de fuera', async () => {
        const { w, v } = anidado();
        const quitar = deFuera(w, '[data-kore-remove]')[0];
        quitar.element.focus();
        await quitar.trigger('click');
        await espera();
        expect(document.activeElement).toBe(deFuera(w, '[data-kore-remove]')[0].element);
        expect(v.value).toEqual([{ s: [{ x: '2' }, { x: '3' }] }]);
    });

    it('anidadas y con el mínimo alcanzado: al de añadir de fuera', async () => {
        const { w } = anidado(1);
        const quitar = deFuera(w, '[data-kore-remove]')[0];
        quitar.element.focus();
        await quitar.trigger('click');
        await espera();
        expect(document.activeElement?.textContent?.trim()).toBe('Fuera');
    });

    it('un objeto de PHP o una fila nula no rompen, y no se emite nada al montar', async () => {
        for (const [inicial, textos] of [[{ 1: { p: 'a' } }, ['a']], ['', []], [[null, { p: 'b' }], ['', 'b']]] as const) {
            const { w, emitidos } = campo(KoreRepeater, { fields: CAMPOS }, inicial);
            await espera();
            expect(w.findAll<HTMLInputElement>('input[type=text]').map((i) => i.element.value)).toEqual(textos);
            expect(emitidos).toEqual([]);
            w.unmount();
        }
    });

    it('quitar dos seguidas cambia el texto del anuncio', async () => {
        const { w } = campo(KoreRepeater, { fields: CAMPOS }, [{ p: 'a' }, { p: 'b' }, { p: 'c' }]);
        const leer = () => w.get('p[role=status]').element.textContent;
        await boton(w, 'Eliminar fila 1').trigger('click');
        await espera();
        const primero = leer();
        await boton(w, 'Eliminar fila 1').trigger('click');
        await espera();
        expect(leer()).not.toBe(primero);
    });

    it('mover con un botón propio conserva el foco', async () => {
        const { w } = campo(KoreRepeater, { fields: CAMPOS }, [{ p: 'a' }, { p: 'b' }, { p: 'c' }], undefined, {
            actions: ({ index, move }: any) => h('button', { type: 'button', class: 'sube', onClick: () => move(index - 1) }, 'Sube'),
        });
        const sube = w.findAll<HTMLElement>('.sube')[2]!.element;
        sube.focus();
        sube.click();
        await espera();
        expect(document.activeElement).toBe(sube);
        expect(w.findAll('.sube')[1]!.element).toBe(sube);
    });

    it('duplicateRow decide la copia, y el slot de la fila puede añadir otra', async () => {
        const { r, v, w } = campo(KoreRepeater, { newRow: { id: null, p: '' }, duplicateRow: (f: any) => ({ ...f, id: null }) }, [{ id: 7, p: 'a' }], undefined, {
            row: ({ row, add }: any) => h('b', { onClick: () => { row.p = 'z'; add({ p: 'nueva' }); } }, row.p),
        });
        await r.value.duplicate(0);
        expect(v.value).toEqual([{ id: 7, p: 'a' }, { id: null, p: 'a' }]);
        await w.get('b').trigger('click');
        await espera();
        expect(v.value).toEqual([{ id: 7, p: 'z' }, { id: null, p: 'a' }, { id: null, p: 'nueva' }]);
    });

    it('lo que no tiene campo también se envía; con form="id", todo al formulario de fuera', async () => {
        const form = document.createElement('form');
        form.id = 'ext';
        document.body.append(form);
        const { w } = campo(KoreRepeater, { form: 'ext', fields: CAMPOS }, [{ id: 7, p: 'a', nada: null }]);
        expect([...new FormData(form)]).toEqual([['l.0.id', '7'], ['l.0.p', 'a']]);
        w.unmount();
        const pares = campo(KoreKeyValue, { form: 'ext' }, { a: '1' });
        await pares.w.get('[aria-label="Valor 1"]').setValue('2');
        form.reset();
        await espera();
        expect(pares.v.value).toEqual({ a: '1' });
    });

    it('KoreRepeaterField[] vale con un v-model tipado', () => {
        const campos: import('../src').KoreRepeaterField[] = [{ key: 'p' }];
        const { w } = campo(KoreRepeater, { fields: campos }, [{ p: 'a' }]);
        expect(w.findAll('[role=listitem]')).toHaveLength(1);
    });
});

describe('errores por fila', () => {
    const conErrores = (C: any, props: any, inicial: any, bolsa: any) => campo(C, props, inicial, undefined, {}, () => provideKoreErrors(bolsa));

    it('siguen a su fila al quitar, mover y borrar otro error; los nuevos van por posición', async () => {
        const bolsa = ref<any>({ 'l.1.p': 'mal', otro: 'x' });
        const { w, r } = conErrores(KoreRepeater, { fields: CAMPOS }, [{ p: 'a' }, { p: 'b' }, { p: 'c' }], bolsa);
        expect(errores(w)).toEqual(['a:-', 'b:mal', 'c:-']);
        await r.value.move(1, 2);
        await nextTick();
        expect(errores(w)).toEqual(['a:-', 'c:-', 'b:mal']);
        bolsa.value = { 'l.1.p': 'mal' };
        await r.value.remove(0);
        await nextTick();
        expect(errores(w)).toEqual(['c:-', 'b:mal']);
        // Así los cambia useForm al volver a enviar.
        bolsa.value = {};
        bolsa.value = { 'l.0.p': 'peor' };
        await nextTick();
        expect(errores(w)).toEqual(['c:peor', 'b:-']);
    });

    it('con useForm, el mismo error en la misma posición es de la fila que hay ahora', async () => {
        let form: any;
        const w = pintar(() => h(KoreRepeater as any, { ref: 'r', name: 'l', fields: CAMPOS, modelValue: form.l, 'onUpdate:modelValue': (x: any) => (form.l = x) }), () => {
            form = useForm({ l: [{ p: 'a' }, { p: 'b' }] });
            provideKoreErrors(() => form.errors);
        });
        form.setError({ 'l.0.p': 'mal' });
        await (w.vm.$refs.r as any).move(0, 1);
        await nextTick();
        expect(errores(w)).toEqual(['b:-', 'a:mal']);
        form.clearErrors().setError({ 'l.0.p': 'mal' });
        await nextTick();
        expect(errores(w)).toEqual(['b:mal', 'a:-']);
    });

    it('en los pares, por lista y por clave numérica', async () => {
        const lista = conErrores(KoreKeyValue, { format: 'list' }, [{ key: 'a', value: '1' }, { key: 'b', value: 'x' }, { key: 'c', value: '3' }], { 'l.1.value': 'mal' });
        await boton(lista.w, 'Eliminar fila 1').trigger('click');
        await espera();
        expect(errores(lista.w)).toEqual(['b:mal', 'c:-']);
        lista.w.unmount();
        const mapa = conErrores(KoreKeyValue, {}, { 10: 'x', b: 'y' }, { 'l.10': 'mal' });
        expect(mapa.w.text().match(/mal/g)).toHaveLength(1);
        expect(mapa.w.findAll('[aria-invalid=true]')).toHaveLength(1);
    });
});

describe('pares', () => {
    it('format="list" conserva lo demás que lleve cada par', async () => {
        const { v, w } = campo(KoreKeyValue, { format: 'list' }, [{ id: 1, key: 'a', value: '1' }]);
        await w.get('[aria-label="Valor 1"]').setValue('z');
        await espera();
        expect(v.value).toEqual([{ id: 1, key: 'a', value: 'z' }]);
    });

    it('un base64 en el campo del valor es un valor', async () => {
        const { w } = campo(KoreKeyValue, {}, {});
        const evento = Object.assign(new Event('paste', { bubbles: true, cancelable: true }), { clipboardData: { getData: () => 'dGVzdA==' } });
        w.get('[aria-label="Valor 1"]').element.dispatchEvent(evento);
        expect(evento.defaultPrevented).toBe(false);
    });

    it('un [] de PHP sigue siendo [] al vaciarlo', async () => {
        const { v, w } = campo(KoreKeyValue, {}, []);
        await w.get('[aria-label="Clave 1"]').setValue('z');
        await espera();
        expect(v.value).toEqual({ z: '' });
        await w.get('[aria-label="Clave 1"]').setValue('');
        await espera();
        expect(v.value).toEqual([]);
    });

    it('cambiar format convierte el v-model', async () => {
        const { v, extra } = campo(KoreKeyValue, {}, { a: '1' });
        extra.value = { format: 'list' };
        await espera();
        expect(v.value).toEqual([{ key: 'a', value: '1' }]);
    });
});

it('<Form>: el reinicio de una lista apaga isDirty, y setDefaults cambia a qué se vuelve', async () => {
    const v = ref<any>([{ p: 'a' }]);
    const lista = ref<any>();
    let form: any;
    const w = pintar(() => h(Form as any, { action: '/x', method: 'post' }, { default: (s: any) => {
        form = s;
        return h(KoreRepeater as any, { ref: lista, name: 'l', fields: CAMPOS, modelValue: v.value, 'onUpdate:modelValue': (x: any) => (v.value = x) });
    } }));
    await boton(w, 'Añadir').trigger('click');
    await espera();
    expect(form.isDirty).toBe(true);
    form.reset('l');
    await espera();
    expect(v.value).toEqual([{ p: 'a' }]);
    expect(form.isDirty).toBe(false);

    await w.get('input[name="l.0.p"]').setValue('guardado');
    await espera();
    form.defaults();
    lista.value.setDefaults();
    await w.get('input[name="l.0.p"]').setValue('otro');
    await espera();
    form.reset();
    await espera();
    expect(v.value).toEqual([{ p: 'guardado' }]);
    expect(form.isDirty).toBe(false);
});

describe('etiqueta flotante', () => {
    const arriba = (w: any) => w.get('.kore-float-label > label').classes().includes('text-kore-primary-text');
    const conCampo = (campoDentro: () => any, props = {}) => pintar(() => h(KoreFloatLabel, { label: 'E', ...props }, { default: campoDentro }));

    it('sube con lo que enseña el campo aunque el valor esté vacío', async () => {
        for (const [nombre, dentro, sube] of [
            ['select nativo con texto', () => h(KoreSelect as any, { native: true, placeholder: 'Elige', options: ['a'], modelValue: null }), true],
            ['select nativo sin texto', () => h('select', [h('option', { value: '' })]), false],
            ['código', () => h(KoreInputOtp as any, { modelValue: '' }), true],
            ['color', () => h(KoreColorPicker as any, { modelValue: null }), true],
            ['etiquetas', () => h(KoreTagInput as any, { modelValue: ['a'] }), true],
            ['sin etiquetas', () => h(KoreTagInput as any, { modelValue: [] }), false],
        ] as const) {
            const w = conCampo(dentro);
            await nextTick();
            expect(arriba(w), nombre).toBe(sube);
            w.unmount();
        }
    });

    it('se entera de un valor puesto por código y del reinicio del formulario', async () => {
        const w = pintar(() => h('form', [h(KoreFloatLabel, { label: 'E' }, { default: () => h('input') })]));
        const input = w.get('input').element as HTMLInputElement;
        input.value = 'ana';
        await espera();
        expect(arriba(w)).toBe(true);
        (w.get('form').element as HTMLFormElement).reset();
        await espera();
        expect(arriba(w)).toBe(false);
    });

    it('un campo que cambia por dentro o que se carga más tarde', async () => {
        const dentro = reactive({ v: '' });
        const Propio = defineComponent({ setup: () => () => h(KoreInput, { modelValue: dentro.v }) });
        const w = conCampo(() => h(Propio));
        dentro.v = 'x';
        await espera();
        expect(arriba(w)).toBe(true);
        w.unmount();
        const Tarde = defineAsyncComponent(async () => (await espera(5), Propio));
        const t = conCampo(() => h(Tarde));
        await espera(30);
        expect(t.get('.kore-float-label > label').attributes('for')).toBe(t.get('input').attributes('id'));
    });
});
