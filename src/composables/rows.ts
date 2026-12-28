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
    /** Cómo se copia una fila. */
    copy?: (row: T) => T;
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
    let initial = clonePlain(start);
    const announcement = shallowRef('');
    /** Cambia cuando las filas las pone otro: las posiciones de antes ya no significan nada. */
    const epoch = shallowRef(0);
    /** Lo que queda en las filas cuando quien recibe el v-model no acepta un cambio. */
    let refused: T[] | null = null;

    const data = (): T[] => rows.map((row) => clonePlain(row.data));
    const count = computed(() => rows.length);
    const ids = computed(() => rows.map((row) => row.id));
    const canAdd = computed(() => rows.length < (settings.max() || Infinity));
    const canRemove = computed(() => rows.length > settings.min());

    /** Un lector de pantalla no repite un texto que no cambia: quitar dos filas seguidas se oiría una vez. */
    function announce(text: string): void {
        announcement.value = announcement.value === text ? `${text}\u00a0` : text;
    }

    /** Pone estas filas. Al cambiar una de sitio, el navegador le quita el foco a lo que tenga dentro: se le devuelve. */
    function place(next: Row<T>[]): void {
        const focused = document.activeElement as HTMLElement | null;
        const inside = settings.list.value?.contains(focused);
        rows.splice(0, rows.length, ...next);
        if (!focused || !inside) return;
        void nextTick(() => {
            if (focused.isConnected && document.activeElement === document.body) focused.focus({ preventScroll: true });
        });
    }

    /** Reutiliza las filas que siguen: primero las iguales y luego la que ocupa el mismo sitio. */
    function load(incoming: T[]): void {
        epoch.value++;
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
        place(next);
    }

    function commit(): void {
        const current = data();
        if (settings.synced(current) || (refused && equalPlain(current, refused))) return;
        settings.write(current);
        // Quien recibe el v-model puede no aceptarlo, y entonces no cambia nada que avise.
        void nextTick(() => {
            // La fila ha vuelto a cambiar entre tanto: ese cambio se emite y se comprueba aparte.
            if (!equalPlain(data(), current)) return;
            const accepted = settings.read();
            if (settings.same(current, accepted)) return;
            refused = accepted;
            load(accepted);
        });
    }

    watch(rows, commit, { deep: true });
    watch(settings.read, (incoming) => {
        refused = null;
        if (!settings.same(data(), incoming)) load(incoming);
        // Las mismas filas en blanco pueden faltar en el v-model: se ha vaciado y hay un mínimo.
        else commit();
    });
    onMounted(commit);

    /** `<Form>` de Inertia calcula `isDirty` con los eventos del formulario, y mover filas no lanza ninguno. */
    async function changed(): Promise<void> {
        await nextTick();
        const root = settings.root.value;
        root?.dispatchEvent(new Event('change', { bubbles: true }));
        // Con `form="id"` el formulario no contiene las filas.
        const form = settings.sentinel.value?.querySelector('input')?.form;
        if (form && !form.contains(root)) form.dispatchEvent(new Event('change'));
    }

    /** Un botón de esta lista, y no de otra que haya dentro de una fila. */
    const ownButton = (inside: Element | null | undefined, selector: string): HTMLElement | undefined =>
        Array.from(inside?.querySelectorAll<HTMLElement>(selector) ?? []).find((b) => b.closest('[data-kore-rows]') === settings.root.value);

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
    const duplicate = (index: number): Promise<void> => {
        if (!rows[index]) return Promise.resolve();
        const row = clonePlain(rows[index].data) as T;
        return insert(index + 1, [settings.copy?.(row) ?? row]);
    };

    async function remove(index: number): Promise<void> {
        if (!rows[index] || !canRemove.value) return;
        const hadFocus = rowAt(index)?.contains(document.activeElement);
        rows.splice(index, 1);
        announce(messages.vue.row_removed);
        await changed();
        if (!hadFocus) return;
        // El botón pulsado ya no está: sin esto el foco se iría al principio de la página.
        const near = Math.min(index, rows.length - 1);
        const next = ownButton(rowAt(near), '[data-kore-remove]:enabled') ?? ownButton(settings.root.value, '[data-kore-add]');
        if (next) next.focus();
        else focusRow(near);
    }

    async function move(from: number, to: number): Promise<void> {
        if (from === to || !rows[from] || to < 0 || to >= rows.length) return;
        const next = [...rows];
        next.splice(to, 0, ...next.splice(from, 1));
        place(next);
        announce(replaceText(messages.vue.row_moved, { to: to + 1, total: rows.length }));
        await changed();
    }

    useSelectForm({
        root: settings.sentinel,
        values: () => [],
        multiple: () => true,
        onWrite: () => {},
        onReset() {
            // Filas nuevas: los campos de las actuales también se reinician, y lo harían sobre estas.
            epoch.value++;
            rows.splice(0, rows.length, ...initial.map(make));
            // El reinicio de un solo campo no vuelve a calcular `isDirty`.
            void changed();
        },
    });

    /** Las filas de ahora pasan a ser las del reinicio. */
    const setDefaults = (): void => void (initial = data());

    return { rows, count, ids, epoch, setDefaults, canAdd, canRemove, announcement, add, insert, duplicate, remove, move, focusRow };
}
