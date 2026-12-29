<script setup lang="ts">
import { X } from '@lucide/vue';
import { computed, getCurrentInstance, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, useId, useTemplateRef, watch } from 'vue';
import { useLayer } from '../composables/layers';
import { pushModal, removeModal } from '../composables/modal-inert';
import { MODAL_SIZE, modalLayout, SLOW, type KoreModalCloseReason, type KoreModalProps } from '../composables/modal-layout';
import { useSheet } from '../composables/modal-sheet';
import { useLiveSlots } from '../composables/live-slots';
import { vShown } from '../composables/shown';
import { useKoreConfig } from '../config';
import { createFocusTrap, focusableWithin, type FocusTrap } from '../utils/focus-trap';
import { lockScroll, unlockScroll } from '../utils/scroll-lock';
import KoreSpinner from './KoreSpinner.vue';

const props = withDefaults(defineProps<KoreModalProps>(), {
    type: 'modal',
    position: 'right',
    closable: true,
    closeOnClickAway: undefined,
    closeOnEscape: undefined,
    backdropBlur: undefined,
    destroyOnClose: true,
    returnFocus: true,
    role: 'dialog',
    animated: true,
});

const open = defineModel<boolean>('open', { default: false });
/** En qué punto de `snapPoints` está, de menor a mayor. */
const snap = defineModel<number>('snap', { default: 0 });

const emit = defineEmits<{
    /** Empieza a cerrarse, sea cual sea la causa. */
    close: [reason: KoreModalCloseReason];
    /** Ha terminado de abrirse. */
    opened: [];
    /** Ha terminado de cerrarse, animación incluida. */
    closed: [];
}>();

const slots = defineSlots<{
    default?(props: { close: () => Promise<boolean> }): unknown;
    header?(props: { close: () => Promise<boolean> }): unknown;
    footer?(props: { close: () => Promise<boolean> }): unknown;
}>();

// La raíz es un Teleport: los atributos (class, data-*, aria-label) van al panel.
defineOptions({ inheritAttrs: false });

const config = useKoreConfig();
const instancia = getCurrentInstance();
const id = useId();
const root = useTemplateRef('root');
const panel = useTemplateRef('panel');
const closeButton = useTemplateRef('closeButton');
const region = useTemplateRef('region');

// En el servidor no se pinta aunque nazca abierto: Inertia no recoge lo que se
// teleporta, y al hidratar faltaría. Se abre al montar.
const rendered = ref(false);
/** Sigue en pantalla mientras dura la animación de salida. */
const present = ref(false);
const motionOff = ref(false);

const scrollKey = Symbol('kore-modal');
let trap: FocusTrap | null = null;
let raiz: HTMLElement | null = null;
let reason: KoreModalCloseReason = 'api';
let snapInicial = 0;
/** Cada apertura o cierre invalida lo que el anterior dejó esperando. */
let turno = 0;
/** Guardado por un `<KeepAlive>`: no se enseña nada hasta que vuelva. */
let aparcado = false;

const layer = useLayer((event) => {
    if (!props.persistent && !(props.closeOnEscape ?? config.overlay.closeOnEscape)) return;
    event.preventDefault();
    void dismiss('escape');
}, 'modal');

function acquire(): void {
    if (!root.value || !panel.value || trap) return;
    layer.open();
    lockScroll(scrollKey);
    raiz = root.value;
    pushModal(raiz);

    trap = createFocusTrap(panel.value);
    trap.activate(firstFocus);
}

function firstFocus(): HTMLElement | null | undefined {
    const caja = panel.value;
    // Mientras carga no hay contenido que enfocar.
    if (!caja || props.loading) return caja;

    const vale = (el: HTMLElement): boolean => el !== closeButton.value && !el.hasAttribute('data-kore-swipe');
    const posibles = focusableWithin(caja).filter(vale);
    // En un asistente, el primer campo antes que los números de los pasos.
    const primero = posibles.find((el) => !el.closest('[data-kore-steps]')) ?? posibles[0];
    // En un texto largo, el primer control puede ser el botón del final: enfocado
    // sin verse, Intro lo pulsaría. Mejor el panel, que se lee desde arriba.
    const lejos = primero && primero.getBoundingClientRect().top - caja.getBoundingClientRect().top > window.innerHeight;
    const pedido = typeof props.initialFocus === 'function' ? props.initialFocus() : props.initialFocus && caja.querySelector<HTMLElement>(props.initialFocus);
    // El aspa y el asa van antes en el orden de tabulación, pero abrir un
    // formulario con el foco en «Cerrar» no sirve de nada.
    return pedido || caja.querySelector<HTMLElement>('[autofocus]') || (lejos ? caja : primero);
}

function release(): void {
    if (!trap || !raiz) return;
    layer.close();
    unlockScroll(scrollKey);
    // Antes que el foco: a un elemento inerte no se le puede devolver.
    removeModal(raiz);
    const { returnFocus } = props;
    trap.deactivate(
        typeof returnFocus === 'function' ? returnFocus() : typeof returnFocus === 'string' ? document.querySelector<HTMLElement>(returnFocus) : returnFocus ? undefined : false,
    );
    trap = raiz = null;
}

/** Espera a las transiciones CSS del panel. Sin movimiento no hay ninguna. */
async function settled(): Promise<void> {
    const transiciones = panel.value?.getAnimations?.().filter((a) => 'transitionProperty' in a) ?? [];
    await Promise.allSettled(transiciones.map((a) => a.finished));
}

async function enter(): Promise<void> {
    if (aparcado) return;
    const mio = ++turno;
    // Teleportado a <body> pierde el `data-kore-motion` de donde está escrito.
    const contexto = (instancia?.proxy?.$el as Node | null)?.parentElement?.closest<HTMLElement>('[data-kore-motion]');
    motionOff.value = !props.animated || contexto?.dataset.koreMotion === 'off';
    snapInicial = snap.value;
    rendered.value = present.value = true;
    await nextTick();
    if (mio !== turno) return;
    acquire();
    await settled();
    // El foco se puso sin desplazar, con el panel aún entrando.
    requestAnimationFrame(() => {
        const activo = document.activeElement;
        if (mio === turno && activo !== panel.value && panel.value?.contains(activo)) activo?.scrollIntoView?.({ block: 'nearest' });
    });
    if (mio === turno) emit('opened');
}

async function leave(): Promise<void> {
    const mio = ++turno;
    sheet.reset();
    release();
    emit('close', reason);
    reason = 'api';
    await nextTick();
    await settled();
    if (mio !== turno) return;
    present.value = false;
    snap.value = snapInicial;
    if (props.destroyOnClose) {
        rendered.value = false;
        // Quien reabra al recibir `closed` tiene que partir de un DOM nuevo.
        await nextTick();
    }
    emit('closed');
}

watch(open, (abierto) => void (abierto ? enter() : leave()));
onMounted(() => open.value && void enter());

// Una visita de Inertia desmonta la página con el modal abierto.
onBeforeUnmount(() => {
    turno++;
    release();
});
onDeactivated(() => {
    aparcado = true;
    if (!open.value) return;
    turno++;
    sheet.reset();
    release();
    // Está en <body>: guardar la página no lo quita de la pantalla.
    present.value = false;
});
onActivated(() => {
    aparcado = false;
    if (open.value) void enter();
});

/** La apertura (`turno`) que está preguntando a `beforeClose`. */
let consultando = 0;

/** Alguien quiere cerrar. Devuelve si se ha cerrado. */
async function dismiss(causa: KoreModalCloseReason): Promise<boolean> {
    if (!open.value || consultando === turno) return false;

    if (props.persistent && causa !== 'button' && causa !== 'api') {
        nudge();
        return false;
    }

    if (props.beforeClose) {
        const mio = (consultando = turno);
        try {
            const permitido = (await props.beforeClose(causa)) !== false;
            // Si entretanto se cerró y se volvió a abrir, la respuesta es de la anterior.
            if (!permitido || !open.value || mio !== turno) return false;
        } finally {
            if (consultando === mio) consultando = 0;
        }
    }

    reason = causa;
    open.value = false;
    return true;
}

const close = (): Promise<boolean> => dismiss('api');

/** «Aquí no»: el panel crece un instante. La duración es un token, a cero sin movimiento. */
function nudge(): void {
    if (!panel.value) return;
    const valor = getComputedStyle(panel.value).getPropertyValue('--kore-duration-base').trim();
    const duration = parseFloat(valor) * (valor.endsWith('ms') ? 1 : 1000);
    if (duration > 0) panel.value.animate({ scale: ['1', '1.02', '1'] }, { duration, easing: 'ease-out' });
}

// Al tapar el contenido el foco no puede quedarse debajo; al destaparlo, vuelve.
let focoTapado: HTMLElement | null = null;
watch(
    () => props.loading,
    async (cargando) => {
        if (!trap) return;
        if (cargando) {
            const activo = document.activeElement as HTMLElement | null;
            focoTapado = region.value?.contains(activo) ? activo : null;
            if (focoTapado) panel.value?.focus({ preventScroll: true });
            return;
        }
        await nextTick();
        if (!trap || document.activeElement !== panel.value) return;
        (focoTapado?.isConnected ? focoTapado : firstFocus())?.focus({ preventScroll: true });
    },
);

// --- Clic fuera: cuenta si empieza Y acaba fuera. Seleccionar texto y soltar el
// ratón en el velo dispara un `click` en el contenedor.
let pressedOutside = false;
// La ruta del evento, y no `contains()`: lo pulsado puede haberse quitado ya.
const isOutside = (event: Event): boolean => !!panel.value && !event.composedPath().includes(panel.value);

function onPointerdown(event: PointerEvent): void {
    pressedOutside = isOutside(event) && layer.wasTopOnPress();
}

function onClick(event: MouseEvent): void {
    const fuera = pressedOutside && isOutside(event);
    pressedOutside = false;
    // El segundo clic de un doble clic en el botón que lo abre cae ya en el velo.
    if (fuera && event.detail < 2 && (props.persistent || (props.closeOnClickAway ?? config.overlay.closeOnClickAway))) void dismiss('backdrop');
}

const sheet = useSheet(props, snap, () => void dismiss('swipe'));
const sheetStyle = sheet.style;
const sheetHandle = sheet.handle;

const has = useLiveSlots(slots);
const titleId = computed(() => (props.title && !has.header ? `${id}-title` : undefined));
const descriptionId = computed(() => (props.description && !has.header ? `${id}-description` : undefined));
const hasHeader = computed(() => Boolean(props.title || props.description || has.header || props.closable));
/** Sin relleno y sin título propio, el aspa va sobre el contenido. */
const floating = computed(() => props.flush && (Boolean(has.header) || !(props.title || props.description)));
const layout = computed(() => modalLayout(props.type, props.position));
const size = computed(() => {
    if (props.type === 'fullscreen') return 'full';
    if (props.size) return props.size;
    return props.type === 'drawer' && (props.position === 'top' || props.position === 'bottom') ? 'full' : config.overlay.size;
});

defineExpose({ close });
</script>

<template>
    <Teleport v-if="rendered" to="body">
        <div
            v-show="present"
            ref="root"
            data-kore-layer="modal"
            :data-kore-motion="motionOff ? 'off' : undefined"
            class="fixed inset-0 z-50"
            :class="!open && 'pointer-events-none'"
            :style="{ zIndex: layer.z.value }"
        >
            <!-- `--kore-backdrop` y no `--kore-fg`: el color de texto se invierte con
                 el tema y en oscuro el velo aclaraba la página. -->
            <!-- Con otro modal encima (`inert`) se apaga: dos velos a la vez oscurecían el doble. -->
            <div
                v-shown="open"
                class="fixed inset-0 bg-kore-backdrop/50 kore-fade in-[[inert]]:opacity-0"
                :class="(backdropBlur ?? config.overlay.backdropBlur) && 'backdrop-blur-sm'"
                aria-hidden="true"
            />

            <div class="fixed inset-0 overflow-y-auto overflow-x-hidden" @pointerdown="onPointerdown" @click="onClick">
                <div class="flex" :class="layout.container">
                    <div
                        v-shown="open"
                        ref="panel"
                        :aria-label="titleId ? undefined : title"
                        :aria-labelledby="titleId"
                        :aria-describedby="descriptionId"
                        :aria-busy="loading ? 'true' : undefined"
                        v-bind="$attrs"
                        :role
                        aria-modal="true"
                        tabindex="-1"
                        class="relative flex w-full flex-col bg-kore-surface text-kore-surface-fg shadow-kore-xl outline-none"
                        :class="[layout.panel, MODAL_SIZE[size], type !== 'fullscreen' && (open ? SLOW.enter : SLOW.leave)]"
                        :style="sheetStyle"
                    >
                        <div
                            v-if="type === 'bottom-sheet'"
                            v-bind="sheetHandle"
                            data-kore-swipe
                            :aria-label="sheetHandle.role && config.messages.vue.sheet_height"
                            class="sticky top-0 z-10 flex shrink-0 kore-focus-inset justify-center bg-kore-surface pt-3 pb-1 cursor-grab active:cursor-grabbing touch-none"
                            @pointerdown="sheet.start"
                            @pointermove="sheet.move"
                            @pointerup="sheet.end"
                            @pointercancel="sheet.end"
                        >
                            <div class="w-10 h-1 rounded-full bg-kore-muted-fg/30" />
                        </div>

                        <div v-if="hasHeader" :class="floating ? 'contents' : 'flex shrink-0 items-start justify-between gap-4 px-6 pt-6'">
                            <div class="min-w-0 flex-1">
                                <slot name="header" :close>
                                    <h2 v-if="title" :id="titleId" class="text-lg font-semibold wrap-anywhere text-kore-fg">{{ title }}</h2>
                                    <p v-if="description" :id="descriptionId" class="mt-1 text-sm wrap-anywhere text-kore-muted-fg">{{ description }}</p>
                                </slot>
                            </div>
                            <button
                                v-if="closable"
                                ref="closeButton"
                                type="button"
                                :aria-label="config.messages.ui.close"
                                class="shrink-0 rounded-kore-sm p-1 text-kore-muted-fg hover:text-kore-fg kore-transition kore-focus"
                                :class="floating && 'absolute top-4 right-4 z-20 bg-kore-surface/80'"
                                @click="dismiss('button')"
                            >
                                <X class="size-5" aria-hidden="true" />
                            </button>
                        </div>

                        <div class="relative flex flex-1 flex-col">
                            <div ref="region" class="flex flex-1 flex-col" :inert="loading || undefined">
                                <div class="flex-1" :class="flush ? !floating && 'pt-4' : ['px-6 pb-6', hasHeader ? 'pt-4' : 'pt-6']">
                                    <slot :close />
                                </div>

                                <div v-if="$slots.footer" class="flex shrink-0 flex-wrap justify-end gap-3" :class="!flush && 'px-6 pb-6'">
                                    <slot name="footer" :close />
                                </div>
                            </div>

                            <div
                                v-show="loading"
                                class="absolute inset-0 flex items-center justify-center bg-kore-surface/70 kore-fade"
                                :class="type === 'modal' && 'rounded-b-kore-xl'"
                                data-kore-loading
                            >
                                <KoreSpinner v-if="loading" class="size-6 text-kore-primary" />
                            </div>
                        </div>

                        <!-- Siempre presente: una región viva que nace ya con texto no se anuncia. -->
                        <div class="sr-only" role="status">{{ loading ? config.messages.ui.loading : '' }}</div>
                    </div>
                </div>
            </div>
        </div>
    </Teleport>
</template>
