<!-- Los botones del final de una fila: copiar y quitar. -->
<script setup lang="ts">
import { Copy, X } from '@lucide/vue';
import { useKoreConfig } from '../../config';

defineProps<{ position: number; duplicable?: boolean; removable?: boolean; canAdd: boolean; canRemove: boolean }>();
defineEmits<{ duplicate: []; remove: [] }>();

const { messages } = useKoreConfig();
const BUTTON =
    'inline-flex size-6 pointer-coarse:size-9 shrink-0 items-center justify-center rounded-kore-sm text-kore-muted-fg kore-transition kore-focus disabled:opacity-40 disabled:pointer-events-none';
</script>

<template>
    <div v-if="duplicable || removable" class="flex shrink-0 items-center gap-0.5">
        <button
            v-if="duplicable"
            type="button"
            :disabled="!canAdd"
            :aria-label="`${messages.vue.duplicate_row} ${position}`"
            :class="BUTTON"
            class="hover:bg-kore-muted hover:text-kore-fg"
            @click="$emit('duplicate')"
        >
            <Copy class="size-3.5" aria-hidden="true" />
        </button>
        <button
            v-if="removable"
            type="button"
            data-kore-remove
            :disabled="!canRemove"
            :aria-label="`${messages.ui.remove_row} ${position}`"
            :class="BUTTON"
            class="hover:bg-kore-destructive/10 hover:text-kore-destructive-text"
            @click="$emit('remove')"
        >
            <X class="size-4" aria-hidden="true" />
        </button>
    </div>
</template>
