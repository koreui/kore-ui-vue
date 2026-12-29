<!-- El tooltip: cuelga de un punto del gráfico y no de un elemento. -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue';
import type { ChartTipContent } from '../../composables/chart-view';
import { startFloating, type FloatingHandle } from '../../utils/floating';

const props = defineProps<{ content: ChartTipContent; left: string; top: string }>();
defineSlots<{ default?(): unknown }>();

const anchor = useTemplateRef('anchor');
const panel = useTemplateRef('panel');
let floating: FloatingHandle | undefined;

onMounted(() => (floating = startFloating(anchor.value!, panel.value!, { placement: 'top', offset: 12 })));
// Un ratón que se mueve no cambia el tamaño de nada: hay que pedir que se recoloque.
watch(() => [props.left, props.top, props.content], () => floating?.update(), { flush: 'post' });
onBeforeUnmount(() => floating?.stop());
</script>

<template>
    <span ref="anchor" class="pointer-events-none absolute size-0" :style="{ left, top }" aria-hidden="true" />
    <Teleport to="body">
        <!-- Lo que dice ya lo lee la región de avisos del gráfico. -->
        <div ref="panel" class="kore-chart-tooltip" :style="{ zIndex: 10050 }" aria-hidden="true">
            <slot>
                <div class="kore-chart-tooltip-title">{{ content.label }}</div>
                <div v-for="serie in content.series" :key="serie.key" class="kore-chart-tooltip-row">
                    <span class="kore-chart-tooltip-dot" :style="{ '--kore-series': serie.color }" />
                    <span>{{ serie.name }}</span>
                    <span class="kore-chart-tooltip-value">{{ serie.label }}</span>
                </div>
            </slot>
        </div>
    </Teleport>
</template>
