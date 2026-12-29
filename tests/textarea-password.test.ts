import { describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import { KorePassword, KoreTextarea } from '../src';
import { passwordLevel } from '../src/composables/password';
import { hidratar, montar } from './helpers';

describe('KoreTextarea', () => {
    it('filas de la configuración, y las que se le digan', () => {
        const filas = (props: object, kore = {}) => montar(KoreTextarea, { props: { ...props }, kore }).wrapper.get('textarea').attributes('rows');
        expect([filas({}), filas({ rows: 2 }), filas({}, { form: { textarea: { rows: 7 } } })]).toEqual(['4', '2', '7']);
    });

    it('v-model, con .trim, y composición de teclado', async () => {
        const { wrapper } = montar(KoreTextarea, { props: { modelValue: 'a', modelModifiers: { trim: true } } });
        const area = wrapper.get('textarea');
        area.element.value = ' hola ';
        await area.trigger('input', { isComposing: true });
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        await area.trigger('compositionend');
        expect(wrapper.emitted('update:modelValue')).toEqual([['hola']]);
        await wrapper.setProps({ modelValue: 'otro' });
        expect(area.element.value).toBe('otro');
    });

    it('con contador, la ayuda sigue describiendo el campo', async () => {
        const { wrapper } = montar(KoreTextarea, { props: { modelValue: 'añ👍', maxLength: 280, hint: 'Corto' } });
        expect(wrapper.get('[data-kore-counter]').text()).toBe('4/2804 de 280 caracteres');
        expect(wrapper.get('textarea').attributes('maxlength')).toBe('280');
        expect(wrapper.get(`#${wrapper.get('textarea').attributes('aria-describedby')}`).text()).toBe('Corto');
        expect(wrapper.findAll('p').filter((p) => p.text() === 'Corto')).toHaveLength(1);
        await wrapper.setProps({ error: 'Falta' });
        expect(wrapper.text()).not.toContain('Corto');
        expect(wrapper.find('[data-kore-counter]').exists()).toBe(true);
    });

    it('autoResize copia el texto, y maxRows le pone tope', () => {
        const { wrapper } = montar(KoreTextarea, { props: { modelValue: 'a\nb\n', autoResize: true, maxRows: 5, class: 'font-mono' } });
        const copia = wrapper.get('[data-kore-mirror]');
        expect(copia.element.textContent).toBe('a\nb\n\u200b');
        expect(copia.classes()).toContain('font-mono');
        expect(copia.attributes('aria-hidden')).toBe('true');
        expect(montar(KoreTextarea).wrapper.find('[data-kore-mirror]').exists()).toBe(false);
    });

    it('el servidor manda el texto dentro, y se hidrata sin avisos', async () => {
        const { html } = await hidratar(KoreTextarea, { modelValue: 'línea <b>\ndos', label: 'Notas', autoResize: true, maxLength: 50 });
        expect(html).toMatch(/<textarea[^>]*>línea &lt;b&gt;\ndos<\/textarea>/);
    });
});

describe('KorePassword', () => {
    const nivel = (w: ReturnType<typeof montar>['wrapper']) => w.findAll('[role=status]')[1]!;

    it('el ojo cambia el tipo y dice lo que va a hacer', async () => {
        const { wrapper } = montar(KorePassword, { props: { modelValue: 'x', label: 'Clave' } });
        const boton = wrapper.get('button');
        expect([wrapper.get('input').attributes('type'), boton.attributes('aria-label')]).toEqual(['password', 'Mostrar la contraseña']);
        await boton.trigger('click');
        expect([wrapper.get('input').attributes('type'), boton.attributes('aria-label')]).toEqual(['text', 'Ocultar la contraseña']);
        expect(montar(KorePassword, { props: { toggleable: false } }).wrapper.find('button').exists()).toBe(false);
        expect(montar(KorePassword, { kore: { form: { password: { toggleable: false } } } }).wrapper.find('button').exists()).toBe(false);
    });

    it('autocomplete según sea para entrar o para crear, y se puede cambiar', () => {
        const auto = (props: object) => montar(KorePassword, { props: { ...props } }).wrapper.get('input').attributes('autocomplete');
        expect([auto({}), auto({ strength: true }), auto({ autocomplete: 'off' })]).toEqual(['current-password', 'new-password', 'off']);
    });

    it('el medidor sale al escribir y puntúa por reglas cumplidas', async () => {
        const { wrapper } = montar(KorePassword, { props: { modelValue: '', strength: true } });
        expect(wrapper.find('[data-kore-strength]').exists()).toBe(false);
        for (const [texto, esperado] of [['a', 'Débil'], ['aB', 'Regular'], ['aB1', 'Buena'], ['aB1!', 'Fuerte'], ['aB1!aaaa', 'Fuerte']]) {
            await wrapper.setProps({ modelValue: texto });
            expect(nivel(wrapper).text()).toContain(esperado);
        }
        expect((wrapper.vm as any).valid).toBe(true);
    });

    it('«ñ» y «Á» son letras, no símbolos', () => {
        const { wrapper } = montar(KorePassword, { props: { modelValue: 'ñÁ', strength: true } });
        expect(wrapper.findAll('li').map((li) => li.text().endsWith('cumplida'))).toEqual([false, true, true, false, false]);
    });

    it('las reglas describen el campo, junto al error', async () => {
        const { wrapper } = montar(KorePassword, { props: { modelValue: 'a', strength: true, minLength: 12, error: 'Muy corta' } });
        const textos = wrapper.get('input').attributes('aria-describedby')!.split(' ').map((id) => wrapper.get(`#${id}`).text());
        expect(textos[0]).toContain('Al menos 12 caracteres');
        expect(textos[1]).toBe('Muy corta');
        await wrapper.setProps({ showRules: false });
        expect(wrapper.find('ul').exists()).toBe(false);
        expect(nivel(wrapper).exists()).toBe(true);
    });

    it('reglas propias', () => {
        const rules = [{ id: 'k', label: 'Empieza por K', test: (v: string) => v.startsWith('K') }];
        const { wrapper } = montar(KorePassword, { props: { modelValue: 'K', strength: true, rules } });
        expect(wrapper.findAll('li')).toHaveLength(1);
        expect(nivel(wrapper).text()).toContain('Fuerte');
        expect([0, 1, 2, 3].map((n) => passwordLevel(n, 3))).toEqual([0, 2, 3, 4]);
    });

    it('avisa de Bloq Mayús mientras se está en el campo', async () => {
        const { wrapper } = montar(KorePassword, { props: { modelValue: '' } });
        const input = wrapper.get('input');
        input.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'A', modifierCapsLock: true }));
        await nextTick();
        expect(wrapper.text()).toContain('Bloq Mayús está activado');
        await input.trigger('blur');
        expect(wrapper.text()).not.toContain('Bloq Mayús');
    });

    it('se hidrata sin avisos', async () => {
        const { html } = await hidratar(KorePassword, { modelValue: 'aB1', strength: true, label: 'Clave' });
        expect(html).toContain('type="password"');
    });
});
