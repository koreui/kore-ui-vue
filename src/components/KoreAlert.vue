<script setup lang="ts">
import { CircleCheck, CircleX, Info, TriangleAlert, X } from '@lucide/vue';
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, useTemplateRef, watch } from 'vue';
import { useHover } from '../composables/hover';
import { vShown } from '../composables/shown';
import { useKoreConfig, type KoreIconSource } from '../config';
import type { KoreBadgeVariant } from '../utils/palette';
import KoreIcon from './KoreIcon.vue';

const props = withDefaults(
    defineProps<{
        title?: string;
        description?: string;
        type?: 'info' | 'success' | 'warning' | 'destructive';
        icon?: KoreIconSource;
        variant?: KoreBadgeVariant;
        closeable?: boolean;
        /** Segundos hasta cerrarse solo. Espera mientras se mira o se usa. */
        timeout?: number;
        showIcon?: boolean;
        /**
         * Cómo lo anuncia un lector de pantalla al aparecer: `assertive` interrumpe. Un
         * aviso que ya estaba en la página al cargar no debe anunciarse.
         */
        live?: 'off' | 'polite' | 'assertive';
        titleAs?: string;
        animated?: boolean;
    }>(),
    { type: 'info', showIcon: true, titleAs: 'h5', animated: true },
);

const emit = defineEmits<{ close: [] }>();
defineSlots<{ default?(): unknown; icon?(): unknown; action?(props: { close: () => void }): unknown }>();
const open = defineModel<boolean>('open', { default: true });

const { ui, messages } = useKoreConfig();
const ICONS = { info: Info, success: CircleCheck, warning: TriangleAlert, destructive: CircleX };
const COLORS: Record<KoreBadgeVariant, Record<'info' | 'success' | 'warning' | 'destructive', string>> = {
    solid: {
        success: 'bg-kore-success text-kore-success-fg border border-kore-success',
        warning: 'bg-kore-warning text-kore-warning-fg border border-kore-warning',
        destructive: 'bg-kore-destructive text-kore-destructive-fg border border-kore-destructive',
        info: 'bg-kore-info text-kore-info-fg border border-kore-info',
    },
    outline: {
        success: 'border border-kore-success/50 text-kore-success-text bg-kore-surface',
        warning: 'border border-kore-warning/50 text-kore-warning-text bg-kore-surface',
        destructive: 'border border-kore-destructive/50 text-kore-destructive-text bg-kore-surface',
        info: 'border border-kore-info/50 text-kore-info-text bg-kore-surface',
    },
    soft: {
        success: 'bg-kore-success/10 text-kore-success-text border border-kore-success/20',
        warning: 'bg-kore-warning/10 text-kore-warning-text border border-kore-warning/20',
        destructive: 'bg-kore-destructive/10 text-kore-destructive-text border border-kore-destructive/20',
        info: 'bg-kore-info/10 text-kore-info-text border border-kore-info/20',
    },
};
const role = computed(() => ({ assertive: 'alert', polite: 'status', off: undefined })[props.live ?? (props.timeout ? 'assertive' : 'off')]);

let timer: ReturnType<typeof setTimeout> | undefined;
let left = 0;
let since = 0;
/** Basta con una de las dos para que espere. */
const hovered = useHover(useTemplateRef('root'));
let focused = false;
/** Quien tenía el foco antes de entrar: al cerrarse el aviso, vuelve allí. */
let previous: HTMLElement | null = null;
let away = false;

function pause(): void {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    left -= Date.now() - since;
}
function resume(): void {
    if (!props.timeout || !open.value || timer !== undefined || hovered.value || focused || away) return;
    since = Date.now();
    // Quien lo estaba mirando no debe verlo desaparecer al apartar el ratón.
    timer = setTimeout(close, Math.max(left, 1000));
}
function start(): void {
    clearTimeout(timer);
    timer = undefined;
    left = (props.timeout ?? 0) * 1000;
    if (!props.timeout || !open.value || hovered.value || focused || away) return;
    since = Date.now();
    timer = setTimeout(close, left);
}
function close(): void {
    clearTimeout(timer);
    timer = undefined;
    if (focused && previous?.isConnected) previous.focus({ preventScroll: true });
    // Lo que desaparece bajo el ratón no avisa de que se ha ido.
    hovered.value = focused = false;
    open.value = false;
    emit('close');
}

watch(hovered, (now) => (now ? pause() : resume()));
function onFocus(event: FocusEvent): void {
    if (event.type === 'focusin' && !focused) previous = event.relatedTarget as HTMLElement | null;
    focused = event.type === 'focusin' || (event.currentTarget as Element).contains(event.relatedTarget as Node | null);
    if (focused) pause();
    else resume();
}

onMounted(start);
watch([open, () => props.timeout], start);
onDeactivated(() => {
    away = true;
    pause();
});
onActivated(() => {
    away = false;
    resume();
});
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
    <div
        v-shown="open"
        ref="root"
        :role
        class="relative rounded-kore-lg px-4 py-3 kore-slide-down"
        :class="COLORS[variant ?? ui.alert.variant][type]"
        :data-kore-motion="animated ? undefined : 'off'"
        @mouseenter="hovered = true"
        @mouseleave="hovered = false"
        @focusin="onFocus"
        @focusout="onFocus"
    >
        <div class="flex gap-3">
            <div v-if="showIcon" class="mt-0.5 shrink-0"><slot name="icon"><KoreIcon :name="icon ?? ICONS[type]" class="size-5" /></slot></div>
            <div class="min-w-0 flex-1 wrap-break-word">
                <component :is="titleAs" v-if="title" class="text-sm font-medium">{{ title }}</component>
                <!-- Sin bajar la opacidad: el texto ya va justo de contraste sobre su tinte. -->
                <p v-if="description" class="text-sm" :class="title && 'mt-1'">{{ description }}</p>
                <div v-if="$slots.default" class="text-sm" :class="(title || description) && 'mt-1'"><slot /></div>
                <div v-if="$slots.action" class="mt-3 flex flex-wrap items-center gap-2"><slot name="action" :close /></div>
            </div>
            <button
                v-if="closeable"
                type="button"
                :aria-label="messages.ui.close"
                class="inline-flex size-6 shrink-0 items-center justify-center rounded-kore-md hover:bg-current/15 kore-transition kore-focus focus-visible:outline-current!"
                @click="close"
            >
                <X class="size-4" aria-hidden="true" />
            </button>
        </div>
    </div>
</template>
