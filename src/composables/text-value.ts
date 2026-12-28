/** El texto de un `<input>` o un `<textarea>` frente a su v-model: espera, composición, normalización y reinicio. */
import { onScopeDispose, shallowRef, watch, type ObjectDirective, type Ref, type ShallowRef } from 'vue';
import { useDomValue } from './dom-value';

type TextControl = HTMLInputElement | HTMLTextAreaElement;
type TextModel = string | number | null | undefined;

export interface TextValue<T extends TextControl> {
    /** Lo que se ve. Con `debounce` va por delante del v-model. */
    text: ShallowRef<string>;
    onInput: (event: Event) => void;
    onChange: () => void;
    /** Escribe un texto y lo manda ya. */
    write: (value: string) => void;
    /** Envía ya lo que estuviera esperando. */
    flush: () => void;
    vDomValue: ObjectDirective<T>;
}

export function useTextValue<T extends TextControl>(
    model: Ref<TextModel>,
    settings: { trim?: boolean; number?: boolean; debounce: () => number | undefined },
): TextValue<T> {
    // El navegador guarda los saltos de línea como `\n`, vengan como vengan.
    const textOf = (value: TextModel): string => String(value ?? '').replace(/\r\n?/g, '\n');
    const text = shallowRef(textOf(model.value));
    let timer: ReturnType<typeof setTimeout> | undefined;

    function normalize(value: string): string | number {
        const limpio = settings.trim ? value.trim() : value;
        if (!settings.number || limpio === '') return limpio;
        const numero = Number(limpio);
        return Number.isNaN(numero) ? limpio : numero;
    }

    function cancel(): void {
        clearTimeout(timer);
        timer = undefined;
    }

    function commit(): void {
        cancel();
        model.value = normalize(text.value);
    }

    function flush(): void {
        if (timer !== undefined) commit();
    }

    watch(model, (value) => {
        // El eco de lo que se acaba de teclear: reescribirlo convertiría «1.0» en «1»
        // a media palabra y movería el cursor.
        if (timer === undefined && value === normalize(text.value)) return;
        cancel();
        text.value = textOf(value);
    });

    onScopeDispose(cancel);

    const initial = model.value;

    return {
        text,
        flush,
        onInput(event) {
            text.value = (event.target as TextControl).value;
            // Con un teclado japonés o chino, el texto a medio componer no es un valor.
            if ((event as InputEvent).isComposing) return;
            clearTimeout(timer);
            const debounce = settings.debounce();
            if (debounce) timer = setTimeout(commit, debounce);
            else commit();
        },
        /** Al salir del campo sí se muestra el valor ya normalizado. */
        onChange() {
            flush();
            text.value = String(normalize(text.value));
        },
        write(value) {
            text.value = value;
            commit();
        },
        vDomValue: useDomValue<T>({
            state: () => text.value,
            read: (el) => el.value,
            adopt(el) {
                text.value = el.value;
                commit();
            },
            restore(el) {
                cancel();
                text.value = textOf(initial);
                model.value = initial;
                // Si no había cambiado, Vue no repinta; y un <textarea> no se reinicia al valor de Vue.
                el.value = text.value;
            },
        }),
    };
}
