<!-- Las vistas guardadas: filtros, orden y columnas con un nombre. -->
<script setup lang="ts">
import { Bookmark, Trash2 } from '@lucide/vue';
import { shallowRef } from 'vue';
import { useDataTable } from '../../composables/data-table';
import KoreButton from '../KoreButton.vue';
import KoreInput from '../KoreInput.vue';
import KorePopover from '../KorePopover.vue';

const table = useDataTable();
const { datatable: texts } = table.config.messages;
const name = shallowRef('');

function save(): void {
    if (!name.value.trim()) return;
    table.saveView(name.value);
    name.value = '';
}
</script>

<template>
    <KorePopover position="bottom-end" :width="280" :aria-label="texts.views" :padding="false">
        <template #trigger>
            <button type="button" class="kore-tool">
                <Bookmark class="size-4 text-kore-muted-fg" aria-hidden="true" />{{ texts.views }}
                <span v-if="table.activeView.value" class="size-1.5 rounded-full bg-kore-primary" />
            </button>
        </template>
        <template #default="{ close }">
            <ul v-if="table.views.value.length" class="border-b border-kore-border p-1">
                <li v-for="view in table.views.value" :key="view.id" class="group flex items-center gap-1">
                    <button
                        type="button"
                        :aria-pressed="table.activeView.value === view.id"
                        class="kore-option flex min-w-0 flex-1 items-center gap-2 px-2 py-2 text-start text-sm hover:bg-kore-accent focus-visible:bg-kore-accent"
                        :class="table.activeView.value === view.id ? 'font-medium text-kore-primary-text' : 'text-kore-fg'"
                        @click="table.applyView(view), close()"
                    >
                        <Bookmark class="size-3.5 shrink-0 text-kore-muted-fg" aria-hidden="true" /><span class="truncate">{{ view.name }}</span>
                    </button>
                    <button type="button" :aria-label="`${texts.delete_view}: ${view.name}`" class="rounded-kore-sm p-1.5 text-kore-muted-fg opacity-0 group-hover:opacity-100 hover:bg-kore-destructive/10 hover:text-kore-destructive-text focus-visible:opacity-100 kore-transition kore-focus [@media(hover:none)]:opacity-100" @click="table.deleteView(view.id)">
                        <Trash2 class="size-3.5" aria-hidden="true" />
                    </button>
                </li>
            </ul>
            <p v-else class="px-3 pt-3 text-xs text-kore-muted-fg">{{ texts.no_views }}</p>
            <form class="flex items-end gap-1.5 p-3" @submit.prevent.stop="save">
                <KoreInput v-model="name" class="min-w-0 flex-1" size="sm" :label="texts.save_current_view" :placeholder="texts.view_name" maxlength="60" />
                <KoreButton type="submit" size="sm" :label="texts.save" :disabled="!name.trim()" />
            </form>
            <div v-if="table.activeView.value" class="border-t border-kore-border px-3 py-2">
                <button type="button" class="rounded-kore-sm text-xs text-kore-primary-text hover:text-kore-primary/80 kore-transition kore-focus" @click="table.clearView(), close()">{{ texts.clear_view }}</button>
            </div>
        </template>
    </KorePopover>
</template>
