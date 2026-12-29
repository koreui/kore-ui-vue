<script setup lang="ts">
import { Monitor, Moon, Sun } from '@lucide/vue';
import { computed, useTemplateRef } from 'vue';
import { useTheme, type KoreThemeMode } from '../composables/theme';
import { useKoreConfig, type KoreSize } from '../config';
import { replaceText } from '../utils/text';
import KoreDropdown from './KoreDropdown.vue';
import KoreDropdownItem from './KoreDropdownItem.vue';

const props = withDefaults(
    defineProps<{
        /** `segmented`, los tres modos a la vista; `toggle`, claro u oscuro; `dropdown`, un menú. */
        variant?: 'segmented' | 'toggle' | 'dropdown';
        size?: KoreSize;
        /** Con el nombre junto al icono. */
        labels?: boolean;
        lightLabel?: string;
        darkLabel?: string;
        systemLabel?: string;
        ariaLabel?: string;
        animated?: boolean;
    }>(),
    { variant: 'segmented', size: 'md', animated: true },
);

const { messages } = useKoreConfig();
const theme = useTheme();
const group = useTemplateRef('group');

const ICON = { sm: 'size-4', md: 'size-5', lg: 'size-6' };
const PADDING = { sm: 'px-2 py-1 pointer-coarse:py-2', md: 'px-3 py-1.5 pointer-coarse:py-2.5', lg: 'px-3.5 py-2' };
const TEXT = { sm: 'text-xs', md: 'text-sm', lg: 'text-base' };
const TRACK = { sm: 'h-5 w-9', md: 'h-6 w-11', lg: 'h-7 w-14' };
const THUMB = { sm: 'size-3.5', md: 'size-4.5', lg: 'size-5.5' };
const THUMB_ON = { sm: 'translate-x-4 rtl:-translate-x-4', md: 'translate-x-5 rtl:-translate-x-5', lg: 'translate-x-7 rtl:-translate-x-7' };
const THUMB_ICON = { sm: 'size-2.5', md: 'size-3', lg: 'size-4' };

const modes = computed(() => [
    { mode: 'light' as const, icon: Sun, label: props.lightLabel ?? messages.ui.theme_light },
    { mode: 'system' as const, icon: Monitor, label: props.systemLabel ?? messages.ui.theme_system },
    { mode: 'dark' as const, icon: Moon, label: props.darkLabel ?? messages.ui.theme_dark },
]);
const current = computed(() => modes.value.find(({ mode }) => mode === theme.mode)!);
const name = computed(() => props.ariaLabel ?? messages.ui.theme);

function onKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const isRtl = getComputedStyle(group.value!).direction === 'rtl';
    const at = modes.value.findIndex(({ mode }) => mode === theme.mode);
    const last = modes.value.length;
    const step = ['ArrowDown', isRtl ? 'ArrowLeft' : 'ArrowRight'].includes(event.key) ? 1 : ['ArrowUp', isRtl ? 'ArrowRight' : 'ArrowLeft'].includes(event.key) ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = (at + step + last) % last;
    theme.setMode(modes.value[next]!.mode);
    (group.value!.children[next] as HTMLElement).focus();
}

const choose = (mode: KoreThemeMode): void => theme.setMode(mode);
</script>

<template>
    <button
        v-if="variant === 'toggle'"
        type="button"
        role="switch"
        :aria-checked="theme.isDark"
        :aria-label="ariaLabel ?? messages.ui.theme_toggle"
        class="relative inline-flex shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent kore-transition-base kore-focus"
        :class="[TRACK[size], theme.isDark ? 'bg-kore-primary' : 'bg-kore-muted']"
        :data-kore-motion="animated ? undefined : 'off'"
        @click="choose(theme.isDark ? 'light' : 'dark')"
    >
        <span class="pointer-events-none relative inline-block rounded-full bg-white shadow-kore-sm kore-transition-base" :class="[THUMB[size], theme.isDark ? THUMB_ON[size] : 'translate-x-0']">
            <Sun class="absolute inset-0 m-auto text-kore-warning kore-transition-base" :class="[THUMB_ICON[size], theme.isDark ? 'opacity-0' : 'opacity-100']" aria-hidden="true" />
            <Moon class="absolute inset-0 m-auto text-[oklch(0.446_0.043_257)] kore-transition-base" :class="[THUMB_ICON[size], theme.isDark ? 'opacity-100' : 'opacity-0']" aria-hidden="true" />
        </span>
    </button>

    <KoreDropdown v-else-if="variant === 'dropdown'" :aria-label="name" position="bottom-end" :width="160" :animated>
        <template #trigger>
            <button
                type="button"
                :aria-label="replaceText(messages.vue.theme_current, { mode: current.label })"
                class="inline-flex items-center gap-2 rounded-kore-md border border-kore-border bg-kore-bg text-kore-fg kore-transition-base kore-focus hover:bg-kore-muted"
                :class="PADDING[size]"
            >
                <component :is="current.icon" :class="ICON[size]" aria-hidden="true" />
                <span v-if="labels" :class="TEXT[size]">{{ current.label }}</span>
            </button>
        </template>
        <KoreDropdownItem
            v-for="option in modes"
            :key="option.mode"
            role="menuitemradio"
            :checked="theme.mode === option.mode"
            :keep-open="false"
            :class="theme.mode === option.mode && 'bg-kore-accent font-medium'"
            @click="choose(option.mode)"
        >
            <span class="flex items-center gap-2" :class="TEXT[size]"><component :is="option.icon" class="shrink-0" :class="ICON[size]" aria-hidden="true" />{{ option.label }}</span>
        </KoreDropdownItem>
    </KoreDropdown>

    <div v-else ref="group" role="radiogroup" :aria-label="name" class="inline-flex max-w-full flex-wrap items-center gap-1 rounded-kore-lg bg-kore-muted p-1" :data-kore-motion="animated ? undefined : 'off'" @keydown="onKeydown">
        <button
            v-for="option in modes"
            :key="option.mode"
            type="button"
            role="radio"
            :aria-checked="theme.mode === option.mode"
            :aria-label="option.label"
            :tabindex="theme.mode === option.mode ? 0 : -1"
            class="inline-flex items-center gap-1.5 rounded-kore-md font-medium kore-transition-base kore-focus"
            :class="[PADDING[size], TEXT[size], theme.mode === option.mode ? 'bg-kore-bg text-kore-fg shadow-kore-sm' : 'text-kore-muted-fg hover:text-kore-fg']"
            @click="choose(option.mode)"
        >
            <component :is="option.icon" :class="ICON[size]" aria-hidden="true" />
            <span v-if="labels">{{ option.label }}</span>
        </button>
    </div>
</template>
