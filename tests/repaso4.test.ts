/** Cuarto repaso: lo que se encontró, con la prueba que lo deja cerrado. */
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import KoreColorPicker from '../src/components/KoreColorPicker.vue';
import KoreDatepicker from '../src/components/KoreDatepicker.vue';
import KoreEditor from '../src/components/KoreEditor.vue';
import KoreInput from '../src/components/KoreInput.vue';
import KoreRating from '../src/components/KoreRating.vue';
import KoreSelect from '../src/components/KoreSelect.vue';
import KoreTab from '../src/components/KoreTab.vue';
import KoreTabItem from '../src/components/KoreTabItem.vue';
import KoreTagInput from '../src/components/KoreTagInput.vue';
import KoreTimePicker from '../src/components/KoreTimePicker.vue';
import KoreUpload from '../src/components/KoreUpload.vue';

let mounted: VueWrapper | null = null;
const inForm = (content: () => unknown): HTMLFormElement => {
    mounted = mount(defineComponent({ render: () => h('form', content() as never) }), { attachTo: document.body });
    return mounted.element as HTMLFormElement;
};
afterEach(() => {
    mounted?.unmount();
    mounted = null;
});
const settle = async (): Promise<void> => {
    await nextTick();
    await new Promise((r) => requestAnimationFrame(r));
    await nextTick();
};

describe('`required` frena el envío también en los campos que no son un input', () => {
    const FIELDS = [
        ['KoreSelect', KoreSelect, { options: ['a', 'b'] }, 'a'],
        ['KoreSelect múltiple', KoreSelect, { options: ['a', 'b'], multiple: true }, ['a']],
        ['KoreDatepicker', KoreDatepicker, {}, '2026-05-04'],
        ['KoreTimePicker', KoreTimePicker, {}, '10:30'],
        ['KoreColorPicker', KoreColorPicker, {}, '#ff0000'],
        ['KoreEditor', KoreEditor, {}, '<p>hola</p>'],
        ['KoreTagInput', KoreTagInput, {}, ['a']],
        ['KoreRating', KoreRating, {}, 3],
    ] as const;

    it.each(FIELDS)('%s: vacío no deja enviar y lo dice; con valor, sí', async (_, component, props, value) => {
        const model = ref<unknown>(undefined);
        const form = inForm(() => h(component as never, { ...props, name: 'campo', label: 'Campo', required: true, modelValue: model.value }));

        expect(form.checkValidity()).toBe(false);
        await settle();
        expect(form.querySelector('[role="alert"]')?.textContent?.trim()).toBeTruthy();
        expect(form.contains(document.activeElement)).toBe(true);
        expect((document.activeElement as HTMLElement).dataset.koreRequired).toBeUndefined();
        // El que frena no se envía.
        expect([...new FormData(form).keys()].filter((k) => !k.startsWith('campo'))).toEqual([]);

        model.value = value;
        await settle();
        expect(form.checkValidity()).toBe(true);
        expect(form.querySelector('[role="alert"]')).toBeNull();
    });

    it.each(FIELDS)('%s: de solo lectura, desactivado o sin `required` no estorba', (_, component, props) => {
        for (const extra of [{ readonly: true, required: true }, { disabled: true, required: true }, {}]) {
            const form = inForm(() => h(component as never, { ...props, name: 'campo', label: 'Campo', ...extra }));
            expect(form.checkValidity()).toBe(true);
            mounted!.unmount();
        }
    });

    it('KoreUpload: cuentan los que ya había', () => {
        expect(inForm(() => h(KoreUpload, { name: 'f', label: 'F', required: true })).checkValidity()).toBe(false);
        mounted!.unmount();
        expect(inForm(() => h(KoreUpload, { name: 'f', label: 'F', required: true, existing: [{ name: 'a.pdf', url: '/a.pdf' }] })).checkValidity()).toBe(true);
    });

    it('el foco va al primero que falla, no al último', async () => {
        const form = inForm(() => [h(KoreInput, { name: 'a', label: 'A', required: true }), h(KoreSelect, { name: 'b', label: 'B', required: true, options: ['x'] })]);
        form.querySelector('input')!.focus();
        form.reportValidity();
        await settle();
        expect(document.activeElement).toBe(form.querySelector('input'));
    });

    it('en una pestaña cerrada, la abre', async () => {
        const form = inForm(() =>
            h(KoreTab, { label: 'T' }, () => [
                h(KoreTabItem, { id: 'uno', label: 'Uno' }, () => 'nada'),
                h(KoreTabItem, { id: 'dos', label: 'Dos' }, () => h(KoreSelect, { name: 'b', label: 'B', required: true, options: ['x'] })),
            ]),
        );
        form.checkValidity();
        await settle();
        await settle();
        expect(form.querySelectorAll('[role="tab"]')[1]!.getAttribute('aria-selected')).toBe('true');
        expect(document.activeElement?.getAttribute('role')).toBe('combobox');
    });

    it('con `:show-error="false"` lo dice el navegador', () => {
        const form = inForm(() => h(KoreSelect, { name: 'b', label: 'B', required: true, options: ['x'], showError: false }));
        const invalid = vi.fn((e: Event) => e.defaultPrevented);
        form.querySelector('[data-kore-required]')!.addEventListener('invalid', invalid);
        form.checkValidity();
        expect(invalid).toHaveReturnedWith(false);
    });
});
