/**
 * Las filas de `KoreRepeater` y `KoreKeyValue`: añadir, quitar, mover y copiar,
 * con el v-model al día. Cada fila tiene un id propio, así que al quitar una las
 * demás conservan su foco y su estado.
 */
import { computed, nextTick, onMounted, reactive, shallowRef, watch, type Ref } from 'vue';
import { focusableWithin } from '../utils/focus-trap';
import { clonePlain, equalPlain } from '../utils/plain';
import { replaceText } from '../utils/text';
import { useKoreConfig } from '../config';
import { useSelectForm } from './select-form';

export interface Row<T> {
    id: number;
    data: T;
}

export function useRows<T extends object>(settings: {
    /** El `<fieldset>` que contiene las filas y el botón de añadir. */
    root: Readonly<Ref<HTMLElement | null>>;
    /** El elemento cuyos hijos directos son las filas. */
    list: Readonly<Ref<HTMLElement | null>>;
    /** Lo que solo contiene la casilla centinela: ver `HiddenValues`. */
    sentinel: Readonly<Ref<HTMLElement | null>>;
    /** Las filas que salen del v-model. Se vuelve a llamar cuando cambia. */
    read: () => T[];
    write: (rows: T[]) => void;
    /** ¿El v-model ya tiene estas filas? */
    synced: (rows: T[]) => boolean;
    /** ¿Son las mismas filas a efectos del v-model? */
    same: (a: T[], b: T[]) => boolean;
    blank: () => T;
    /** Las filas al montar, si no son las del v-model. */
    seed?: () => T[];
    min: () => number;
    max: () => number | null | undefined;
}) {
    const { messages } = useKoreConfig();
    let lastId = 0;

    const make = (data: T): Row<T> => ({ id: ++lastId, data: clonePlain(data) });
    const start = (settings.seed ?? settings.read)();
    const rows = reactive(start.map(make)) as Row<T>[];
    const initial = clonePlain(start);
    const announcement = shallowRef('');

    const data = (): T[] => rows.map((row) => clonePlain(row.data));
    const count = computed(() => rows.length);
    const canAdd = computed(() => rows.length < (settings.max() || Infinity));
    const canRemove = computed(() => rows.length > settings.min());

    /** Reutiliza las filas que siguen: primero las iguales y luego la que ocupa el mismo sitio. */
    function load(incoming: T[]): void {
        const free = new Set<Row<T>>(rows);
        const kept = incoming.map((item) => {
            const equal = [...free].find((row) => equalPlain(row.data, item));
            if (equal) free.delete(equal);
            return equal;
        });
        const next = incoming.map((item, i) => {
            if (kept[i]) return kept[i];
            const here = rows[i];
            if (!here || !free.delete(here)) return make(item);
            here.data = clonePlain(item);
            return here;
        });
        rows.splice(0, rows.length, ...next);
    }

    function commit(): void {
        const current = data();
        if (settings.synced(current)) return;
        settings.write(current);
        // Quien recibe el v-model puede no aceptarlo, y entonces no cambia nada que avise.
        void nextTick(() => {
            const accepted = settings.read();
            if (!settings.same(data(), accepted)) load(accepted);
        });
    }

    watch(rows, commit, { deep: true });
    watch(settings.read, (incoming) => {
        if (!settings.same(data(), incoming)) load(incoming);
        // Las mismas filas en blanco pueden faltar en el v-model: se ha vaciado y hay un mínimo.
        else commit();
    });
    onMounted(commit);

    /** `<Form>` de Inertia calcula `isDirty` con los eventos del formulario, y mover filas no lanza ninguno. */
    async function changed(): Promise<void> {
        await nextTick();
        settings.root.value?.dispatchEvent(new Event('change', { bubbles: true }));
    }

    const rowAt = (index: number): Element | undefined => settings.list.value?.children[index];

    function focusRow(index: number): void {
        const row = rowAt(index) as HTMLElement | undefined;
        if (!row) return;
        const field = row.querySelector<HTMLElement>(
            ':is(input:not([type="hidden"], [data-kore-sentinel]), textarea, select, [role="combobox"]):enabled',
        );
        (field ?? focusableWithin(row)[0])?.focus();
    }

    async function insert(index: number, items: T[], focus = true): Promise<void> {
        const room = (settings.max() || Infinity) - rows.length;
        const added = items.slice(0, Math.max(0, room));
        if (!added.length) return;
        rows.splice(index, 0, ...added.map(make));
        await changed();
        if (focus) focusRow(index);
    }

    const add = (item?: Partial<T>): Promise<void> => insert(rows.length, [{ ...settings.blank(), ...item }]);
    const duplicate = (index: number): Promise<void> => insert(index + 1, rows[index] ? [clonePlain(rows[index].data)] : []);

    async function remove(index: number): Promise<void> {
        if (!rows[index] || !canRemove.value) return;
        const hadFocus = rowAt(index)?.contains(document.activeElement);
        rows.splice(index, 1);
        announcement.value = messages.vue.row_removed;
        await changed();
        if (!hadFocus) return;
        // El botón pulsado ya no está: sin esto el foco se iría al principio de la página.
        const next = rowAt(Math.min(index, rows.length - 1))?.querySelector<HTMLElement>('[data-kore-remove]:enabled');
        (next ?? settings.root.value?.querySelector<HTMLElement>('[data-kore-add]'))?.focus();
    }

    async function move(from: number, to: number): Promise<void> {
        if (from === to || !rows[from] || to < 0 || to >= rows.length) return;
        const [moved] = rows.splice(from, 1);
        rows.splice(to, 0, moved!);
        announcement.value = replaceText(messages.vue.row_moved, { to: to + 1, total: rows.length });
        await changed();
    }

    useSelectForm({
        root: settings.sentinel,
        values: () => [],
        multiple: () => true,
        onWrite: () => {},
        onReset() {
            // Filas nuevas: los campos de las actuales también se reinician, y lo harían sobre estas.
            rows.splice(0, rows.length, ...initial.map(make));
        },
    });

    return { rows, count, canAdd, canRemove, announcement, add, insert, duplicate, remove, move, focusRow };
}
