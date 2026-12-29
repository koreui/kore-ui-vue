<script setup lang="ts">
import { Check, Copy, X } from '@lucide/vue';
import { computed, onBeforeUnmount, shallowRef, useId, useTemplateRef } from 'vue';
import { useKoreConfig } from '../config';
import KoreSpinner from './KoreSpinner.vue';

const props = withDefaults(
    defineProps<{
        /** Lo que se copia. Una función lo pide al pulsar: un token que genera el servidor. */
        text: string | (() => string | Promise<string>);
        variant?: 'input' | 'inline' | 'icon';
        /** `sm`, para ir junto a un texto en una línea. */
        size?: 'sm' | 'md';
        label?: string;
        /** No se ve, pero se copia. */
        secret?: boolean;
        /** Milisegundos que dura el aviso de copiado. */
        feedbackDuration?: number;
        animated?: boolean;
    }>(),
    { size: 'md', feedbackDuration: 2000, animated: true },
);

const emit = defineEmits<{ copied: [text: string]; failed: [error: unknown] }>();
defineSlots<{
    /** Tu propio botón. */
    default?(props: { copy: () => Promise<void>; copied: boolean; busy: boolean }): unknown;
}>();

const { ui, messages } = useKoreConfig();
const root = useTemplateRef<HTMLElement>('root');
const inputId = useId();
const state = shallowRef<'idle' | 'busy' | 'copied' | 'failed'>('idle');
let timer: ReturnType<typeof setTimeout> | undefined;

const look = computed(() => props.variant ?? ui.clipboard.variant);
const shown = computed(() => (typeof props.text === 'string' && !(props.secret && look.value === 'inline') ? props.text : '••••••••'));
const name = computed(() => {
    if (state.value === 'copied') return messages.ui.copied;
    if (state.value === 'failed') return messages.vue.copy_failed;
    return props.label ? `${messages.ui.copy}: ${props.label}` : messages.ui.copy;
});

const GLYPH = { idle: Copy, busy: KoreSpinner, copied: Check, failed: X };
const GLYPH_COLOR = { idle: 'text-kore-muted-fg', busy: 'text-kore-muted-fg', copied: 'text-kore-success-text', failed: 'text-kore-destructive-text' };

/** Sin HTTPS no hay `navigator.clipboard`. */
function copyOldWay(text: string): void {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;opacity:0';
    const active = document.activeElement;
    // Dentro del componente: en un modal, lo que cuelga de <body> no puede recibir el foco.
    root.value!.append(area);
    area.select();
    const done = document.execCommand('copy');
    area.remove();
    if (active instanceof HTMLElement) active.focus({ preventScroll: true });
    if (!done) throw new Error('[kore-ui] El navegador no ha dejado copiar.');
}

async function write(text: string): Promise<void> {
    if (!navigator.clipboard) return copyOldWay(text);
    await navigator.clipboard.writeText(text).catch(() => copyOldWay(text));
}

async function copy(): Promise<void> {
    if (state.value === 'busy') return;
    clearTimeout(timer);
    try {
        let text: string;
        if (typeof props.text === 'string') {
            text = props.text;
            await write(text);
        } else {
            state.value = 'busy';
            const asked = Promise.resolve(props.text());
            // Safari solo deja copiar dentro de la pulsación: hay que darle ya la promesa.
            if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
                const blob = asked.then((t) => new Blob([t], { type: 'text/plain' }));
                // Si falla, lo cuenta `asked`.
                blob.catch(() => {});
                const item = new ClipboardItem({ 'text/plain': blob });
                const written = navigator.clipboard.write([item]).then(() => true, () => false);
                text = await asked;
                if (!(await written)) await write(text);
            } else {
                text = await asked;
                await write(text);
            }
        }
        state.value = 'copied';
        emit('copied', text);
    } catch (error) {
        state.value = 'failed';
        emit('failed', error);
    }
    timer = setTimeout(() => (state.value = 'idle'), props.feedbackDuration);
}
onBeforeUnmount(() => clearTimeout(timer));

defineExpose({ copy });
</script>

<template>
    <div ref="root" class="inline-flex max-w-full" :data-kore-motion="animated ? undefined : 'off'">
        <slot :copy :copied="state === 'copied'" :busy="state === 'busy'">
            <!-- El anillo va en el marco: puesto en cada pieza, se apilarían en la costura. -->
            <div v-if="look === 'input'" class="flex w-full min-w-0 overflow-hidden kore-control">
                <label v-if="label" :for="inputId" class="flex shrink-0 items-center border-e border-kore-input bg-kore-muted/60 px-3 py-2 text-sm text-kore-muted-fg">{{ label }}</label>
                <input
                    :id="inputId"
                    :type="secret ? 'password' : 'text'"
                    :value="shown"
                    readonly
                    autocomplete="off"
                    :aria-label="label ? undefined : messages.ui.copy"
                    class="w-full min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-kore-fg outline-none pointer-coarse:text-base"
                    @focus="($event.target as HTMLInputElement).select()"
                />
                <button
                    type="button"
                    :aria-label="name"
                    :aria-busy="state === 'busy' || undefined"
                    class="flex items-center border-s border-kore-input px-3 outline-none hover:bg-kore-muted focus-visible:bg-kore-muted kore-transition"
                    @click="copy"
                >
                    <component :is="GLYPH[state]" class="size-4" :class="GLYPH_COLOR[state]" aria-hidden="true" />
                </button>
            </div>
            <div v-else class="inline-flex items-center gap-2">
                <span v-if="look === 'inline'" class="min-w-0 text-sm wrap-anywhere text-kore-fg">{{ shown }}</span>
                <button
                    type="button"
                    :aria-label="name"
                    :aria-busy="state === 'busy' || undefined"
                    class="hover:bg-kore-muted kore-transition kore-focus"
                    :class="size === 'sm' ? 'rounded-kore-sm p-0.5 pointer-coarse:p-1.5' : look === 'icon' ? 'rounded-kore-md p-2' : 'rounded-kore-sm p-1'"
                    @click="copy"
                >
                    <component :is="GLYPH[state]" :class="[size === 'sm' ? 'size-3.5' : 'size-4', GLYPH_COLOR[state]]" aria-hidden="true" />
                </button>
            </div>
        </slot>
        <span class="sr-only" role="status">{{ state === 'copied' ? messages.ui.copied : state === 'failed' ? messages.vue.copy_failed : '' }}</span>
    </div>
</template>
