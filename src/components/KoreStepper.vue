<script lang="ts">
import type { InjectionKey, ShallowRef } from 'vue';

export type KoreStepId = string | number;

export interface KoreStepChange {
    to: KoreStepId;
    from: KoreStepId;
    /** Hacia delante. Al volver atrás no suele hacer falta validar. */
    forward: boolean;
}

export interface KoreStepperNavigation {
    /** Prometen `true` si se ha cambiado de paso. */
    next: () => Promise<boolean>;
    previous: () => Promise<boolean>;
    select: (id: KoreStepId) => Promise<boolean>;
    isFirst: boolean;
    isLast: boolean;
    current: KoreStepId | null;
    /** Desde cero. */
    index: number;
    total: number;
    /** `beforeChange` está decidiendo. */
    busy: boolean;
}

export const KORE_STEPPER: InjectionKey<Readonly<ShallowRef<string | null>>> = Symbol('kore-stepper');
</script>

<script setup lang="ts">
import { computed, provide, shallowRef, useSlots, type VNode } from 'vue';
import { useKoreConfig, type KoreIconSource } from '../config';
import { isOn, NodeOutlet, slotItems, type SlotItem } from '../utils/slot-items';
import KoreSkeletonStepper from './KoreSkeletonStepper.vue';
import KoreStepperItem from './KoreStepperItem.vue';
import StepCircle, { type StepStatus } from './stepper/StepCircle.vue';

const props = withDefaults(
    defineProps<{
        variant?: 'horizontal' | 'vertical' | 'compact';
        /** No deja saltarse pasos: solo volver atrás o ir al siguiente. */
        linear?: boolean;
        /**
         * Se llama antes de cambiar de paso, y puede esperar al servidor. Si devuelve
         * `false`, o falla, no se cambia.
         */
        beforeChange?: (change: KoreStepChange) => unknown;
        /** La silueta mientras no se sabe qué pasos hay. Un número, cuántos. */
        skeleton?: boolean | number;
        animated?: boolean;
    }>(),
    { linear: undefined, animated: true },
);

/** El `id` del paso actual. Sin él, el primero. */
const model = defineModel<KoreStepId | null>();
defineSlots<{ default?(): unknown; navigation?(props: KoreStepperNavigation): unknown }>();

const { ui } = useKoreConfig();
const slots = useSlots();
const variant = computed(() => props.variant ?? ui.stepper.variant);
const current = shallowRef<string | null>(null);
const busy = shallowRef(false);
provide(KORE_STEPPER, current);

let steps: SlotItem[] = [];
const isEnabled = (step: SlotItem | undefined): step is SlotItem => step !== undefined && !isOn(step.props.disabled);
const currentIndex = (): number => steps.findIndex((step) => step.key === current.value);

function collect(): { steps: SlotItem[]; nodes: VNode[]; at: number; navigation: KoreStepperNavigation } {
    const found = slotItems(slots.default?.() as VNode[] | undefined, KoreStepperItem);
    steps = found.items;
    const chosen = steps.find((step) => step.key === String(model.value ?? '')) ?? steps.find(isEnabled) ?? steps[0];
    current.value = chosen?.key ?? null;
    const at = currentIndex();
    return {
        steps,
        nodes: found.nodes,
        at,
        navigation: {
            next,
            previous,
            select,
            isFirst: !steps.slice(0, Math.max(at, 0)).some(isEnabled),
            isLast: !steps.slice(at + 1).some(isEnabled),
            current: chosen?.id ?? null,
            index: at,
            total: steps.length,
            busy: busy.value,
        },
    };
}

function statusOf(step: SlotItem, i: number, at: number): StepStatus {
    if (step.props.status === 'error') return 'error';
    if (i === at) return 'active';
    return i < at || step.props.status === 'complete' ? 'complete' : 'pending';
}

/** En orden, solo se llega hasta el primer paso disponible después del actual. */
const isBlocked = (i: number, at: number): boolean => (props.linear ?? ui.stepper.linear) && i > at && steps.slice(at + 1, i).some(isEnabled);

async function go(i: number): Promise<boolean> {
    const step = steps[i];
    const at = currentIndex();
    if (!isEnabled(step) || i === at || busy.value || isBlocked(i, at)) return false;
    if (props.beforeChange && steps[at]) {
        busy.value = true;
        try {
            if ((await props.beforeChange({ to: step.id, from: steps[at].id, forward: i > at })) === false) return false;
        } finally {
            busy.value = false;
        }
    }
    model.value = step.id;
    return true;
}

const next = (): Promise<boolean> => go(steps.findIndex((step, i) => i > currentIndex() && isEnabled(step)));
const previous = (): Promise<boolean> => go(steps.findLastIndex((step, i) => i < currentIndex() && isEnabled(step)));
const select = (id: KoreStepId): Promise<boolean> => go(steps.findIndex((step) => step.key === String(id)));

const LABEL = { active: 'text-kore-primary-text', complete: 'text-kore-fg', error: 'text-kore-destructive-text', pending: 'text-kore-muted-fg' };

defineExpose({ next, previous, select });
</script>

<template>
    <KoreSkeletonStepper v-if="skeleton" :steps="typeof skeleton === 'number' ? skeleton : 3" :variant />
    <div v-else class="w-full" :data-kore-motion="animated ? undefined : 'off'">
        <template v-for="found in [collect()]" :key="0">
            <!-- Con `role="list"`: Safari deja de anunciar como lista una sin viñetas. -->
            <ol role="list" class="m-0 list-none p-0" :class="variant === 'vertical' ? 'mb-4' : ['flex', variant === 'compact' ? 'mb-4' : 'mb-6']">
                <template v-for="(step, i) in found.steps" :key="step.key">
                    <li v-if="variant === 'vertical'" class="flex items-stretch">
                        <div class="flex shrink-0 flex-col items-center">
                            <StepCircle
                                :number="i + 1"
                                :label="(step.props.label as string)"
                                :icon="(step.props.icon as KoreIconSource)"
                                :status="statusOf(step, i, found.at)"
                                :current="i === found.at"
                                :disabled="!isEnabled(step)"
                                :blocked="isBlocked(i, found.at)"
                                @select="go(i)"
                            />
                            <div v-if="i < found.steps.length - 1" class="my-1 min-h-6 w-0.5 flex-1 rounded-full kore-transition-base" :class="i < found.at || found.steps[i + 1]!.props.status === 'complete' ? 'bg-kore-success' : 'bg-kore-border'" />
                        </div>
                        <div class="ml-3 min-w-0 flex-1 pt-1 pb-6">
                            <p v-if="step.props.label" class="text-sm font-medium kore-transition" :class="LABEL[statusOf(step, i, found.at)]">{{ step.props.label }}</p>
                            <p v-if="step.props.description" class="mt-0.5 text-xs text-kore-muted-fg">{{ step.props.description }}</p>
                        </div>
                    </li>
                    <li v-else class="flex min-w-0 flex-1 flex-col items-center">
                        <div class="flex w-full items-center">
                            <div class="h-0.5 flex-1 rounded-full kore-transition-base" :class="i === 0 ? 'bg-transparent' : i <= found.at || step.props.status === 'complete' ? 'bg-kore-success' : 'bg-kore-border'" />
                            <StepCircle
                                class="mx-2"
                                :number="i + 1"
                                :label="(step.props.label as string)"
                                :icon="(step.props.icon as KoreIconSource)"
                                :status="statusOf(step, i, found.at)"
                                :current="i === found.at"
                                :disabled="!isEnabled(step)"
                                :blocked="isBlocked(i, found.at)"
                                @select="go(i)"
                            />
                            <div class="h-0.5 flex-1 rounded-full kore-transition-base" :class="i === found.steps.length - 1 ? 'bg-transparent' : i < found.at || found.steps[i + 1]!.props.status === 'complete' ? 'bg-kore-success' : 'bg-kore-border'" />
                        </div>
                        <div v-if="variant !== 'compact' && step.props.label" class="mt-2 w-full px-1 text-center">
                            <p class="text-sm font-medium break-words kore-transition" :class="LABEL[statusOf(step, i, found.at)]">{{ step.props.label }}</p>
                            <p v-if="step.props.description" class="mt-0.5 text-xs text-kore-muted-fg">{{ step.props.description }}</p>
                        </div>
                    </li>
                </template>
            </ol>

            <NodeOutlet :nodes="found.nodes" />
            <div v-if="$slots.navigation" class="mt-6"><slot name="navigation" v-bind="found.navigation" /></div>
        </template>
    </div>
</template>
