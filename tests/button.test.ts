import { Check } from '@lucide/vue';
import { Link, router } from '@inertiajs/vue3';
import { flushPromises, mount } from '@vue/test-utils';
import { h } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { createKoreUi, KoreButton } from '../src';
import { hidratar, montar } from './helpers';

describe('KoreButton', () => {
    it('es un <button type="button"> con la variante y el color de fábrica', () => {
        const { wrapper } = montar(KoreButton, { props: { label: 'Guardar' } });

        expect(wrapper.element.tagName).toBe('BUTTON');
        expect(wrapper.attributes('type')).toBe('button');
        expect(wrapper.text()).toBe('Guardar');
        expect(wrapper.classes()).toContain('bg-kore-primary');
    });

    it('toma tamaño, variante y color de createKoreUi, y la prop manda', () => {
        const kore = { ui: { size: 'lg', button: { variant: 'soft', color: 'info' } } } as const;

        expect(montar(KoreButton, { props: { label: 'x' }, kore }).wrapper.classes()).toEqual(
            expect.arrayContaining(['text-base', 'bg-kore-info/10']),
        );
        expect(montar(KoreButton, { props: { label: 'x', size: 'sm' }, kore }).wrapper.classes()).toContain('text-xs');
    });

    it('con href es un enlace, y deshabilitado sale del tabulador', () => {
        const { wrapper } = montar(KoreButton, { props: { label: 'Ir', href: '/x', disabled: true } });

        expect(wrapper.element.tagName).toBe('A');
        expect(wrapper.attributes()).toMatchObject({ href: '/x', 'aria-disabled': 'true', tabindex: '-1' });
        expect(wrapper.attributes('type')).toBeUndefined();
    });

    it('cargando no se puede pulsar, lo anuncia y cambia el icono por el giro', async () => {
        const click = vi.fn();
        const { wrapper } = montar(KoreButton, { props: { label: 'Guardar', icon: Check, loading: true, onClick: click } });

        expect(wrapper.attributes('aria-busy')).toBe('true');
        // Con `disabled`, el navegador le quitaría el foco.
        expect(wrapper.attributes('disabled')).toBeUndefined();
        expect(wrapper.attributes('aria-disabled')).toBe('true');
        expect(wrapper.findAll('svg')).toHaveLength(1);
        expect(wrapper.find('svg').classes()).toContain('animate-spin');
        await wrapper.trigger('click');
        expect(click).not.toHaveBeenCalled();
    });

    it('cargando no envía el formulario', async () => {
        const enviar = vi.fn((e: Event) => e.preventDefault());
        const w = mount(() => h('form', { onSubmit: enviar }, [h(KoreButton, { type: 'submit', label: 'x', loading: true })]), { attachTo: document.body, global: { plugins: [createKoreUi()] } });
        w.get<HTMLButtonElement>('button').element.click();
        expect(enviar).not.toHaveBeenCalled();
        w.unmount();
    });

    it('con solo un icono es cuadrado', () => {
        expect(montar(KoreButton, { props: { icon: Check } }).wrapper.classes()).toContain('px-2');
        expect(montar(KoreButton, { props: { icon: Check, label: 'x' } }).wrapper.classes()).toContain('px-4');
        expect(montar(KoreButton, { props: { icon: Check }, slots: { default: () => 'x' } }).wrapper.classes()).toContain('px-4');
    });

    it('se pinta con el componente de `as`', () => {
        const Link = (props: { href?: string }, { slots }: { slots: { default?: () => unknown } }) =>
            h('a', { ...props, 'data-link': '' }, slots.default?.() as never);
        const { wrapper } = montar(KoreButton, { props: { as: Link, href: '/y', label: 'Ir' } });

        expect(wrapper.attributes()).toMatchObject({ href: '/y', 'data-link': '' });
    });

    it('avisa si el nombre del icono no está registrado y lo pinta si lo está', () => {
        const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});

        expect(montar(KoreButton, { props: { label: 'x', icon: 'check' } }).wrapper.find('svg').exists()).toBe(false);
        expect(aviso.mock.calls.flat().join()).toContain('check');
        expect(montar(KoreButton, { props: { label: 'x', icon: 'check' }, kore: { icons: { check: Check } } }).wrapper.find('svg').exists()).toBe(true);
    });

    it(':animated="false" lo deja sin movimiento', () => {
        expect(montar(KoreButton, { props: { label: 'x', animated: false } }).wrapper.attributes('data-kore-motion')).toBe('off');
        expect(montar(KoreButton, { props: { label: 'x' } }).wrapper.attributes('data-kore-motion')).toBeUndefined();
    });

    it('con una `action` asíncrona se pone en carga y no admite doble pulsación', async () => {
        let terminar!: () => void;
        const action = vi.fn(() => new Promise<void>((r) => (terminar = r)));
        const { wrapper } = montar(KoreButton, { props: { label: 'Guardar', action } });

        await wrapper.trigger('click');
        expect(wrapper.attributes('aria-busy')).toBe('true');
        (wrapper.element as HTMLButtonElement).click();
        expect(action).toHaveBeenCalledTimes(1);

        terminar();
        await flushPromises();
        expect(wrapper.attributes('aria-busy')).toBeUndefined();
        await wrapper.trigger('click');
        expect(action).toHaveBeenCalledTimes(2);
    });

    it('si la acción falla lo emite y vuelve a estar disponible', async () => {
        const fallo = new Error('no');
        const avisar = vi.fn();
        const { wrapper } = montar(KoreButton, { props: { label: 'x', action: () => Promise.reject(fallo), onActionError: avisar } });

        await wrapper.trigger('click');
        await flushPromises();
        expect(avisar).toHaveBeenCalledExactlyOnceWith(fallo);
        expect(wrapper.attributes('disabled')).toBeUndefined();
    });

    it('si falla y nadie escucha, el error llega a la aplicación', async () => {
        const errorHandler = vi.fn();
        const fallo = new Error('no');
        const wrapper = mount(KoreButton, { props: { label: 'x', action: () => Promise.reject(fallo) }, global: { config: { errorHandler } } });

        await wrapper.trigger('click');
        await flushPromises();
        expect(errorHandler.mock.calls[0]?.[0]).toBe(fallo);
    });

    it.each([['disabled'], ['loading']])('como Link de Inertia, con %s no visita ni con el teclado', (prop) => {
        const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined as never);
        for (const extra of [{}, { method: 'post' }, { prefetch: 'click' }]) {
            const { wrapper } = montar(KoreButton, { props: { as: Link, href: '/pagar', label: 'x', [prop]: true, ...extra } });
            const lanzar = (e: Event) => wrapper.element.dispatchEvent(e);
            lanzar(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
            lanzar(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
            lanzar(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
            lanzar(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true, cancelable: true }));
            (wrapper.element as HTMLElement).click();
            // El tabulador tiene que seguir saliendo.
            expect(lanzar(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))).toBe(true);
            wrapper.unmount();
        }
        expect(visit).not.toHaveBeenCalled();
    });

    it('un enlace deshabilitado no navega ni avisa al pulsarlo', () => {
        const click = vi.fn();
        const { wrapper } = montar(KoreButton, { props: { label: 'x', href: '#', disabled: true, onClick: click } });
        const evento = new MouseEvent('click', { bubbles: true, cancelable: true });

        wrapper.element.dispatchEvent(evento);
        expect(evento.defaultPrevented).toBe(true);
        expect(click).not.toHaveBeenCalled();
    });

    it('acepta el icono por slot', () => {
        const { wrapper } = montar(KoreButton, { slots: { icon: () => h('i', { id: 'mio' }) } });

        expect(wrapper.find('#mio').exists()).toBe(true);
        expect(wrapper.classes()).toContain('px-2');
    });

    it('se hidrata sin diferencias', async () => {
        expect((await hidratar(KoreButton, { label: 'Guardar', icon: Check })).html).toContain('Guardar');
    });
});
