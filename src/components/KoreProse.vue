<!--
    El texto de `KoreEditor`, ya publicado. Sanea antes de pintar, también en el servidor.
    El slot no se sanea: puede llevar componentes. Los comentarios van aquí y no en la
    plantilla, donde dejarían de ser un solo elemento raíz.
-->
<script setup lang="ts">
import { computed } from 'vue';
import { useKoreConfig, type KoreSize } from '../config';
import { markdownToHtml } from '../utils/markdown';
import { sanitizeHtml, type KoreRichFormat } from '../utils/rich-text';

const props = withDefaults(
    defineProps<{
        html?: string | null;
        markdown?: string | null;
        size?: KoreSize;
        /** Los formatos que se pintan. De fábrica, todos. */
        formats?: readonly KoreRichFormat[];
        as?: string;
    }>(),
    { as: 'div' },
);

defineSlots<{ default?(): unknown }>();

const config = useKoreConfig();
const SIZE: Record<KoreSize, string> = { sm: 'text-sm', md: 'text-base', lg: 'text-lg' };
const content = computed(() => sanitizeHtml(props.markdown === undefined || props.markdown === null ? props.html : markdownToHtml(props.markdown), { formats: props.formats }));
const classes = computed(() => ['kore-prose wrap-anywhere text-kore-fg', SIZE[props.size ?? config.ui.prose.size]]);
</script>

<template>
    <component :is="as" v-if="$slots.default" :class="classes"><slot /></component>
    <component :is="as" v-else :class="classes" v-html="content" />
</template>
