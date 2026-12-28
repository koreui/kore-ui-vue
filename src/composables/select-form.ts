/**
 * El select dentro de un `<form>` que se reinicia.
 *
 * Los valores viajan en inputs ocultos. El `reset()` del navegador no los toca, y
 * el de `<Form>` de Inertia escribe en ellos directamente, sin evento si solo se
 * reinician algunos campos. Sin esto, el formulario enviaría un valor y el select
 * enseñaría otro.
 */
import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue';

export function useSelectForm(settings: {
    root: Readonly<Ref<HTMLElement | null>>;
    /** Lo que Vue pinta en los inputs ocultos. */
    values: () => string[];
    multiple: () => boolean;
    /** Otro ha escrito estos valores en los inputs. */
    onWrite: (values: string[]) => void;
    /** Vuelve al valor que había al montar. */
    onReset: () => void;
}): void {
    let painted: string[] = [];
    let form: HTMLFormElement | null = null;
    let observer: MutationObserver | null = null;

    const read = (): string[] =>
        Array.from(settings.root.value?.querySelectorAll<HTMLInputElement>('input[type="hidden"]') ?? [], (i) => i.value);

    const onMutation = (): void => {
        const values = read();
        const intactos = values.length === painted.length && values.every((v, i) => v === painted[i]);
        if (!intactos) settings.onWrite([...new Set(values)].filter((v) => v !== ''));
    };

    const onFormReset = (event: Event): void => {
        // Inertia avisa con un CustomEvent, ya escritos los inputs; en un múltiple
        // puede no haber tantos inputs como valores por defecto.
        if (event instanceof CustomEvent && !settings.multiple()) return;
        observer?.takeRecords();
        settings.onReset();
    };

    watch(settings.values, (values) => (painted = values), { flush: 'post' });

    onMounted(() => {
        const root = settings.root.value;
        painted = settings.values();
        // Con `form="id"` los inputs son de un formulario que no los contiene.
        form = root?.querySelector<HTMLInputElement>('input[type="hidden"]')?.form ?? root?.closest('form') ?? null;
        if (!root || !form) return;
        form.addEventListener('reset', onFormReset);
        observer = new MutationObserver(onMutation);
        observer.observe(root, { subtree: true, attributes: true, attributeFilter: ['value'] });
    });

    onBeforeUnmount(() => {
        form?.removeEventListener('reset', onFormReset);
        observer?.disconnect();
    });
}
