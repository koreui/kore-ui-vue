<script setup lang="ts">
import { ChevronRight } from '@lucide/vue';
import { shallowRef, useId, useSlots, watch, type VNode } from 'vue';
import { useBranch, useSidebarContext, type KoreSidebarLink } from '../composables/sidebar-context';
import type { KoreIconSource } from '../config';
import { NodeOutlet } from '../utils/slot-items';
import KoreIcon from './KoreIcon.vue';
import KoreSidebarItem from './KoreSidebarItem.vue';

const props = withDefaults(
    defineProps<{
        label?: string;
        icon?: KoreIconSource;
        collapsible?: boolean;
        /** Empieza plegado, salvo que dentro esté la página actual. */
        collapsed?: boolean;
        /** `space` y `none` son lo mismo: solo el hueco. */
        separator?: 'line' | 'space' | 'none';
        items?: readonly KoreSidebarLink[];
    }>(),
    { separator: 'line' },
);

defineSlots<{ default?(): unknown; header?(): unknown }>();

const context = useSidebarContext('KoreSidebarGroup');
const slots = useSlots();
const listId = useId();
const branch = useBranch(context, false);
const isOpen = shallowRef(!props.collapsed);
watch(() => props.collapsed, (now) => (isOpen.value = !now));
const isActive = shallowRef(false);
let wasInside = false;

function collect(): VNode[] | undefined {
    const nodes = slots.default?.() as VNode[] | undefined;
    const isInside = branch.hasActiveChild(nodes, props.items);
    if (isInside && !wasInside) isOpen.value = true;
    wasInside = isActive.value = isInside;
    return nodes;
}
branch.follow(() => isActive.value);
</script>

<template>
    <template v-for="nodes in [collect()]" :key="0">
        <li
            class="mt-4 first:mt-0"
            :class="separator === 'line' && 'border-t border-kore-border pt-4 first:border-t-0 first:pt-0'"
            :data-kore-has-children="collapsible ? '' : undefined"
            :data-kore-open="collapsible ? isOpen : undefined"
        >
            <!-- Al reducir la barra pierde su alto poco a poco: si desapareciera, lo de debajo saltaría. -->
            <div v-if="label || $slots.header" class="kore-sidebar-group-header">
                <button
                    v-if="collapsible"
                    type="button"
                    data-kore-nav
                    :aria-expanded="isOpen"
                    :aria-controls="listId"
                    class="kore-sidebar-link w-full rounded-kore-md py-1.5 text-xs font-medium text-kore-muted-fg kore-transition kore-focus-inset hover:bg-kore-muted pointer-coarse:py-2.5"
                    @click="isOpen = !isOpen"
                >
                    <KoreIcon v-if="icon" :name="icon" size="md" class="shrink-0" />
                    <span class="kore-sidebar-label flex-1 text-start"><slot name="header">{{ label }}</slot></span>
                    <ChevronRight class="kore-sidebar-chevron kore-sidebar-label size-3.5 shrink-0" aria-hidden="true" />
                </button>
                <div v-else class="kore-sidebar-link py-1.5 text-xs font-medium text-kore-muted-fg">
                    <KoreIcon v-if="icon" :name="icon" size="md" class="shrink-0" />
                    <span class="kore-sidebar-label"><slot name="header">{{ label }}</slot></span>
                </div>
            </div>

            <!-- En iconos el título no está, y sin él no habría forma de desplegarlo: se ve todo. -->
            <div :class="collapsible && !context.isIconOnly() && 'kore-sidebar-submenu'">
                <div>
                    <ul :id="listId" role="list" class="mt-1 space-y-1" :aria-label="label">
                        <KoreSidebarItem v-for="(item, i) in items" :key="item.href ?? `${item.label}-${i}`" v-bind="item" />
                        <NodeOutlet :nodes />
                    </ul>
                </div>
            </div>
        </li>
    </template>
</template>
