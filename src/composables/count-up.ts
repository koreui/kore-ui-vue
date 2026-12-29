/** Un número que sube hasta su valor la primera vez que se ve, y que va de uno a otro cuando cambia. */
import { getCurrentInstance, onBeforeUnmount, onMounted, shallowRef, watch, type Ref } from 'vue';

const DURATION = 1000;

export function useCountUp(root: Readonly<Ref<HTMLElement | null>>, value: () => number | null, enabled: () => boolean) {
    // Al hidratar, el servidor ya pintó la cifra: volver a cero sería un parpadeo.
    const hydrating = Boolean(getCurrentInstance()?.vnode.el);
    const shown = shallowRef(value());
    /** Aún no se ha visto: contará cuando se vea. */
    let waiting = false;
    let frame = 0;
    let observer: IntersectionObserver | undefined;

    const still = (): boolean =>
        !enabled() || matchMedia('(prefers-reduced-motion: reduce)').matches || Boolean(root.value?.closest('[data-kore-motion="off"]'));

    function run(from: number, to: number): void {
        cancelAnimationFrame(frame);
        const decimals = Math.min(6, (String(to).split('.')[1] ?? '').length);
        const start = performance.now();
        const step = (now: number): void => {
            const progress = Math.min(Math.max(now - start, 0) / DURATION, 1);
            const eased = 1 - (1 - progress) ** 2;
            shown.value = progress < 1 ? Number((from + (to - from) * eased).toFixed(decimals)) : to;
            if (progress < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
    }

    /** Con una silueta delante, el nodo llega más tarde, y puede irse y volver. */
    function observe(node: HTMLElement | null): void {
        observer?.disconnect();
        observer = undefined;
        if (!waiting || !node) return;
        observer = new IntersectionObserver((entries) => {
            if (!entries.some((e) => e.isIntersecting)) return;
            observer?.disconnect();
            observer = undefined;
            waiting = false;
            run(0, value() ?? 0);
        }, { threshold: 0.1 });
        observer.observe(node);
    }

    onMounted(() => {
        if (value() === null || hydrating || typeof IntersectionObserver === 'undefined' || still()) return;
        shown.value = 0;
        waiting = true;
        observe(root.value);
    });
    watch(root, observe, { flush: 'post' });

    watch(value, (to) => {
        if (waiting && to !== null) return;
        waiting = false;
        cancelAnimationFrame(frame);
        if (to === null || shown.value === null || still()) shown.value = to;
        else run(shown.value, to);
    });

    onBeforeUnmount(() => {
        cancelAnimationFrame(frame);
        observer?.disconnect();
    });

    return shown;
}
