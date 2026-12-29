<!-- El periodo entero en pequeño, con la parte que se ve, y los botones de ampliar. -->
<script setup lang="ts">
import { ZoomIn, ZoomOut } from '@lucide/vue';
import { computed, onBeforeUnmount, onDeactivated, useTemplateRef } from 'vue';
import { minWindow } from '../../charts/plot';
import type { ChartZoom } from '../../composables/chart-view';
import { useKoreConfig } from '../../config';
import { replaceText } from '../../utils/text';

const props = defineProps<{ zoom: ChartZoom; rows: number; hasSlider: boolean; traces: readonly { key: string; d: string; color: string }[] }>();
const emit = defineEmits<{ busy: [isBusy: boolean] }>();

const { messages } = useKoreConfig();
const track = useTemplateRef('track');
const view = computed(() => props.zoom.view.value);
const isZoomed = computed(() => props.zoom.isZoomed.value);
const name = computed(() => replaceText(messages.vue.chart_window, { from: Math.round(view.value[0]), to: Math.round(view.value[1]) }));

let drag: { mode: 'move' | 'from' | 'to'; origin: number; from: number; to: number } | null = null;
const posOf = (event: PointerEvent): number => {
    const rect = track.value!.getBoundingClientRect();
    return ((event.clientX - rect.left) / rect.width) * 100;
};

function onDown(event: PointerEvent): void {
    if (event.button !== 0 || !event.isPrimary) return;
    const mode = (event.target as HTMLElement).closest<HTMLElement>('[data-side]')?.dataset.side;
    const origin = posOf(event);
    let [from, to] = view.value;
    // Pulsar fuera de lo que se ve lo lleva ahí.
    if (!mode && (origin < from || origin > to)) {
        const size = to - from;
        from = Math.max(0, Math.min(100 - size, origin - size / 2));
        to = from + size;
        props.zoom.draft.value = [from, to];
    }
    drag = { mode: mode === 'start' ? 'from' : mode === 'end' ? 'to' : 'move', origin, from, to };
    track.value!.setPointerCapture(event.pointerId);
    emit('busy', true);
}

function onMove(event: PointerEvent): void {
    if (!drag) return;
    const { mode, from, to } = drag;
    const by = posOf(event) - drag.origin;
    const floor = minWindow(props.rows);
    if (mode === 'move') {
        const step = Math.max(-from, Math.min(100 - to, by));
        props.zoom.draft.value = [from + step, to + step];
    } else if (mode === 'from') props.zoom.draft.value = [Math.max(0, Math.min(to - floor, from + by)), to];
    else props.zoom.draft.value = [from, Math.min(100, Math.max(from + floor, to + by))];
}

function onEnd(isCancelled = false): void {
    if (!drag) return;
    drag = null;
    if (isCancelled) props.zoom.draft.value = null;
    else props.zoom.commit(view.value);
    emit('busy', false);
}

/** Apagados sin `disabled`: el botón que se acaba de pulsar no puede perder el foco. */
const isDeepest = computed(() => view.value[1] - view.value[0] <= minWindow(props.rows) + 0.01);

onBeforeUnmount(() => onEnd(true));
onDeactivated(() => onEnd(true));

function onKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape' && drag) onEnd(true);
    else if (event.key === 'ArrowLeft') props.zoom.nudge(event.shiftKey ? -25 : -5);
    else if (event.key === 'ArrowRight') props.zoom.nudge(event.shiftKey ? 25 : 5);
    else if (event.key === '+' || event.key === '=') props.zoom.zoomBy(0.5);
    else if (event.key === '-') props.zoom.zoomBy(2);
    else if (event.key === 'Home') props.zoom.reset();
    else return;
    event.preventDefault();
}
</script>

<template>
    <div
        v-if="hasSlider"
        ref="track"
        class="kore-chart-slider"
        dir="ltr"
        @pointerdown="onDown"
        @pointermove="onMove"
        @pointerup="onEnd()"
        @pointercancel="onEnd(true)"
        @lostpointercapture="onEnd()"
    >
        <svg class="kore-chart-slider-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path v-for="trace in traces" :key="trace.key" class="kore-chart-slider-line" :d="trace.d" vector-effect="non-scaling-stroke" :style="{ '--kore-series': trace.color }" />
        </svg>
        <div class="kore-chart-slider-mask left-0" aria-hidden="true" :style="{ '--kw': view[0] }" />
        <div class="kore-chart-slider-mask right-0" aria-hidden="true" :style="{ '--kw': 100 - view[1] }" />
        <button type="button" class="kore-chart-slider-window" :aria-label="name" :style="{ '--kx': view[0], '--kw': view[1] - view[0] }" @keydown="onKeydown">
            <span class="kore-chart-slider-handle" data-side="start" aria-hidden="true" />
            <span class="kore-chart-slider-handle" data-side="end" aria-hidden="true" />
        </button>
    </div>
    <div class="kore-chart-zoom-controls">
        <button type="button" class="kore-chart-zoom-button" :aria-label="messages.vue.zoom_in" :title="messages.vue.zoom_in" :aria-disabled="isDeepest || undefined" @click="isDeepest || zoom.zoomBy(0.5)">
            <ZoomIn class="size-4" aria-hidden="true" />
        </button>
        <button type="button" class="kore-chart-zoom-button" :aria-label="messages.vue.zoom_out" :title="messages.vue.zoom_out" :aria-disabled="!isZoomed || undefined" @click="isZoomed && zoom.zoomBy(2)">
            <ZoomOut class="size-4" aria-hidden="true" />
        </button>
        <button type="button" class="kore-chart-zoom-button" :aria-disabled="!isZoomed || undefined" @click="isZoomed && zoom.reset()">{{ messages.vue.zoom_reset }}</button>
    </div>
</template>
