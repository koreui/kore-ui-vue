import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isScrollLocked, lockScroll, releaseScrollLock, unlockScroll } from '../src/utils/scroll-lock';

const barra = (px: number) => {
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: window.innerWidth - px });
};
const gutter = () => document.documentElement.style.scrollbarGutter;

beforeEach(() => {
    window.scrollTo = vi.fn() as never;
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 250 });
    barra(0);
});

afterEach(() => {
    releaseScrollLock();
    document.documentElement.style.scrollbarGutter = '';
});

describe('bloqueo del scroll', () => {
    it('fija el body y lo devuelve a donde estaba, sin animar', () => {
        lockScroll('modal');
        expect(document.body.style.position).toBe('fixed');
        expect(document.body.style.top).toBe('-250px');
        unlockScroll('modal');
        expect(document.body.style.position).toBe('');
        expect(window.scrollTo).toHaveBeenCalledWith({ top: 250, left: 0, behavior: 'instant' });
    });

    it('con varios dueños espera al último y recuerda el scroll del primero', () => {
        const [a, b] = [Symbol('a'), Symbol('b')];
        lockScroll(a);
        window.scrollY = 999;
        lockScroll(b);
        lockScroll(b);
        unlockScroll(a);
        unlockScroll('ajeno');
        expect(isScrollLocked()).toBe(true);
        expect(window.scrollTo).not.toHaveBeenCalled();
        unlockScroll(b);
        expect(isScrollLocked()).toBe(false);
        expect(window.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 250 }));
    });

    it('releaseScrollLock suelta a todos sin mover la página', () => {
        lockScroll('a');
        lockScroll('b');
        releaseScrollLock();
        expect(isScrollLocked()).toBe(false);
        expect(document.body.style.position).toBe('');
        expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it('en otra página no devuelve el scroll de la anterior; al filtrar, sí', () => {
        lockScroll('a');
        window.history.pushState(null, '', '/?q=x');
        unlockScroll('a');
        expect(window.scrollTo).toHaveBeenCalledTimes(1);
        lockScroll('a');
        window.history.pushState(null, '', '/otra');
        unlockScroll('a');
        expect(window.scrollTo).toHaveBeenCalledTimes(1);
        window.history.pushState(null, '', '/');
    });

    it.each([{ page: 1, documentScrollPosition: { top: 0, left: 0 } }, { page: 1 }])('corrige el scroll que Inertia guarda con el body fijo', (estado) => {
        vi.useFakeTimers();
        window.history.replaceState(estado, '');
        lockScroll('a');
        window.dispatchEvent(new Event('scroll'));
        vi.advanceTimersByTime(200);
        expect(window.history.state).toEqual({ page: 1, documentScrollPosition: { top: 250, left: 0 } });
        unlockScroll('a');
        window.history.replaceState(null, '');
        vi.useRealTimers();
    });

    it('reserva el hueco de la barra solo si ocupa sitio, y devuelve el valor previo', () => {
        lockScroll('a');
        expect(gutter()).toBeFalsy();
        unlockScroll('a');

        barra(15);
        document.documentElement.style.scrollbarGutter = 'stable both-edges';
        lockScroll('a');
        expect(gutter()).toBe('stable');
        unlockScroll('a');
        expect(gutter()).toBe('stable both-edges');
    });
});
