<script setup lang="ts">
import { CircleCheck, CircleQuestionMark, CircleX, Info, LoaderCircle, TriangleAlert, X } from '@lucide/vue';
import { computed, inject, onBeforeUnmount, onMounted, onUpdated, ref, shallowRef, watch } from 'vue';
import { useHover } from '../../composables/hover';
import { useKoreConfig } from '../../config';
import { KORE_TOAST_ORIGIN, type KoreToastCloseReason, type KoreToastItem, type KoreToastType, type ToastButton } from '../../composables/toast';
import KoreIcon from '../KoreIcon.vue';
import KoreSpinner from '../KoreSpinner.vue';

const props = defineProps<{
    toast: KoreToastItem;
    /** Pestaña oculta: el tiempo se para. */
    paused: boolean;
    /** Detrás en una pila plegada: recortado a la altura del de delante. */
    covered?: boolean;
}>();

const emit = defineEmits<{ dismiss: [reason: KoreToastCloseReason]; announce: []; action: [button: ToastButton]; height: [value: number] }>();

const slots = defineSlots<{
    toast?(props: { toast: KoreToastItem; dismiss: () => void }): unknown;
    icon?(props: { toast: KoreToastItem }): unknown;
}>();

const config = useKoreConfig();

const ICONS = {
    default: undefined,
    success: CircleCheck,
    error: CircleX,
    warning: TriangleAlert,
    info: Info,
    question: CircleQuestionMark,
    loading: LoaderCircle,
};
const COLORS: Record<KoreToastType, string> = {
    default: 'text-kore-fg',
    success: 'text-kore-success-text',
    error: 'text-kore-destructive-text',
    warning: 'text-kore-warning-text',
    info: 'text-kore-info-text',
    question: 'text-kore-primary-text',
    loading: 'text-kore-muted-fg',
};
const BARS: Record<KoreToastType, string> = {
    default: 'bg-kore-fg',
    success: 'bg-kore-success',
    error: 'bg-kore-destructive',
    warning: 'bg-kore-warning',
    info: 'bg-kore-info',
    question: 'bg-kore-primary',
    loading: 'bg-kore-muted-fg',
};

const shown = ref(false);
const root = shallowRef<HTMLElement | null>(null);
const hovered = useHover(root);
const focused = ref(false);
const peeking = ref(false);
const resolving = ref(false);
const iconType = ref(props.toast.type);
const swipe = ref<{ start: number; x: number } | null>(null);

const icon = computed(() => ICONS[iconType.value]);
const description = computed(() => (props.toast.component ? undefined : props.toast.description));
const hasContent = computed(() =>
    Boolean(description.value || props.toast.actions.length || props.toast.confirm || props.toast.cancel || props.toast.failed),
);
// El ratón solo puede AÑADIR: nunca pliega por debajo del estado de reposo.
const open = computed(() => hasContent.value && (props.toast.expanded || peeking.value || props.toast.failed));

// --- El tiempo ---

// Mientras se espera una acción, o si falló, no se va solo.
const running = computed(
    () =>
        !props.paused && !hovered.value && !focused.value && !props.toast.leaving &&
        props.toast.busy === null && !props.toast.failed && props.toast.timeout > 0,
);
let startedAt = 0;
let startedRun = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
// Cuánto llevaba gastado al montarse (o al reiniciarse): desde ahí dibuja la barra.
const offset = ref(props.toast.timeout * 1000 - props.toast.remaining);

function stop(): void {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    // Si el tiempo se reinició mientras tanto, lo que quedaba ya es otro.
    if (startedRun === props.toast.run) props.toast.remaining -= Date.now() - startedAt;
}

function start(): void {
    stop();
    if (!running.value) return;
    startedAt = Date.now();
    startedRun = props.toast.run;
    timer = setTimeout(() => emit('dismiss', 'timeout'), Math.max(0, props.toast.remaining));
}

watch(running, (value) => (value ? start() : stop()));
watch(
    () => [props.toast.run, props.toast.timeout],
    () => {
        stop();
        offset.value = 0;
        start();
    },
);

// --- Desplegar al pasar por encima o enfocar ---

let peekTimer: ReturnType<typeof setTimeout> | undefined;

// Los retardos evitan que pasar el cursor de largo abra y cierre el toast de golpe.
watch(
    () => hovered.value || focused.value,
    (over) => {
        clearTimeout(peekTimer);
        const delay = over ? config.toast.expandDelay : config.toast.collapseDelay;
        peekTimer = setTimeout(() => (peeking.value = over), delay);
    },
);

/** De dónde vino el foco: al cerrarse vuelve allí, y no se pierde lo que se estaba escribiendo. */
let previous: HTMLElement | null = null;
const origin = inject(KORE_TOAST_ORIGIN, () => null);

function onFocusIn(event: FocusEvent): void {
    if (!focused.value) previous = event.relatedTarget as HTMLElement | null;
    focused.value = true;
}

watch(
    () => props.toast.leaving,
    (leaving) => {
        if (!leaving || !root.value?.contains(document.activeElement)) return;
        // Puede venir de otro aviso que ya se ha cerrado.
        const isGone = !previous?.isConnected || previous.closest('[data-kore-leaving]');
        const target = isGone ? origin() : previous;
        if (target?.isConnected) target.focus({ preventScroll: true });
    },
);

function onFocusOut(event: FocusEvent): void {
    focused.value = (event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null);
}

// --- De «cargando» al resultado: el icono se funde ---

let iconTimer: ReturnType<typeof setTimeout> | undefined;

watch(
    () => props.toast.type,
    (type) => {
        clearTimeout(iconTimer);
        resolving.value = true;
        iconTimer = setTimeout(() => {
            iconType.value = type;
            resolving.value = false;
        }, 200);
    },
);

// --- Deslizar para cerrar ---

function startSwipe(event: PointerEvent): void {
    if (!config.toast.swipeToDismiss || !props.toast.dismissible || props.toast.confirm) return;
    if ((event.target as Element).closest('button, a, input, select, textarea, label, [data-no-swipe]')) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    swipe.value = { start: event.clientX, x: 0 };
    (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
}

function moveSwipe(event: PointerEvent): void {
    if (swipe.value) swipe.value.x = Math.max(-20, Math.min(20, event.clientX - swipe.value.start));
}

function endSwipe(event: PointerEvent): void {
    if (!swipe.value) return;
    const delta = event.clientX - swipe.value.start;
    const towardsEdge = props.toast.position.includes('right') ? 1 : -1;
    swipe.value = null;
    if (Math.abs(delta) > 30 && Math.sign(delta) === towardsEdge) emit('dismiss', 'swipe');
}

const swipeStyle = computed(() =>
    swipe.value
        ? { transform: `translateX(${swipe.value.x}px)`, opacity: 1 - Math.abs(swipe.value.x) / 40 }
        : undefined,
);

const hiddenClass = computed(() => {
    if (shown.value && !props.toast.leaving) return '';
    const { position } = props.toast;
    if (position.endsWith('right')) return 'opacity-0 translate-x-full';
    if (position.endsWith('left')) return 'opacity-0 -translate-x-full';
    return position.startsWith('top') ? 'opacity-0 -translate-y-4' : 'opacity-0 translate-y-4';
});

// --- Ciclo de vida ---

watch(() => props.toast.version, () => emit('announce'));

let frame = 0;
const content = ref<HTMLElement>();
let observer: ResizeObserver | undefined;
const measure = () => emit('height', content.value?.offsetHeight ?? 0);

onUpdated(() => {
    measure();
    // El botón que tenía el foco ha desaparecido: no siempre llega un `focusout`.
    if (focused.value && !root.value?.contains(document.activeElement)) focused.value = false;
});

onMounted(() => {
    measure();
    if (typeof ResizeObserver !== 'undefined' && content.value) {
        observer = new ResizeObserver(measure);
        observer.observe(content.value);
    }
    frame = requestAnimationFrame(() => (shown.value = true));
    start();
    emit('announce');
});

onBeforeUnmount(() => {
    cancelAnimationFrame(frame);
    observer?.disconnect();
    stop();
    clearTimeout(peekTimer);
    clearTimeout(iconTimer);
});
</script>

<template>
    <div
        ref="root"
        class="kore-toast pointer-events-auto w-full shrink-0 max-w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-kore-lg bg-kore-surface text-kore-surface-fg shadow-kore-lg ring-1 ring-kore-border kore-transition touch-none"
        :class="[hiddenClass, covered && 'h-full']"
        :style="swipeStyle"
        :data-type="toast.type"
        :data-resolving="resolving"
        :data-kore-leaving="toast.leaving || undefined"
        @mouseenter="hovered = true"
        @mouseleave="hovered = false"
        @focusin="onFocusIn"
        @focusout="onFocusOut"
        @pointerdown="startSwipe"
        @pointermove="moveSwipe"
        @pointerup="endSwipe"
        @pointercancel="swipe = null"
        @selectstart="swipe && $event.preventDefault()"
        @dragstart="swipe && $event.preventDefault()"
    >
        <div ref="content" :class="covered && 'opacity-0'">
            <slot v-if="slots.toast && !toast.component" name="toast" :toast="toast" :dismiss="() => emit('dismiss', 'button')" />

            <template v-else>
                <div class="flex items-center gap-3 p-4">
                    <div v-if="toast.component" class="flex-1 min-w-0">
                        <component :is="toast.component" v-bind="toast.props" @dismiss="emit('dismiss', 'button')" />
                    </div>

                    <template v-else>
                        <div
                            v-if="slots.icon || toast.icon || icon"
                            class="kore-toast-icon shrink-0 inline-flex size-8 items-center justify-center rounded-kore-md bg-current/10 kore-transition-base"
                            :class="[COLORS[toast.type], resolving && 'opacity-0 scale-50']"
                            aria-hidden="true"
                        >
                            <slot name="icon" :toast="toast">
                                <KoreIcon v-if="toast.icon" :name="toast.icon" size="lg" />
                                <component :is="icon" v-else class="size-[1.125rem]" :class="iconType === 'loading' && 'animate-spin kore-anim-spinner'" />
                            </slot>
                        </div>

                        <div class="flex-1 min-w-0">
                            <p class="line-clamp-2 text-sm font-medium wrap-anywhere">
                                <span data-toast-title>{{ toast.title }}</span>
                                <span
                                    v-if="toast.count > 1"
                                    class="ml-1.5 inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-kore-fg/10 text-xs font-medium"
                                >({{ toast.count }})</span>
                            </p>
                        </div>
                    </template>

                    <button
                        v-if="toast.dismissible"
                        type="button"
                        class="shrink-0 rounded-kore-sm p-1 text-kore-muted-fg hover:text-kore-fg hover:bg-kore-fg/5 kore-transition kore-focus"
                        :aria-label="config.messages.ui.close_notification"
                        data-toast-close
                        @click="emit('dismiss', 'button')"
                    >
                        <X class="h-4 w-4" aria-hidden="true" />
                    </button>
                </div>

                <!-- Siempre presente: si naciera ya abierto, el toast crecería de golpe al resolverse. -->
                <div
                    class="grid transition-[grid-template-rows] kore-duration-slow"
                    :class="open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
                    :inert="!open || undefined"
                    data-toast-body
                >
                    <div class="overflow-hidden">
                        <div class="px-4 pb-4" :class="!toast.component && 'pl-15'">
                            <p v-if="description" class="text-sm text-kore-muted-fg wrap-anywhere">{{ description }}</p>
                            <p v-if="toast.failed" class="text-sm text-kore-destructive-text" data-toast-error>{{ config.messages.vue.action_error }}</p>

                            <div v-if="toast.actions.length" class="mt-3 flex flex-wrap gap-2">
                                <button
                                    v-for="(action, i) in toast.actions"
                                    :key="i"
                                    type="button"
                                    class="inline-flex items-center gap-1.5 rounded-kore-md px-2.5 py-1.5 text-xs font-medium bg-kore-fg/5 text-kore-fg hover:bg-kore-fg/10 aria-disabled:opacity-60 kore-transition kore-focus"
                                    :aria-disabled="toast.busy !== null || undefined"
                                    :aria-busy="toast.busy === i || undefined"
                                    @click="emit('action', i)"
                                >
                                    <KoreSpinner v-if="toast.busy === i" class="size-3.5" />{{ action.label }}
                                </button>
                            </div>

                            <div v-if="toast.confirm || toast.cancel" class="mt-3 flex gap-2">
                                <button
                                    v-if="toast.cancel"
                                    type="button"
                                    class="inline-flex items-center gap-1.5 rounded-kore-md px-2.5 py-1.5 text-xs font-medium bg-kore-secondary text-kore-secondary-fg ring-1 ring-inset ring-kore-border hover:bg-kore-accent aria-disabled:opacity-60 kore-transition kore-focus"
                                    :aria-disabled="toast.busy !== null || undefined"
                                    :aria-busy="toast.busy === 'cancel' || undefined"
                                    @click="emit('action', 'cancel')"
                                >
                                    <KoreSpinner v-if="toast.busy === 'cancel'" class="size-3.5" />{{ toast.cancel.label }}
                                </button>
                                <button
                                    v-if="toast.confirm"
                                    type="button"
                                    class="inline-flex items-center gap-1.5 rounded-kore-md px-2.5 py-1.5 text-xs font-medium bg-kore-primary text-kore-primary-fg hover:bg-kore-primary-hover aria-disabled:opacity-60 kore-transition kore-focus"
                                    :aria-disabled="toast.busy !== null || undefined"
                                    :aria-busy="toast.busy === 'confirm' || undefined"
                                    @click="emit('action', 'confirm')"
                                >
                                    <KoreSpinner v-if="toast.busy === 'confirm'" class="size-3.5" />{{ toast.confirm.label }}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </template>

            <!-- La barra solo dibuja: el tiempo lo lleva el temporizador de arriba. -->
            <div v-if="toast.timeout > 0" class="h-0.5 w-full bg-kore-border/50 overflow-hidden" aria-hidden="true">
                <div
                    :key="`${toast.run}-${toast.timeout}`"
                    class="kore-toast-progress h-full origin-left"
                    :class="BARS[toast.type]"
                    :style="{ '--kore-toast-duration': `${toast.timeout}s`, animationDelay: `-${offset}ms`, animationPlayState: running ? 'running' : 'paused' }"
                />
            </div>
        </div>
    </div>
</template>
