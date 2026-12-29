<script setup lang="ts">
/** Dónde salen los toasts. Se pone UNA vez, en el layout. */
import { computed, onBeforeUnmount, onMounted, provide, ref } from 'vue';
import { useKoreConfig, type KoreToastPosition } from '../config';
import { KORE_TOAST_ORIGIN, useToast, type InternalToastStore, type KoreToastItem } from '../composables/toast';
import { focusableWithin } from '../utils/focus-trap';
import KoreToastStack from './toast/KoreToastStack.vue';

const props = defineProps<{
    /** Pila plegada: los de detrás asoman y se despliegan al pasar, enfocar o tocar. */
    stacked?: boolean;
}>();

const slots = defineSlots<{
    /** Sustituye el contenido de cada toast (no de los que traen `component`). */
    toast?(props: { toast: KoreToastItem; dismiss: () => void }): unknown;
    icon?(props: { toast: KoreToastItem }): unknown;
}>();

const config = useKoreConfig();
const store = useToast() as InternalToastStore;

const groups = computed(() => {
    const byPosition = new Map<KoreToastPosition, KoreToastItem[]>();
    for (const item of store.items) {
        const list = byPosition.get(item.position);
        if (list) list.push(item);
        else byPosition.set(item.position, [item]);
    }
    return [...byPosition];
});

// Nada se teleporta al renderizar en servidor, y los toasts no se pintan hasta que
// las regiones vivas llevan un rato en el DOM: lo que entra a la vez que su región
// no se anuncia.
const mounted = ref(false);
const ready = ref(false);
const tabHidden = ref(false);
let readyTimer: ReturnType<typeof setTimeout> | undefined;

interface Announcement {
    key: number;
    urgent: boolean;
    text: string;
}
const announcements = ref<Announcement[]>([]);
const forgetTimers = new Set<ReturnType<typeof setTimeout>>();
let lastKey = 0;

function announce(toast: KoreToastItem): void {
    // El toaster puede volver a montarse (un layout no persistente): no se repite.
    if (toast.announced === toast.version) return;
    toast.announced = toast.version;

    if (toast.failed) return push(true, config.messages.vue.action_error);

    const count = toast.count > 1 ? ` (${toast.count})` : '';
    push(toast.type === 'error', [toast.title + count, toast.description].filter(Boolean).join('. '));
}

function push(urgent: boolean, text: string): void {
    const key = ++lastKey;
    announcements.value.push({ key, urgent, text });

    const timer = setTimeout(() => {
        forgetTimers.delete(timer);
        announcements.value = announcements.value.filter((a) => a.key !== key);
    }, 7000);
    forgetTimers.add(timer);
}

const onVisibility = () => (tabHidden.value = document.visibilityState === 'hidden');

// --- El atajo: con un modal abierto, el tabulador no sale de él y no llegaría a un «Deshacer» ---

const root = ref<HTMLElement>();
let before: HTMLElement | null = null;
provide(KORE_TOAST_ORIGIN, () => before);

function onFocusin({ relatedTarget }: FocusEvent): void {
    if (relatedTarget instanceof HTMLElement && !root.value?.contains(relatedTarget)) before = relatedTarget;
}

function onKeydown(event: KeyboardEvent): void {
    const { hotkey } = config.toast;
    if (!hotkey || event.key !== hotkey || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || !root.value) return;

    const active = document.activeElement as HTMLElement | null;
    const target = root.value.contains(active) ? before : focusableWithin(root.value)[0];
    if (!target?.isConnected) return;
    if (!root.value.contains(active)) before = active;
    event.preventDefault();
    target.focus({ preventScroll: true });
}

onMounted(() => {
    mounted.value = true;
    document.addEventListener('keydown', onKeydown);
    readyTimer = setTimeout(() => (ready.value = true), 100);
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
});

onBeforeUnmount(() => {
    clearTimeout(readyTimer);
    forgetTimers.forEach(clearTimeout);
    document.removeEventListener('visibilitychange', onVisibility);
    document.removeEventListener('keydown', onKeydown);
});
</script>

<template>
    <Teleport v-if="mounted" to="body">
        <!-- data-kore-layer: con un modal abierto, pulsar o enfocar un toast no es salirse de él. -->
        <div ref="root" class="pointer-events-none" role="region" :aria-keyshortcuts="config.toast.hotkey || undefined" :aria-label="config.messages.ui.notifications" data-kore-layer data-kore-toaster @focusin="onFocusin">
            <div class="sr-only" role="status" aria-live="polite" aria-atomic="false">
                <div v-for="a in announcements.filter((a) => !a.urgent)" :key="a.key">{{ a.text }}</div>
            </div>
            <div class="sr-only" role="alert" aria-live="assertive" aria-atomic="false">
                <div v-for="a in announcements.filter((a) => a.urgent)" :key="a.key">{{ a.text }}</div>
            </div>

            <template v-if="ready">
                <KoreToastStack
                    v-for="[position, items] in groups"
                    :key="position"
                    :position="position"
                    :items="items"
                    :stacked="props.stacked"
                    :paused="tabHidden"
                    @announce="announce"
                >
                    <template v-for="(_, name) in slots" :key="name" #[name]="slotProps">
                        <slot :name="name" v-bind="slotProps as any" />
                    </template>
                </KoreToastStack>
            </template>
        </div>
    </Teleport>
</template>
