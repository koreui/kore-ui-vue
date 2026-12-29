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
import KoreCard from '../src/components/KoreCard.vue';
import KoreChart from '../src/components/KoreChart.vue';
import KoreCheckbox from '../src/components/KoreCheckbox.vue';
import KoreDataTable from '../src/components/KoreDataTable.vue';
import KoreBreadcrumbs from '../src/components/KoreBreadcrumbs.vue';
import KoreSpeedDial from '../src/components/KoreSpeedDial.vue';
import KoreCheckboxGroup from '../src/components/KoreCheckboxGroup.vue';
import KoreFloatLabel from '../src/components/KoreFloatLabel.vue';
import KoreKeyValue from '../src/components/KoreKeyValue.vue';
import KoreButton from '../src/components/KoreButton.vue';
import KoreRepeater from '../src/components/KoreRepeater.vue';
import KoreTooltip from '../src/components/KoreTooltip.vue';
import KoreInputOtp from '../src/components/KoreInputOtp.vue';
import KoreNumber from '../src/components/KoreNumber.vue';
import KoreOrderList from '../src/components/KoreOrderList.vue';
import KoreTransfer from '../src/components/KoreTransfer.vue';
import KoreTree from '../src/components/KoreTree.vue';
import { createKoreUi, KoreChartAxisX, KoreChartLine } from '../src';
import { markdownToHtml, htmlToMarkdown } from '../src/utils/markdown';
import { createNumberFormat, roundTo } from '../src/utils/number';
import { pageWindow } from '../src/utils/paginator';
import { matchesAccept } from '../src/utils/upload';
import { errorText, firstText } from '../src/utils/error-text';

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
        ['KoreDatepicker en la página', KoreDatepicker, { inline: true }, '2026-05-04'],
        ['KoreColorPicker en la página', KoreColorPicker, { inline: true }, '#ff0000'],
        ['KoreCheckboxGroup', KoreCheckboxGroup, { options: ['a', 'b'] }, ['a']],
        ['KoreTransfer', KoreTransfer, { items: ['a', 'b'] }, ['a']],
        ['KoreKeyValue', KoreKeyValue, {}, { a: '1' }],
        ['KoreRepeater', KoreRepeater, { fields: [{ key: 'a', label: 'A' }] }, [{ a: '1' }]],
    ] as const;
    /** Lo que hace el navegador al enviar: jsdom no enfoca el campo que falla. */
    const send = (form: HTMLFormElement): void => {
        if (!form.checkValidity()) form.querySelector<HTMLElement>('[data-kore-required]')!.focus();
    };

    it.each(FIELDS)('%s: vacío no deja enviar y lo dice; con valor, sí', async (_, component, props, value) => {
        const model = ref<unknown>(undefined);
        const form = inForm(() => h(component as never, { ...props, name: 'campo', label: 'Campo', required: true, modelValue: model.value }));

        expect(form.checkValidity()).toBe(false);
        await settle();
        // Con `checkValidity()` solo se pregunta: quien esté escribiendo en otro campo no pierde el foco.
        expect(document.activeElement).toBe(document.body);
        send(form);
        await settle();
        expect(form.querySelector('[role="alert"]')?.textContent?.trim()).toBe('Rellena este campo');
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

describe('un slot que llega con `v-if` cuenta desde el principio', () => {
    const live = (component: unknown, name: string, props: Record<string, unknown> = {}) => {
        const on = ref(false);
        mounted = mount(defineComponent({ render: () => h(component as never, props, on.value ? { [name]: () => 'SLOT' } : {}) }), { attachTo: document.body, global: { plugins: [createKoreUi()] } });
        const fresh = () => mount(component as never, { props: props as never, slots: { [name]: () => 'SLOT' }, attachTo: document.body, global: { plugins: [createKoreUi()] } });
        return { on, wrapper: mounted, fresh };
    };
    const clean = (html: string): string => html.replace(/v-\d+(-\d+)*/g, 'id').replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ').replace(/<([\w-]+)((?: [^<>]*)?)>/g, (_, tag, attrs) => `<${tag} ${[...attrs.matchAll(/[\w:-]+(?:="[^"]*")?/g)].map(String).sort().join(' ')}>`);

    it.each([
        ['KoreInput', KoreInput, 'suffix', { label: 'L' }],
        ['KoreInput', KoreInput, 'end', { label: 'L' }],
        ['KoreNumber', KoreNumber, 'prefix', { label: 'L', controls: false }],
        ['KoreCard', KoreCard, 'image', { title: 'T' }],
        ['KoreCard', KoreCard, 'header', { title: 'T', collapsible: true }],
        ['KoreCheckbox', KoreCheckbox, 'description', { label: 'L' }],
        ['KoreDataTable', KoreDataTable, 'detail', { columns: [{ key: 'a' }], rows: [{ id: 1, a: 1 }] }],
    ])('%s: `%s` puesto después queda igual que puesto al montar', async (_, component, name, props) => {
        const { on, wrapper, fresh } = live(component, name as string, props as never);
        on.value = true;
        await settle();
        const other = fresh();
        await settle();
        expect(clean(wrapper.html())).toBe(clean(other.html()));
        other.unmount();
    });
});

describe('props que no hacían nada', () => {
    const ITEMS = ['uno', 'dos'];

    it('`size` en KoreOrderList y KoreTransfer, y `selected` en su slot', () => {
        const classesOf = (component: unknown, size: string) => {
            const wrapper = mount(component as never, { props: { items: ITEMS, label: 'L', size } as never });
            const html = wrapper.html().replace(/v-\d+(-\d+)*/g, 'id');
            wrapper.unmount();
            return html;
        };
        for (const component of [KoreOrderList, KoreTransfer]) expect(classesOf(component, 'sm')).not.toBe(classesOf(component, 'lg'));

        const seen: unknown[] = [];
        mount(KoreTransfer as never, { props: { items: ITEMS, modelValue: ['dos'], label: 'L' } as never, slots: { item: (p: { selected: unknown }) => void seen.push(p.selected) } as never }).unmount();
        expect(seen).toEqual([false, true]);
    });

    it('`format` del eje X, con categorías y con fechas', async () => {
        for (const x of [['ene', 'feb'], ['2026-01-01', '2026-02-01']]) {
            const wrapper = mount(KoreChart, {
                props: { data: x.map((value, i) => ({ x: value, y: i + 1 })), x: 'x', ariaLabel: 'G' } as never,
                slots: { default: () => [h(KoreChartLine, { y: 'y' }), h(KoreChartAxisX, { format: (value: unknown) => `F${String(value).slice(0, 3)}` })] },
            });
            await settle();
            expect(wrapper.text()).toMatch(/F(ene|176)/);
            wrapper.unmount();
        }
    });

    it('`uppercase` de un código, ya montado', async () => {
        const otp = mount(KoreInputOtp, { props: { modelValue: 'ab12', length: 4, label: 'L' } });
        await otp.setProps({ uppercase: true });
        expect(otp.text() + (otp.find('input').element as HTMLInputElement).value).toContain('AB12');
        otp.unmount();
    });
});

describe('lo que responde el servidor', () => {
    it('una rama que no es una lista es un fallo, no una hoja', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        const failed = vi.fn();
        const tree = mount(KoreTree as never, { props: { nodes: [{ key: 'a', label: 'A' }], loadChildren: async () => ({ message: 'Server Error' }), label: 'T', onLoadError: failed } as never });
        await tree.find('[role="treeitem"] button, [role="treeitem"]').trigger('click');
        (tree.vm as unknown as { expandAll: () => void }).expandAll();
        await settle();
        await settle();
        expect(failed).toHaveBeenCalled();
        tree.unmount();
        log.mockRestore();
    });

    it('`errorText`: ni «Failed to fetch» ni «[object Object]»', () => {
        expect(errorText(new TypeError('Failed to fetch'), 'No se pudo')).toBe('No se pudo');
        expect(errorText(new Error('Ya existe'), 'No se pudo')).toBe('Ya existe');
        expect(firstText({ bolsa: { nombre: ['Falta el nombre'] } })).toBe('Falta el nombre');
    });

    it('un toast de una promesa cortada se va sin decir que ha fallado', async () => {
        const kore = createKoreUi();
        const cut = Promise.reject(new DOMException('', 'AbortError'));
        void kore.toast.promise(cut, { loading: 'Guardando', success: 'Hecho', error: 'No se guardó' }).catch(() => {});
        await settle();
        expect((kore.toast as unknown as { items: { type: string }[] }).items.some((t) => t.type === 'error')).toBe(false);
    });
});

describe('KoreDataTable', () => {
    it('marcar una fila no vuelve a pintar las demás', async () => {
        const painted = vi.fn((p: { row: { id: number } }) => `f${p.row.id}`);
        const wrapper = mount(KoreDataTable as never, {
            props: { columns: [{ key: 'a' }], rows: Array.from({ length: 20 }, (_, i) => ({ id: i, a: i })), selectable: true, paginated: false } as never,
            slots: { 'cell-a': painted } as never,
            global: { plugins: [createKoreUi()] },
            attachTo: document.body,
        });
        await settle();
        painted.mockClear();
        await wrapper.findAll('tbody input[type="checkbox"]')[3]!.trigger('click');
        await settle();
        expect((wrapper.findAll('tbody input[type="checkbox"]')[3]!.element as HTMLInputElement).checked).toBe(true);
        expect(painted.mock.calls.length).toBeLessThanOrEqual(1);
        wrapper.unmount();
    });

    it('dos celdas guardadas seguidas van de una en una', async () => {
        const order: string[] = [];
        const finish: (() => void)[] = [];
        const wrapper = mount(KoreDataTable as never, {
            props: {
                columns: [{ key: 'si', type: 'boolean', editable: true }], rows: [{ id: 1, si: false }, { id: 2, si: false }],
                saveCell: (row: { id: number }) => new Promise<void>((resolve) => { order.push(`sale ${row.id}`); finish.push(resolve); }),
            } as never,
            global: { plugins: [createKoreUi()] },
        });
        const switches = wrapper.findAll('[role="switch"]');
        await switches[0]!.trigger('click');
        await switches[1]!.trigger('click');
        await settle();
        expect(order).toEqual(['sale 1']);
        finish[0]!();
        await settle();
        expect(order).toEqual(['sale 1', 'sale 2']);
        finish[1]!();
        wrapper.unmount();
    });
});

describe('lo que rompía el arreglo de `required`', () => {
    it('la etiqueta flotante y la ayuda van al control, no a la casilla que frena', async () => {
        for (const wrap of [KoreFloatLabel, KoreTooltip]) {
            const form = inForm(() => h(wrap as never, { label: 'F', text: 'Ayuda' }, () => h(KoreSelect, { required: true, options: ['a'], name: 's' })));
            await settle();
            const guard = form.querySelector('[data-kore-required]')!;
            expect(guard.id).toBe('');
            expect(guard.hasAttribute('aria-describedby')).toBe(false);
            mounted!.unmount();
        }
    });

    it('KoreUpload: cuenta lo que se envía, no lo que se ve', async () => {
        const form = inForm(() => h(KoreUpload, { name: 'f', label: 'F', required: true, upload: async () => 1, modelValue: 'ruta/foto.jpg' }));
        expect(form.checkValidity()).toBe(true);
    });
});

describe('lo que arreglos anteriores no tenían sujeto', () => {
    it('la casilla que frena no se anuncia, no se envía y vale fuera del formulario', () => {
        const form = inForm(() => h(KoreSelect, { name: 's', label: 'S', required: true, options: ['a'], form: 'otro' } as never));
        const guard = form.querySelector('[data-kore-required]')!;
        expect([guard.getAttribute('aria-hidden'), guard.getAttribute('name'), guard.getAttribute('form'), guard.getAttribute('tabindex')]).toEqual(['true', null, 'otro', '-1']);
    });

    it('reiniciar quita el aviso', async () => {
        const form = inForm(() => h(KoreSelect, { name: 's', label: 'S', required: true, options: ['a'] }));
        form.checkValidity();
        await settle();
        expect(form.querySelector('[role="alert"]')).not.toBeNull();
        form.reset();
        await settle();
        expect(form.querySelector('[role="alert"]')).toBeNull();
    });

    it('un archivo fijo o un select nativo no llevan la casilla', () => {
        for (const props of [{ component: KoreUpload, static: true }, { component: KoreSelect, native: true, options: ['a'] }]) {
            const { component, ...rest } = props;
            const form = inForm(() => h(component as never, { name: 's', label: 'S', required: true, ...rest }));
            expect(form.querySelector('[data-kore-required]')).toBeNull();
            mounted!.unmount();
        }
    });

    it('las migas y el menú flotante no enlazan `javascript:`', () => {
        const items = [{ label: 'Mala', href: 'javascript:alert(1)' }, { label: 'Buena', href: '/a' }, { label: 'Fin' }];
        for (const component of [KoreBreadcrumbs, KoreSpeedDial]) {
            const wrapper = mount(component as never, { props: { items, ariaLabel: 'M', label: 'M' } as never, attachTo: document.body });
            expect(document.body.innerHTML).not.toContain('javascript:');
            wrapper.unmount();
        }
    });
});

describe('cálculo', () => {
    it('un salto U+2028 no cuelga ni deshace el markdown', () => {
        expect(markdownToHtml('> a\u2028')).toContain('<blockquote>');
        expect(markdownToHtml('- uno\u2028dos')).toContain('<ul>');
        expect(markdownToHtml('- > a\u2029')).toContain('<blockquote>');
    });

    it('sin decimales, «12.500» son doce mil quinientos en español', () => {
        const parse = (locale: string, precision: number) => createNumberFormat({ locale, precision, grouping: true }).parse('12.500');
        expect([parse('es', 0), parse('es-CL', 0), parse('es', 2), parse('en', 2)]).toEqual([12500, 12500, 12500, 12.5]);
        expect(roundTo(12345678901234567890, 2)).toBe(12345678901234567890);
    });

    it('`*/*` lo admite todo, y una página que ya no existe no inventa otra', () => {
        expect(matchesAccept({ name: 'a.pdf', type: 'application/pdf' }, '*/*')).toBe(true);
        expect([pageWindow(5, 1, 2), pageWindow(5, 2, 2)]).toEqual([[1], [1, 2]]);
    });

    it('una dirección con una entidad escrita no se vuelve otra', () => {
        const url = 'https://a.mx/?q=&amp;#106;&amp;b=1';
        expect(htmlToMarkdown(markdownToHtml(htmlToMarkdown(`<a href="${url}">x</a>`)))).toBe(htmlToMarkdown(`<a href="${url}">x</a>`));
        expect(htmlToMarkdown('<code>&copy; a&ntilde;o &Aacute;</code>')).toBe('`© año Á`');
    });

    it('un enlace con `javascript:` no se pinta', () => {
        const link = (href: string) => mount(KoreButton, { props: { href, label: 'x' } }).attributes('href');
        expect([link('java\nscript:alert(1)'), link('/a'), link('mailto:a@b.mx')]).toEqual([undefined, '/a', 'mailto:a@b.mx']);
    });
});
