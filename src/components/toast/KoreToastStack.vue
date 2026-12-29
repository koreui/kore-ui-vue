<script setup lang="ts">
/** Los toasts de una posición. */
import { RAISED_TOAST_Z, useRaised } from '../../composables/layers';
import { computed, nextTick, onBeforeUnmount, ref, shallowReactive, watch } from 'vue';
import { useKoreConfig, type KoreToastPosition } from '../../config';
import { useToast, type InternalToastStore, type KoreToastItem } from '../../composables/toast';
import { replaceText } from '../../utils/text';
import KoreToast from './KoreToast.vue';

const props = defineProps<{
    position: KoreToastPosition;
    items: KoreToastItem[];
    stacked: boolean;
    paused: boolean;
}>();

const emit = defineEmits<{ announce: [toast: KoreToastItem] }>();

const slots = defineSlots<{
    toast?(props: { toast: KoreToastItem; dismiss: () => void }): unknown;
    icon?(props: { toast: KoreToastItem }): unknown;
}>();

const config = useKoreConfig();
const store = useToast() as InternalToastStore;

const POSITIONS: Record<KoreToastPosition, string> = {
    'top-right': 'top-4 right-4 items-end flex-col',
    'top-left': 'top-4 left-4 items-start flex-col',
    'top-center': 'top-4 inset-x-0 items-center flex-col',
    'bottom-right': 'bottom-4 right-4 items-end flex-col-reverse',
    'bottom-left': 'bottom-4 left-4 items-start flex-col-reverse',
    'bottom-center': 'bottom-4 inset-x-0 items-center flex-col-reverse',
};

/** Cuánto asoma cada uno de los de detrás, y la separación al desplegar. */
const PEEK = 14;
const GAP = 12;
const DEPTH = 2;

const atTop = computed(() => props.position.startsWith('top'));
const showAll = ref(false);

watch(
    () => props.items.length,
    (length) => {
        if (length <= config.toast.maxVisible) showAll.value = false;
    },
);

// En pila manda el más nuevo, que va primero también en el DOM para que el
// tabulador lo encuentre antes. Sin pila, como el original: los primeros.
const visible = computed(() => {
    const max = showAll.value ? props.items.length : config.toast.maxVisible;
    return props.stacked ? props.items.slice(-max).reverse() : props.items.slice(0, max);
});
const hidden = computed(() => props.items.length - visible.value.length);

// --- La pila ---

const root = ref<HTMLElement>();
const hovered = ref(false);
const focused = ref(false);
const tapped = ref(false);
const settled = ref(false);
const over = computed(() => hovered.value || focused.value || tapped.value);
const expanded = computed(() => settled.value || showAll.value);
let delay: ReturnType<typeof setTimeout> | undefined;

watch(over, (value) => {
    clearTimeout(delay);
    delay = setTimeout(() => (settled.value = value), value ? config.toast.expandDelay : config.toast.collapseDelay);
});

function onFocusOut(event: FocusEvent): void {
    focused.value = root.value?.contains(event.relatedTarget as Node | null) ?? false;
}

// Al quitar del DOM lo que tenía el foco no siempre llega `focusout`: la pila se
// quedaría desplegada y con el tiempo parado.
watch(
    () => visible.value.length,
    async () => {
        await nextTick();
        if (focused.value && !root.value?.contains(document.activeElement)) focused.value = false;
    },
);

// En táctil no hay ratón que salga: se pliega al tocar fuera.
function onOutside(event: Event): void {
    if (!root.value?.contains(event.target as Node)) tapped.value = false;
}

watch(tapped, (value) => {
    if (value) document.addEventListener('pointerdown', onOutside);
    else document.removeEventListener('pointerdown', onOutside);
});

function onClick(event: MouseEvent): void {
    if (!(event.target as Element).closest('button, a')) tapped.value = true;
}

/** Sobre un modal que tapa a los paneles, los avisos también tienen que verse. */
const isRaised = useRaised();

onBeforeUnmount(() => {
    clearTimeout(delay);
    document.removeEventListener('pointerdown', onOutside);
});

// --- Geometría ---

const heights = shallowReactive(new Map<number, number>());
const heightOf = (toast?: KoreToastItem) => (toast && heights.get(toast.id)) || 0;
const px = (value: number) => (value ? `${value}px` : undefined);

function placement(index: number) {
    const depth = Math.min(index, DEPTH);
    const before = visible.value.slice(0, index).reduce((sum, toast) => sum + heightOf(toast) + GAP, 0);
    const distance = (expanded.value ? before : depth * PEEK) * (atTop.value ? 1 : -1);

    return {
        transform: `translateY(${distance}px) scale(${expanded.value ? 1 : 1 - depth * 0.05})`,
        height: px(heightOf(visible.value[expanded.value ? index : 0])),
        zIndex: visible.value.length - index,
        opacity: expanded.value || index <= DEPTH ? 1 : 0,
    };
}

const stackHeight = computed(() => {
    const list = visible.value;
    if (!expanded.value) {
        const front = heightOf(list[0]);
        return front ? px(front + Math.min(list.length - 1, DEPTH) * PEEK) : undefined;
    }
    return px(list.reduce((sum, toast) => sum + heightOf(toast), 0) + GAP * (list.length - 1));
});

const covered = (index: number) => props.stacked && !expanded.value && index > 0;
</script>

<template>
    <!-- Al desplegarlos todos se desplaza; el margen es para no cortarles la sombra. -->
    <div
        class="fixed flex gap-3 pointer-events-none"
        :class="[POSITIONS[position], showAll && ['max-h-dvh overflow-y-auto pointer-events-auto', position.endsWith('center') ? '-my-4 py-4' : '-m-4 p-4']]"
        :data-position="position"
        :style="{ zIndex: isRaised() ? RAISED_TOAST_Z : 60 }"
    >
        <!-- Sin pila, los envoltorios son `contents`: no existen para el diseño. -->
        <div
            ref="root"
            :class="stacked ? 'relative shrink-0 w-96 max-w-[calc(100vw-2rem)] pointer-events-auto' : 'contents'"
            :style="stacked ? { height: stackHeight } : undefined"
            :data-stack="stacked ? (expanded ? 'expanded' : 'collapsed') : undefined"
            @mouseenter="hovered = true"
            @mouseleave="hovered = false"
            @focusin="focused = true"
            @focusout="onFocusOut"
            @click="stacked && onClick($event)"
        >
            <div
                v-for="(toast, i) in visible"
                :key="toast.id"
                :class="
                    stacked
                        ? [
                              'absolute inset-x-0 flex justify-center',
                              atTop ? 'top-0 origin-bottom' : 'bottom-0 origin-top',
                              config.motion && 'transition-[transform,height,opacity] kore-duration-slow',
                          ]
                        : 'contents'
                "
                :style="stacked ? placement(i) : undefined"
                :inert="covered(i) || undefined"
                data-toast-slot
            >
                <KoreToast
                    :toast="toast"
                    :covered="covered(i)"
                    :paused="paused || (stacked && (over || expanded))"
                    @dismiss="store.dismiss(toast.id, $event)"
                    @action="store.runAction(toast.id, $event)"
                    @announce="emit('announce', toast)"
                    @height="heights.set(toast.id, $event)"
                >
                    <template v-for="(_, name) in slots" :key="name" #[name]="slotProps">
                        <slot :name="name" v-bind="slotProps as any" />
                    </template>
                </KoreToast>
            </div>
        </div>

        <button
            v-if="hidden > 0"
            type="button"
            class="pointer-events-auto rounded-kore-md bg-kore-surface px-2.5 py-1 text-xs text-kore-muted-fg shadow-kore-sm ring-1 ring-kore-border hover:text-kore-fg kore-transition kore-focus"
            data-toast-hidden
            @click="showAll = true"
        >
            {{ replaceText(config.messages.vue.more, { count: hidden }) }}
        </button>
    </div>
</template>
