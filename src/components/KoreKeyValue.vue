<script lang="ts">
export type { KorePair } from '../utils/pairs';
</script>

<script setup lang="ts" generic="F extends 'object' | 'list' = 'object'">
import { GripVertical, Plus } from '@lucide/vue';
import { computed, shallowRef, useId, useAttrs, useTemplateRef, watch, type PropType } from 'vue';
import { firstError, useKoreErrors } from '../composables/errors';
import { CONTROL_SIZE, useField, withError, type KoreFieldProps } from '../composables/field';
import { useReorder } from '../composables/reorder';
import { useRowErrors } from '../composables/row-errors';
import { useRows } from '../composables/rows';
import { useRequired } from '../composables/required';
import { useKoreConfig } from '../config';
import { parsePairs, toObject, toPairs, withKey, type KorePair } from '../utils/pairs';
import { equalPlain } from '../utils/plain';
import { replaceText } from '../utils/text';
import RowActions from './form/RowActions.vue';
import KoreButton from './KoreButton.vue';
import RequiredInput from './form/RequiredInput.vue';
import KoreField from './KoreField.vue';

type Model = NoInfer<F extends 'list' ? KorePair[] : Record<string, string>>;

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            /**
             * `object` guarda `{ clave: valor }`. `list` guarda `[{ key, value }]`: conserva
             * el orden también con claves numéricas y admite claves repetidas.
             */
            format?: F;
            keyPlaceholder?: string;
            valuePlaceholder?: string;
            addLabel?: string;
            addable?: boolean;
            deletable?: boolean;
            reorderable?: boolean;
            max?: number;
            /** Claves que se sugieren al escribir. */
            suggestions?: readonly string[];
        }
    >(),
    { addable: undefined, deletable: undefined, reorderable: undefined, showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

/** Al leer acepta los dos formatos; al escribir, el de `format`. */
const model = defineModel({ type: null as unknown as PropType<Model | null>, default: undefined });

const config = useKoreConfig();
const attrs = useAttrs();
const guard = useRequired({
    required: () => Boolean(props.required && !props.disabled && !props.readonly),
    empty: () => !rows.some((row) => row.data.key || row.data.value),
    shows: () => props.showError !== false,
    focus: () => focusRow(0),
});
const { fieldId, size, errorMessage, hasError, describedBy, motion } = useField(withError(props, () => guard.missing.value), undefined, true);
const errorOf = useKoreErrors();
const can = computed(() => {
    const { addable, deletable, reorderable, max } = config.form.keyValue;
    return { addable: props.addable ?? addable, deletable: props.deletable ?? deletable, reorderable: props.reorderable ?? reorderable, max: props.max ?? max };
});
const listId = useId();
const root = useTemplateRef<HTMLElement>('root');
const list = useTemplateRef<HTMLElement>('list');
const sentinel = useTemplateRef<HTMLElement>('sentinel');

const locked = computed(() => Boolean(props.disabled || props.readonly));
const isList = computed(() => props.format === 'list');

const blank = (): KorePair => ({ key: '', value: '' });
const output = (pairs: KorePair[]) => (isList.value ? withKey(pairs) : toObject(pairs));
/** Un mapa vacío llega de PHP como `[]`: al vaciarlo se deja como llegó, o `isDirty` vería un cambio. */
const empty = model.value !== undefined && !toPairs(model.value).length ? model.value : undefined;
/** El orden de las claves también cuenta. */
const same = (a: KorePair[], b: KorePair[]): boolean => equalPlain(toPairs(output(a)), toPairs(output(b)));

function write(pairs: KorePair[]): void {
    model.value = empty !== undefined && !withKey(pairs).length ? empty : (output(pairs) as Model);
}

/** Siempre hay una fila donde escribir. */
function read(): KorePair[] {
    const pairs = toPairs(model.value);
    return pairs.length ? pairs : [blank()];
}

const { rows, count, ids, epoch, setDefaults, canAdd, announcement, add, insert, remove, move, focusRow } = useRows<KorePair>({
    root, list, sentinel, read, same, blank,
    write,
    synced: (pairs) => same(pairs, read()),
    min: () => 0,
    max: () => can.value.max ?? undefined,
});
const reorder = useReorder({ list, count: () => count.value, version: () => `${epoch.value}:${ids.value}`, enabled: () => !locked.value, move });

async function removeRow(index: number): Promise<void> {
    if (rows.length > 1) return remove(index);
    rows[0]!.data = blank();
    focusRow(0);
}

watch(isList, () => write(rows.map((r) => ({ ...r.data }))));

const sent = computed(() => {
    const pairs = withKey(rows.map((r) => r.data));
    if (!isList.value) return Object.entries(toObject(pairs)).map(([key, value]) => ({ name: `${props.name}[${key}]`, value }));
    return pairs.flatMap((p, i) => [
        { name: `${props.name}.${i}.key`, value: p.key },
        { name: `${props.name}.${i}.value`, value: p.value },
    ]);
});

// ── Avisos por fila ─────────────────────────────────────────────────────────

/** La fila en la que se está escribiendo no avisa hasta salir de ella. */
const editing = shallowRef<number | null>(null);

function onFocusout(event: FocusEvent, id: number): void {
    const row = event.currentTarget as HTMLElement;
    if (editing.value === id && !row.contains(event.relatedTarget as Node | null)) editing.value = null;
}

interface Problem {
    text: string;
    /** Cuál de los dos campos se marca. */
    at: 'key' | 'value';
}

/** En el servidor no están las filas sin clave: la posición se cuenta sin ellas. */
const sentIds = computed(() => rows.filter((r) => r.data.key.trim()).map((r) => r.id));
const listErrors = useRowErrors(() => (isList.value ? props.name : undefined), () => sentIds.value);

function serverProblem(id: number, key: string): Problem | null {
    if (!props.name || !props.showError || !key) return null;
    // Un mapa solo tiene errores de valor: `meta.origen`.
    if (!isList.value) {
        const text = errorOf(`${props.name}.${key}`, true);
        return text ? { text, at: 'value' } : null;
    }
    const path = `${props.name}.${sentIds.value.indexOf(id)}`;
    const inValue = firstError(listErrors.value[`${path}.value`]);
    const text = firstError(listErrors.value[`${path}.key`]) ?? (inValue ? null : firstError(listErrors.value[path]));
    return text ? { text, at: 'key' } : inValue ? { text: inValue, at: 'value' } : null;
}

const problems = computed(() =>
    rows.map(({ id, data }, index): Problem | null => {
        const key = data.key.trim();
        const server = serverProblem(id, key);
        if (server || editing.value === id || locked.value) return server;
        if (!key) return data.value ? { text: config.messages.vue.key_missing, at: 'key' } : null;
        const repeated = !isList.value && rows.some((r, i) => i < index && r.data.key.trim() === key);
        return repeated ? { text: config.messages.vue.key_duplicate, at: 'key' } : null;
    }),
);

// ── Pegar ───────────────────────────────────────────────────────────────────

/** Pegar un `.env`, unas cabeceras o un JSON en una fila vacía crea una fila por par. */
function onPaste(event: ClipboardEvent, index: number, at: Problem['at']): void {
    const row = rows[index]!;
    if (locked.value || row.data.key || row.data.value) return;
    const pairs = parsePairs(event.clipboardData?.getData('text') ?? '');
    // Un solo par en el campo del valor es el valor: `dGVzdA==`, `a=b`.
    if (!pairs || (pairs.length > 1 ? !can.value.addable : at === 'value')) return;
    event.preventDefault();
    row.data = pairs[0]!;
    void insert(index + 1, pairs.slice(1), false).then(() => focusRow(Math.min(index + pairs.length, rows.length) - 1));
}

defineExpose({ add: (pair?: Partial<KorePair>): Promise<void> => add(pair), remove: removeRow, move, setDefaults, focus: (index = 0): void => focusRow(index) });
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :labelable="false" :data-kore-motion="motion" @label-click="focusRow(0)">
        <fieldset
            :id="fieldId"
            v-bind="$attrs"
            ref="root"
            data-kore-rows
            class="relative min-w-0 space-y-2"
            :class="disabled && 'opacity-60'"
            :disabled
            :aria-labelledby="label ? `${fieldId}-label` : ($attrs['aria-labelledby'] as string | undefined)"
            :aria-describedby="describedBy"
        >
            <RequiredInput :guard :form="(attrs.form as string | undefined)" />
            <template v-if="name">
                <input v-for="s in sent" :key="s.name" type="hidden" :name="s.name" :value="s.value" :form="($attrs.form as string | undefined)" />
            </template>
            <!-- Lo primero: al final, `space-y` separaría del borde el botón de añadir. -->
            <p class="sr-only" role="status">{{ announcement }}</p>
            <span ref="sentinel" hidden>
                <input type="checkbox" hidden disabled data-kore-sentinel aria-hidden="true" :name :form="($attrs.form as string | undefined)" />
            </span>
            <datalist v-if="suggestions?.length" :id="listId"><option v-for="s in suggestions" :key="s" :value="s" /></datalist>

            <div ref="list" role="list" class="space-y-2">
                <div
                    v-for="({ id, data }, index) in rows"
                    :key="id"
                    role="listitem"
                    :class="reorder.drag.value && reorder.drag.value.from !== index && 'transition-transform kore-duration-fast'"
                    :style="reorder.styleOf(index)"
                    @focusin="editing = id"
                    @focusout="onFocusout($event, id)"
                >
                    <div class="flex items-center gap-2">
                        <button
                            v-if="can.reorderable && !locked"
                            type="button"
                            data-kore-grip
                            class="kore-grip touch-none pointer-coarse:size-9"
                            :aria-label="replaceText(config.messages.vue.reorder_row, { n: index + 1 })"
                            @pointerdown="reorder.onPointerdown($event, index)"
                            @keydown="reorder.onKeydown($event, index)"
                        >
                            <GripVertical class="size-4" aria-hidden="true" />
                        </button>
                        <input
                            v-model="data.key"
                            type="text"
                            autocapitalize="off"
                            autocomplete="off"
                            spellcheck="false"
                            class="w-full min-w-0 kore-control"
                            :class="CONTROL_SIZE[size]"
                            :list="suggestions?.length ? listId : undefined"
                            :placeholder="keyPlaceholder ?? config.messages.ui.key"
                            :aria-label="`${keyPlaceholder ?? config.messages.ui.key} ${index + 1}`"
                            :aria-invalid="hasError || problems[index]?.at === 'key' ? 'true' : undefined"
                            :aria-describedby="problems[index]?.at === 'key' ? `${listId}-${id}` : undefined"
                            :readonly
                            @paste="onPaste($event, index, 'key')"
                        />
                        <input
                            v-model="data.value"
                            type="text"
                            autocapitalize="off"
                            autocomplete="off"
                            spellcheck="false"
                            class="w-full min-w-0 kore-control"
                            :class="CONTROL_SIZE[size]"
                            :placeholder="valuePlaceholder ?? config.messages.ui.value"
                            :aria-label="`${valuePlaceholder ?? config.messages.ui.value} ${index + 1}`"
                            :aria-invalid="hasError || problems[index]?.at === 'value' ? 'true' : undefined"
                            :aria-describedby="problems[index]?.at === 'value' ? `${listId}-${id}` : undefined"
                            :readonly
                            @paste="onPaste($event, index, 'value')"
                        />
                        <RowActions
                            v-if="can.deletable && !locked"
                            :position="index + 1"
                            removable
                            can-add
                            :can-remove="count > 1 || Boolean(data.key || data.value)"
                            @remove="removeRow(index)"
                        />
                    </div>
                    <p
                        v-if="problems[index]"
                        :id="`${listId}-${id}`"
                        class="mt-1 text-xs text-kore-destructive-text"
                        :class="can.reorderable && !locked && 'ps-7 pointer-coarse:ps-10'"
                    >
                        {{ problems[index].text }}
                    </p>
                </div>
            </div>

            <KoreButton
                v-if="can.addable && !locked && canAdd"
                data-kore-add
                :label="addLabel ?? config.messages.ui.add"
                :icon="Plus"
                variant="outline"
                size="sm"
                :animated
                @click="add()"
            />
        </fieldset>
    </KoreField>
</template>
