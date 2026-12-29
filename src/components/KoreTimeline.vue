<script lang="ts">
import type { InjectionKey, Ref } from 'vue';
import type { KoreIconSource } from '../config';
import type { KoreTone } from '../utils/palette';

export interface KoreTimelineEntry {
    label?: string;
    description?: string;
    /** Lo que se lee: «12 ene». */
    timestamp?: string;
    /** La fecha exacta, en ISO. */
    datetime?: string;
    icon?: KoreIconSource;
    color?: Exclude<KoreTone, 'secondary'>;
}

export const KORE_TIMELINE: InjectionKey<{ color: Ref<Exclude<KoreTone, 'secondary'>>; variant: Ref<'left' | 'right' | 'alternate'> }> = Symbol('kore-timeline');
</script>

<script setup lang="ts" generic="T extends KoreTimelineEntry">
import { computed, provide } from 'vue';
import { useKoreConfig } from '../config';
import KoreTimelineItem from './KoreTimelineItem.vue';

const props = withDefaults(
    defineProps<{
        items?: readonly T[];
        variant?: 'left' | 'right' | 'alternate';
        /** El de los pasos que no digan otro. */
        color?: Exclude<KoreTone, 'secondary'>;
        animated?: boolean;
    }>(),
    { color: 'primary', animated: true },
);

defineSlots<{ default?(): unknown; item?(props: { item: T; index: number }): unknown }>();

const { ui } = useKoreConfig();
const VARIANT = { left: 'kore-timeline-left', right: 'kore-timeline-right', alternate: 'kore-timeline-alternate' };
const variant = computed(() => props.variant ?? ui.timeline.variant);
// Con `role="list"`: Safari deja de anunciar como lista una sin viñetas.
provide(KORE_TIMELINE, { color: computed(() => props.color), variant });
</script>

<template>
    <ol role="list" class="relative m-0 list-none p-0" :class="VARIANT[variant]" :data-kore-motion="animated ? undefined : 'off'">
        <KoreTimelineItem v-for="(item, index) in items" :key="index" :label="item.label" :timestamp="item.timestamp" :datetime="item.datetime" :icon="item.icon" :color="item.color">
            <template v-if="$slots.item || item.description" #default><slot name="item" :item :index>{{ item.description }}</slot></template>
        </KoreTimelineItem>
        <slot />
    </ol>
</template>
