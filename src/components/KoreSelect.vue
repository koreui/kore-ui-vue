<script
    setup
    lang="ts"
    generic="O extends KoreSelectOptions = never[], A = never, K extends string = 'value', M extends boolean = false"
>
import { Check, ChevronDown, Plus, X } from '@lucide/vue';
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch, type PropType, type Ref } from 'vue';
import { CONTROL_ICON_SIZE, CONTROL_SIZE, READONLY, useField, withError, type KoreFieldProps } from '../composables/field';
import { useRequired } from '../composables/required';
import { useLayer } from '../composables/layers';
import { useSelectForm } from '../composables/select-form';
import {
    createOption,
    mergeOptions,
    normalizeItem,
    normalizeOptions,
    plainText,
    toFormValue,
    type KoreSelectItem,
    type KoreSelectModel,
    type KoreSelectOptions,
    type KoreSelectValue,
    type SelectOption,
} from '../composables/select-options';
import { useSelectSearch, type KoreSelectAsync } from '../composables/select-search';
import { useSelectWindow, type SelectWindowRow } from '../composables/select-window';
import { vShown } from '../composables/shown';
import { useKoreConfig } from '../config';
import { startFloating, type FloatingHandle } from '../utils/floating';
import { continueTab, focusableWithin } from '../utils/focus-trap';
import { onPressOutside } from '../utils/press-outside';
import { replaceText } from '../utils/text';
import { createTypeahead } from '../utils/typeahead';
import HiddenValues from './form/HiddenValues.vue';
import RequiredInput from './form/RequiredInput.vue';
import KoreField from './KoreField.vue';
import KoreSpinner from './KoreSpinner.vue';
import SelectNative from './select/SelectNative.vue';

// `NoInfer`: el tipo lo deciden `options` y `async`. Sin él, un v-model
// equivocado ampliaría el de las opciones en vez de dar error.
type Item = NoInfer<KoreSelectItem<O, A>>;
type Model = NoInfer<KoreSelectModel<KoreSelectItem<O, A>, K, M>>;
type Loose = KoreSelectValue | KoreSelectValue[] | null | undefined;

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            /** Lista de objetos, lista de valores u objeto `{ valor: etiqueta }`. Con `grouped`, `{ grupo: opciones }`. */
            options?: O;
            optionLabel?: string;
            optionValue?: K;
            optionDescription?: string;
            optionImage?: string;
            /** Clave que marca una opción como no elegible. */
            optionDisabled?: string;
            placeholder?: string;
            searchable?: boolean;
            /** Sustituye a la búsqueda por etiqueta, que ignora mayúsculas y acentos. */
            filter?: (option: Item, search: string) => boolean;
            clearable?: boolean;
            /** `& boolean`: con `M` a secas, Vue no sabría que es booleana y `<KoreSelect multiple>` llegaría como cadena vacía. */
            multiple?: M & boolean;
            /** Máximo de elegidas, solo con `multiple`. */
            max?: number;
            /** Botón para elegir o quitar todas las que se ven, solo con `multiple`. */
            selectAll?: boolean;
            /** Chips que se enseñan; el resto se resume en «N más». */
            maxChips?: number;
            /** Usa el `<select>` del navegador. */
            native?: boolean;
            /** `options` es `{ grupo: opciones }`. */
            grouped?: boolean;
            /** URL que recibe `?search=`, o una función. Implica `searchable`. */
            async?: KoreSelectAsync<A>;
            debounce?: number;
            minSearch?: number;
            /** Deja crear una opción con el texto buscado; una función devuelve la opción creada. Implica `searchable`. */
            creatable?: boolean | ((text: string) => Item | null | undefined | Promise<Item | null | undefined>);
            /** Pintar solo las filas visibles. `'auto'`: a partir de 100. */
            virtual?: boolean | 'auto';
        }
    >(),
    {
        optionLabel: 'label',
        optionValue: 'value' as never,
        optionDisabled: 'disabled',
        virtual: 'auto',
        showError: true,
        animated: true,
    },
);

defineOptions({ inheritAttrs: false });

defineSlots<{
    /** El contenido de una opción de la lista. */
    option?(props: { option: Item; label: string; selected: boolean; active: boolean; disabled: boolean }): unknown;
    /** El valor elegido; en múltiple, el contenido de cada chip. */
    selected?(props: { option: Item; label: string }): unknown;
    empty?(props: { search: string }): unknown;
    header?(props: { close: () => void; search: string }): unknown;
    footer?(props: { close: () => void; search: string }): unknown;
}>();

// `type: null`: con Boolean entre los tipos, Vue convertiría en `false` un
// v-model ausente.
const typedModel = defineModel({
    type: null as unknown as PropType<Model>,
    default: undefined,
});
const model = typedModel as unknown as Ref<Loose>;

const config = useKoreConfig();
/** `required`: el control no lo valida el navegador. */
const guard = useRequired({
    required: () => Boolean(props.required && !props.native && !locked.value),
    empty: () => !hasValue.value,
    shows: () => props.showError !== false,
    focus: () => trigger.value?.focus(),
});
const { fieldId, size, errorMessage, hasError, describedBy, motion } = useField(withError(props, () => guard.missing.value));

const root = useTemplateRef('root');
const control = useTemplateRef('control');
const trigger = useTemplateRef('trigger');
const panel = useTemplateRef('panel');
const scroller = useTemplateRef('scroller');
const searchInput = useTemplateRef('searchInput');
const nativeSelect = useTemplateRef('nativeSelect');

const isSearchable = computed(() => props.searchable || Boolean(props.creatable) || Boolean(props.async));
const locked = computed(() => Boolean(props.disabled || props.readonly));
const listId = computed(() => `${fieldId.value}-listbox`);
const formName = computed(() =>
    props.name && props.multiple && !props.name.endsWith('[]') ? `${props.name}[]` : props.name,
);

// ── Opciones ────────────────────────────────────────────────────────────────

const minSearch = computed(() => props.minSearch ?? config.form.select.minSearch);
const remote = useSelectSearch({
    source: () => props.async,
    debounce: () => props.debounce ?? config.form.select.debounce,
    minSearch: () => minSearch.value,
});
const { loading, loadingMore, hasMore, failed } = remote;

const keys = computed(() => ({
    optionLabel: props.optionLabel,
    optionValue: props.optionValue as string,
    optionDescription: props.optionDescription,
    optionImage: props.optionImage,
    optionDisabled: props.optionDisabled,
}));
const given = computed(() => normalizeOptions(props.options, keys.value, props.grouped));
const found = computed(() =>
    remote.pages.value
        ? mergeOptions(remote.pages.value.map((page, i) => normalizeOptions(page, keys.value, props.grouped, `r${i}-`)))
        : null,
);
const created = shallowRef<SelectOption[]>([]);

const byKey = computed(() => {
    const map = new Map<string, SelectOption>();
    for (const options of [given.value, found.value ?? [], created.value]) {
        for (const option of options) if (!map.has(option.key)) map.set(option.key, option);
    }
    return map;
});

const search = ref('');

function matches(option: SelectOption): boolean {
    if (!search.value) return true;
    if (props.filter) return props.filter(option.raw as Item, search.value);
    return (option.plain ??= plainText(option.label)).includes(plainText(search.value.trim()));
}

/** Las opciones de la lista, en el orden en que se ven. */
const filtered = computed(() => {
    const base = found.value ?? given.value;
    // Lo que trae el servidor no se vuelve a filtrar: puede coincidir por otro campo.
    const options = found.value || !search.value ? base : base.filter(matches);
    if (!created.value.length) return options;
    // Una creada deja de hacer falta cuando el servidor ya la manda.
    const sent = new Set(base.map((o) => o.key));
    return [...options, ...created.value.filter((o) => !sent.has(o.key) && matches(o))];
});

/** Una opción para un valor suelto, con la misma forma que las del consumidor. */
function looseOption(id: string, value: KoreSelectValue): SelectOption {
    const sample = given.value[0] ?? found.value?.[0];
    const primitive = sample !== undefined && typeof sample.raw !== 'object';
    const raw = primitive ? value : { [keys.value.optionLabel]: value, [keys.value.optionValue]: value };
    return createOption(id, value, value, raw);
}

// ── Selección ───────────────────────────────────────────────────────────────

const selected = computed<KoreSelectValue[]>(() => {
    const value = model.value ?? null;
    // Con una opción «Ninguno» de valor `null`, no tener valor es haberla elegido.
    if (value === null) return !props.multiple && byKey.value.has('') ? [''] : [];
    if (Array.isArray(value)) return props.multiple ? value : value.slice(0, 1);
    return [value];
});
const selectedKeys = computed(() => new Set(selected.value.map(String)));
const isFull = computed(() => Boolean(props.multiple && props.max && selected.value.length >= props.max));

/** Lo elegido en una búsqueda remota: la siguiente ya no lo trae, y sin esto se vería el valor a secas. */
const remembered = new Map<string, SelectOption>();

/** «Seleccionar todo» con cientos de opciones haría un campo más alto que la pantalla. */
const chipLimit = computed(() => props.maxChips ?? (props.selectAll ? 20 : undefined));

const chips = computed(() => {
    const shown = props.multiple && chipLimit.value ? selected.value.slice(0, chipLimit.value) : selected.value;
    return shown.map((value) => {
        const key = String(value);
        return byKey.value.get(key) ?? remembered.get(key) ?? looseOption(key, value);
    });
});
const moreChips = computed(() => {
    const count = selected.value.length - chips.value.length;
    return count > 0 ? replaceText(config.messages.vue.more, { count }) : null;
});

// La cadena vacía es «sin valor», salvo que haya una opción que la use.
const hasValue = computed(() =>
    props.multiple
        ? selected.value.length > 0
        : selected.value.length > 0 && (selected.value[0] !== '' || byKey.value.has('')),
);
const canClear = computed(
    () => props.clearable && !locked.value && hasValue.value && (props.multiple || !['', null, undefined].includes(model.value as never)),
);

const isSelected = (option: SelectOption): boolean => selectedKeys.value.has(option.key);
const isBlocked = (option: SelectOption): boolean => option.disabled || (isFull.value && !isSelected(option));

function choose(option: SelectOption): void {
    if (isBlocked(option)) return;
    if (props.async) remembered.set(option.key, option);
    if (props.multiple) {
        if (option.value === null) model.value = []; // «Ninguno» entre varias: quitarlas todas.
        else if (isSelected(option)) model.value = selected.value.filter((v) => String(v) !== option.key);
        else model.value = [...selected.value, option.value];
        return;
    }
    creation++;
    creating.value = false;
    model.value = option.value;
    close(true);
}

function remove(key: string): void {
    model.value = selected.value.filter((v) => String(v) !== key);
    refocus();
}

function clear(): void {
    model.value = props.multiple ? [] : null;
    refocus();
}

/** El botón que tenía el foco acaba de desaparecer. */
function refocus(): void {
    ((open.value && searchInput.value) || trigger.value)?.focus();
}

const selectable = computed(() => (props.multiple && props.selectAll ? filtered.value.filter((o) => !o.disabled && o.value !== null) : []));
const clearsAll = computed(() => isFull.value || selectable.value.every(isSelected));

/** Solo toca lo que se ve: con una búsqueda activa, lo demás se queda como está. */
function toggleAll(): void {
    if (clearsAll.value) {
        const visibles = new Set(selectable.value.map((o) => o.key));
        model.value = selected.value.filter((v) => !visibles.has(String(v)));
        return;
    }
    const room = props.max ? props.max - selected.value.length : Infinity;
    const added = selectable.value.filter((o) => !isSelected(o)).slice(0, room);
    if (props.async) added.forEach((o) => remembered.set(o.key, o));
    model.value = [...selected.value, ...added.map((o) => o.value as KoreSelectValue)];
}

// ── Crear ───────────────────────────────────────────────────────────────────

const canCreate = computed(() => {
    const term = search.value.trim().toLowerCase();
    if (!props.creatable || !term || isFull.value) return false;
    // Aquí los acentos sí cuentan: «Año» y «Ano» son dos etiquetas.
    return ![...byKey.value.values()].some((o) => o.label.toLowerCase() === term);
});
const creating = ref(false);
const createFailed = ref(false);
let createdCount = 0;
/** Elegir otra cosa mientras se crea deja sin efecto la creación en curso. */
let creation = 0;

async function create(): Promise<void> {
    if (creating.value) return;
    const text = search.value.trim();
    const id = `c${createdCount++}`;
    let option = looseOption(id, text);

    if (typeof props.creatable === 'function') {
        const mine = ++creation;
        creating.value = true;
        createFailed.value = false;
        try {
            const item = await props.creatable(text);
            if (item === null || item === undefined) return;
            option = normalizeItem(item, keys.value, id);
        } catch (error) {
            createFailed.value = mine === creation;
            console.error('[kore-ui] KoreSelect no pudo crear la opción:', error);
            return;
        } finally {
            if (mine === creation) creating.value = false;
        }
        created.value = [...created.value, option];
        if (mine !== creation) return;
    } else {
        created.value = [...created.value, option];
    }

    if (search.value.trim() === text) search.value = '';
    if (!isSelected(option)) choose(option);
}

// ── Panel ───────────────────────────────────────────────────────────────────

/** El panel no se monta hasta la primera apertura; después se queda. */
const mounted = ref(false);
const open = ref(false);
/** Opción resaltada. `filtered.length` es la de crear; -1, ninguna. */
const active = ref(-1);
let floating: FloatingHandle | null = null;

type Row = SelectWindowRow & { group?: string; option?: SelectOption; index: number };

/** Las opciones con los encabezados de grupo intercalados. */
const rows = computed(() => {
    const list: Row[] = [];
    let group: string | undefined;
    filtered.value.forEach((option, index) => {
        if (option.group !== group) {
            group = option.group;
            if (group !== undefined) list.push({ id: `g-${group}`, kind: 'group', group, index });
        }
        list.push({ id: option.id, kind: option.description ? 'described' : 'option', group, option, index });
    });
    return list;
});
const rowOf = computed(() => {
    const positions: number[] = [];
    rows.value.forEach((row, i) => row.option && positions.push(i));
    return positions;
});
const view = useSelectWindow({ rows: () => rows.value, mode: () => props.virtual, scroller });

/** Lo que se pinta, reunido por grupos. */
const sections = computed(() => {
    const list: { id: string; group?: string; rows: { row: Row; at: number }[] }[] = [];
    for (let at = view.start.value; at < view.end.value; at++) {
        const row = rows.value[at];
        if (!row) break;
        let section = list[list.length - 1];
        if (!section || section.group !== row.group) {
            section = { id: `s-${row.group ?? ''}`, group: row.group, rows: [] };
            list.push(section);
        }
        section.rows.push({ row, at });
    }
    return list;
});

const count = computed(() => filtered.value.length + (canCreate.value ? 1 : 0));
const tooShort = computed(() => Boolean(props.async) && search.value.length < minSearch.value);

const layer = useLayer((event) => {
    event.preventDefault();
    close(true);
});

let stopWatching = (): void => {};

async function openPanel(at?: 'first' | 'last'): Promise<void> {
    if (open.value || locked.value || props.native) return;
    mounted.value = true;
    open.value = true;
    layer.open();
    stopWatching = onPressOutside(() => [root.value, panel.value], () => close());
    if (props.async) remote.search('', 0);

    if (at) active.value = at === 'first' ? nextEnabled(-1, 1) : nextEnabled(count.value, -1);
    else active.value = props.multiple ? -1 : filtered.value.findIndex(isSelected);

    await nextTick();
    if (!open.value || !panel.value) return;

    // Antes de colocarlo, que lo oculta: lo invisible no admite foco. Safari no
    // enfoca un botón al pulsarlo, así que el disparador también se enfoca.
    (searchInput.value ?? trigger.value)?.focus({ preventScroll: true });
    floating = startFloating((control.value ?? trigger.value)!, panel.value, {
        placement: 'bottom-start',
        offset: 4,
        sameWidth: true,
        fitHeight: 140,
        onClose: () => close(),
    });
    view.reset();
    if (active.value >= 0) void scrollToActive();
}

function close(returnFocus = false): void {
    if (!open.value) return;
    open.value = false;
    search.value = '';
    active.value = -1;
    advance = false;
    createFailed.value = false;
    remote.reset();
    layer.close();
    floating?.stop();
    floating = null;
    stopWatching();
    if (returnFocus) trigger.value?.focus();
}

function toggle(): void {
    if (open.value) close();
    else void openPanel();
}

onBeforeUnmount(() => {
    creation++;
    close();
});
watch(locked, (value) => value && close());

watch(search, (text) => {
    createFailed.value = false;
    if (!open.value) return;
    if (props.async) remote.search(text);
    void nextTick(view.reset);
});
watch(loading, (value) => {
    if (!value && open.value) void nextTick(view.reset);
});

// El resaltado sigue a su opción, no a su posición, al filtrar o al cambiar la lista.
watch(filtered, (now, before) => {
    const key = before[active.value]?.key;
    active.value = key === undefined ? -1 : now.findIndex((o) => o.key === key);
    // Al buscar, Intro elige la primera que coincide.
    if (active.value < 0 && search.value) active.value = now.findIndex((option) => !isBlocked(option));
    if (!advance || loadingMore.value) return;
    advance = false;
    move(1);
});

// ── Páginas ─────────────────────────────────────────────────────────────────

/** Se ha pulsado la flecha abajo en la última opción: al llegar la página, se pasa a la siguiente. */
let advance = false;

function onScroll(): void {
    view.sync();
    const el = scroller.value;
    if (el && el.scrollTop + el.clientHeight >= el.scrollHeight - 64) remote.more();
}

function loadMore(): void {
    remote.more();
    refocus();
}

function retry(): void {
    remote.retry();
    refocus();
}

// ── Teclado ─────────────────────────────────────────────────────────────────

const OPENERS = ['ArrowDown', 'ArrowUp', 'Enter', ' ', 'Home', 'End'];

/** La siguiente opción que no esté deshabilitada, dando la vuelta; -1 si no hay ninguna. */
function nextEnabled(from: number, step: 1 | -1): number {
    const total = count.value;
    for (let i = 1; i <= total; i++) {
        const index = (((from + step * i) % total) + total) % total;
        if (!filtered.value[index]?.disabled) return index;
    }
    return -1;
}

function scrollToActive(): Promise<void> {
    // La fila de crear va detrás de todas las demás.
    return view.scrollTo(rowOf.value[active.value] ?? rows.value.length);
}

function moveTo(index: number): void {
    active.value = index;
    if (index >= 0) void scrollToActive();
}

function move(step: 1 | -1): void {
    if (loading.value) return;
    const from = active.value < 0 && step < 0 ? count.value : active.value;
    const next = nextEnabled(from, step);
    if (step > 0 && next <= active.value && hasMore.value && !failed.value) {
        advance = true;
        remote.more();
        return;
    }
    moveTo(next);
}

const typeahead = createTypeahead();

/** Sin buscador, escribir el principio lleva a la opción; cerrado, además la elige, como el `<select>` del navegador. */
function jumpTo(event: KeyboardEvent): boolean {
    if (!open.value && props.multiple) return false;
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey || (event.key === ' ' && !typeahead.isActive())) return false;
    event.preventDefault();
    const enabled = filtered.value.filter((option) => !isBlocked(option));
    const from = open.value ? filtered.value[active.value] : filtered.value.find(isSelected);
    const found = enabled[typeahead(event.key, enabled.map((option) => option.label), from ? enabled.indexOf(from) : -1)];
    if (!found) return true;
    if (open.value) moveTo(filtered.value.indexOf(found));
    else if (!isSelected(found)) choose(found);
    return true;
}

function onKeydown(event: KeyboardEvent): void {
    if (locked.value || event.isComposing || event.keyCode === 229) return; // 229: Safari, al confirmar con un IME

    if (!open.value) {
        if (!isSearchable.value && jumpTo(event)) return;
        if (!OPENERS.includes(event.key)) return;
        event.preventDefault();
        void openPanel(event.key === 'Home' ? 'first' : event.key === 'End' ? 'last' : undefined);
        return;
    }

    if (event.key === 'Tab') {
        onTab(event);
        return;
    }

    // Los botones y campos que haya en el panel usan sus propias teclas.
    const typing = event.target === searchInput.value;
    if (!typing && event.target !== trigger.value) return;

    if (!typing && !isSearchable.value && jumpTo(event)) return;

    switch (event.key) {
        case 'ArrowDown':
            event.preventDefault();
            move(1);
            break;
        case 'ArrowUp':
            event.preventDefault();
            move(-1);
            break;
        case 'Home':
        case 'End':
            // Con texto escrito, son de la caja de búsqueda.
            if (typing && search.value) return;
            event.preventDefault();
            if (!loading.value) moveTo(event.key === 'Home' ? nextEnabled(-1, 1) : nextEnabled(count.value, -1));
            break;
        case 'Backspace':
            // Como en un campo de etiquetas: sin nada escrito, quita la última.
            if (!typing || search.value || event.repeat || !props.multiple) return;
            if (selected.value.length) remove(String(selected.value.at(-1)));
            break;
        case ' ':
            if (typing) return;
            event.preventDefault();
            if (!event.repeat) chooseActive();
            break;
        case 'Enter':
            event.preventDefault();
            // Mantener la tecla con la que se abrió no elige nada.
            if (event.repeat) return;
            if (failed.value && active.value < 0) retry();
            else chooseActive();
            break;
    }
}

/** El panel está al final de <body>: el tabulador lo recorre, y sale desde el disparador. */
function onTab(event: KeyboardEvent): void {
    const stops = panel.value ? focusableWithin(panel.value) : [];
    const next = stops[stops.indexOf(document.activeElement as HTMLElement) + (event.shiftKey ? -1 : 1)];
    const fromTrigger = event.target === trigger.value;

    if (next && !(fromTrigger && event.shiftKey)) {
        event.preventDefault();
        next.focus();
    } else {
        close(true);
        if (!fromTrigger) continueTab(event, trigger.value);
    }
}

function chooseActive(): void {
    if (loading.value) return;
    const option = filtered.value[active.value];
    if (option) {
        choose(option);
        return;
    }
    // Sin coincidencias, crear es lo único que se puede hacer: no hace falta
    // resaltarlo. Por debajo del mínimo aún no se ha buscado, y no se sabe.
    const onlyCreate = active.value < 0 && filtered.value.length === 0 && !tooShort.value;
    if (canCreate.value && (onlyCreate || active.value === filtered.value.length)) void create();
}

/** Firefox pulsa el botón al soltar el espacio aunque se haya cancelado el keydown. */
function onKeyup(event: KeyboardEvent): void {
    if (event.key === ' ') event.preventDefault();
}

// ── ARIA ────────────────────────────────────────────────────────────────────

const activeId = computed(() => {
    if (!open.value || loading.value || active.value < 0) return undefined;
    if (active.value === filtered.value.length) return canCreate.value ? `${listId.value}-create` : undefined;
    // Fuera del tramo pintado no hay elemento al que apuntar.
    const at = rowOf.value[active.value]!;
    return at >= view.start.value && at < view.end.value ? `${listId.value}-${filtered.value[active.value]!.id}` : undefined;
});

const comboboxAttrs = computed(() => ({
    id: fieldId.value,
    role: 'combobox',
    'aria-haspopup': 'listbox' as const,
    'aria-expanded': open.value,
    // Solo cuando la lista existe: hacia un id que no está es una referencia rota.
    'aria-controls': mounted.value ? listId.value : undefined,
    'aria-activedescendant': isSearchable.value ? undefined : activeId.value,
    'aria-labelledby': props.label ? `${fieldId.value}-label` : undefined,
    'aria-describedby': describedBy.value,
    'aria-invalid': hasError.value ? ('true' as const) : undefined,
    'aria-required': props.required ? ('true' as const) : undefined,
    'aria-readonly': props.readonly ? ('true' as const) : undefined,
    disabled: props.disabled,
}));

/** Los `aria-*` del consumidor nombran el combobox; el resto va a la raíz, como en Blade. */
function splitAttrs(attrs: Record<string, unknown>) {
    const entries = Object.entries(attrs);
    return {
        aria: Object.fromEntries(entries.filter(([name]) => name.startsWith('aria-') && name !== 'aria-describedby')),
        rest: Object.fromEntries(entries.filter(([name]) => !name.startsWith('aria-'))),
    };
}

// ── Formulario ──────────────────────────────────────────────────────────────

const formValues = computed(() =>
    props.multiple ? selected.value.map(toFormValue) : [selected.value.map(toFormValue)[0] ?? ''],
);
const initial = Array.isArray(model.value) ? [...model.value] : model.value;

/** De lo que hay escrito en el formulario al valor original, con su tipo. */
function fromForm(values: string[]): KoreSelectValue | KoreSelectValue[] | null {
    const known = [...selected.value, ...[initial ?? []].flat()];
    const originals = values.map((text) => {
        const option = byKey.value.get(text) ?? [...byKey.value.values()].find((o) => toFormValue(o.value) === text);
        return option ? option.value : (known.find((v) => toFormValue(v) === text) ?? text);
    });
    return props.multiple ? originals.filter((v) => v !== null) : (originals[0] ?? null);
}

useSelectForm({
    root,
    values: () => formValues.value,
    multiple: () => Boolean(props.multiple),
    onWrite(values) {
        const before = [initial ?? []].flat().map(toFormValue);
        // Un reinicio con menos inputs que valores iniciales los escribe a medias.
        model.value = props.multiple && values.every((v) => before.includes(v)) ? (initial ?? []) : fromForm(values);
    },
    onReset() {
        model.value = initial ?? (props.multiple ? [] : null);
    },
});

const nativeModel = computed({
    get: () => (props.multiple ? formValues.value : (formValues.value[0] ?? '')),
    set: (value: string | string[]) => {
        model.value = fromForm([value].flat().filter((v) => v !== '' || byKey.value.has('')));
    },
});

/** Deja a la derecha el relleno del control, la flecha y su separación. */
const CLEAR_POSITION = { sm: 'right-7', md: 'right-8', lg: 'right-9.5' };

function focus(): void {
    (nativeSelect.value ?? trigger.value)?.focus();
}

defineExpose({ focus, open: (): void => void openPanel(), close: (): void => close() });
</script>

<template>
    <KoreField
        :label
        :hint
        :error-message
        :field-id
        :required
        :labelable="native"
        :data-kore-motion="motion"
        @label-click="!native && focus()"
    >
        <SelectNative
            v-if="native"
            v-bind="$attrs"
            :id="fieldId"
            ref="nativeSelect"
            v-model="nativeModel"
            :options="given"
            :selected-keys
            :size
            :placeholder
            :multiple
            :readonly
            :name="formName"
            :disabled
            :required
            :aria-invalid="hasError ? 'true' : ($attrs['aria-invalid'] as 'true' | undefined)"
            :aria-describedby="describedBy"
        />

        <div v-else v-bind="splitAttrs($attrs).rest" ref="root" class="relative">
            <HiddenValues :name :values="formValues" :list="multiple" :disabled :form="($attrs.form as string | undefined)" />
            <RequiredInput :guard :form="($attrs.form as string | undefined)" />

            <!-- Los botones de quitar no pueden ir dentro de otro botón: es HTML
                 inválido y el navegador lo deshace al leer el del servidor. El
                 combobox ocupa todo el control por debajo de los chips. -->
            <div
                v-if="multiple"
                ref="control"
                data-kore-box
                class="relative w-full kore-control flex items-center justify-between gap-2 text-left"
                :class="[CONTROL_SIZE[size], hasError && 'kore-invalid', readonly && READONLY]"
                :data-disabled="disabled ? '' : undefined"
            >
                <button
                    v-bind="{ ...comboboxAttrs, ...splitAttrs($attrs).aria }"
                    ref="trigger"
                    type="button"
                    class="absolute inset-0 w-full outline-none"
                    :class="disabled ? 'cursor-not-allowed' : readonly ? 'cursor-default' : 'cursor-pointer'"
                    @click="toggle"
                    @keydown="onKeydown"
                    @keyup="onKeyup"
                >
                    <span class="sr-only">{{ hasValue ? [...chips.map((o) => o.label), moreChips].filter(Boolean).join(', ') : placeholder }}</span>
                </button>

                <div class="relative flex-1 min-w-0 pointer-events-none">
                    <div v-if="hasValue" class="flex flex-wrap items-center gap-1">
                        <span
                            v-for="chip in chips"
                            :key="chip.key"
                            data-kore-chip
                            class="inline-flex items-center gap-1 max-w-full rounded-kore-sm bg-kore-muted px-1.5 py-0.5 text-xs text-kore-fg"
                        >
                            <span class="truncate" aria-hidden="true">
                                <slot name="selected" :option="(chip.raw as Item)" :label="chip.label">{{ chip.label }}</slot>
                            </span>
                            <button
                                v-if="!locked"
                                type="button"
                                :aria-label="`${config.messages.form.remove}: ${chip.label}`"
                                class="relative after:absolute after:-inset-1.5 pointer-events-auto shrink-0 text-kore-muted-fg hover:text-kore-fg kore-focus rounded-kore-sm"
                                @click="remove(chip.key)"
                            >
                                <X class="size-3" aria-hidden="true" />
                            </button>
                        </span>
                        <span v-if="moreChips" data-kore-more class="px-1 py-0.5 text-xs text-kore-muted-fg" aria-hidden="true">{{ moreChips }}</span>
                    </div>
                    <span v-else data-kore-placeholder class="block truncate text-kore-muted-fg" aria-hidden="true">{{ placeholder || '\u00a0' }}</span>
                </div>

                <div v-if="!locked" class="relative flex items-center gap-1 shrink-0 pointer-events-none">
                    <button
                        v-if="canClear"
                        type="button"
                        :aria-label="config.messages.form.clear"
                        class="relative after:absolute after:-inset-1.5 pointer-events-auto text-kore-muted-fg hover:text-kore-fg kore-transition kore-focus rounded-kore-sm"
                        @click="clear"
                    >
                        <X :class="CONTROL_ICON_SIZE[size]" aria-hidden="true" />
                    </button>
                    <ChevronDown class="text-kore-muted-fg kore-transition-base" :class="[CONTROL_ICON_SIZE[size], open && 'rotate-180']" aria-hidden="true" />
                </div>
            </div>

            <template v-else>
                <button
                    v-bind="{ ...comboboxAttrs, ...splitAttrs($attrs).aria }"
                    ref="trigger"
                    type="button"
                    class="w-full kore-control flex items-center justify-between gap-2 text-left"
                    :class="[CONTROL_SIZE[size], disabled ? 'cursor-not-allowed' : readonly ? ['cursor-default', READONLY] : 'cursor-pointer']"
                    @click="toggle"
                    @keydown="onKeydown"
                    @keyup="onKeyup"
                >
                    <!-- El slot puede no llevar texto: el valor se anuncia aparte. -->
                    <span v-if="hasValue && $slots.selected" class="flex-1 truncate min-w-0">
                        <span class="sr-only">{{ chips[0]!.label }}</span>
                        <span aria-hidden="true"><slot name="selected" :option="(chips[0]!.raw as Item)" :label="chips[0]!.label" /></span>
                    </span>
                    <span v-else :data-kore-placeholder="hasValue ? undefined : ''" class="flex-1 truncate min-w-0" :class="!hasValue && 'text-kore-muted-fg'">{{ hasValue ? chips[0]!.label : placeholder || '\u00a0' }}</span>
                    <span v-if="!locked" class="flex items-center gap-1 shrink-0">
                        <!-- El hueco del botón de limpiar, que va fuera por lo mismo que los chips. -->
                        <span v-if="canClear" :class="CONTROL_ICON_SIZE[size]" />
                        <ChevronDown class="text-kore-muted-fg kore-transition-base" :class="[CONTROL_ICON_SIZE[size], open && 'rotate-180']" aria-hidden="true" />
                    </span>
                </button>
                <button
                    v-if="canClear"
                    type="button"
                    :aria-label="config.messages.form.clear"
                    class="absolute top-1/2 -translate-y-1/2 after:absolute after:-inset-1.5 text-kore-muted-fg hover:text-kore-fg kore-transition kore-focus rounded-kore-sm"
                    :class="CLEAR_POSITION[size]"
                    @click="clear"
                >
                    <X :class="CONTROL_ICON_SIZE[size]" aria-hidden="true" />
                </button>
            </template>

            <Teleport v-if="mounted" to="body">
                <!-- Sin `role="listbox"` aquí: dentro va la caja de búsqueda, y un
                     listbox solo admite opciones y grupos. -->
                <div
                    v-shown="open"
                    ref="panel"
                    data-kore-layer
                    class="kore-pop fixed z-[9999] kore-panel flex flex-col overflow-hidden"
                    :style="{ zIndex: layer.z.value }"
                    @mousedown.stop
                    @keydown="onKeydown"
                >
                    <div v-if="isSearchable" class="p-2 border-b border-kore-border">
                        <input
                            ref="searchInput"
                            v-model="search"
                            type="text"
                            role="combobox"
                            autocomplete="off"
                            aria-autocomplete="list"
                            :aria-expanded="open"
                            :aria-controls="listId"
                            :aria-activedescendant="activeId"
                            :aria-label="config.messages.form.search"
                            :placeholder="`${config.messages.form.search}...`"
                            class="w-full rounded-kore-sm px-2.5 py-1.5 text-sm pointer-coarse:text-base kore-control"
                        />
                    </div>

                    <div v-if="$slots.header" class="border-b border-kore-border">
                        <slot name="header" :close="() => close(true)" :search />
                    </div>

                    <div v-if="selectable.length && !loading" class="p-1 border-b border-kore-border">
                        <button
                            type="button"
                            class="w-full px-2.5 py-1.5 text-left text-xs font-medium text-kore-primary-text hover:bg-kore-muted kore-transition kore-focus rounded-kore-sm"
                            @mousedown.prevent
                            @click="toggleAll"
                        >
                            {{ clearsAll ? config.messages.vue.deselect_all : config.messages.vue.select_all }}
                        </button>
                    </div>

                    <!-- Siempre presente: una región que aparece ya llena no se anuncia. -->
                    <div role="status" class="text-sm text-center text-kore-muted-fg">
                        <p v-if="loading" class="px-3 py-4">
                            <KoreSpinner class="size-4 inline-block mr-1" />
                            {{ config.messages.form.loading }}
                        </p>
                        <p v-else-if="failed && count === 0" class="px-3 pt-4 pb-2 text-kore-destructive-text">{{ config.messages.vue.load_error }}</p>
                        <p v-else-if="tooShort" class="px-3" :class="count === 0 ? 'py-4' : 'pt-2 text-xs'">{{ replaceText(config.messages.vue.min_search, { min: minSearch }) }}</p>
                        <div v-else-if="count === 0" class="px-4 py-4">
                            <slot name="empty" :search>{{ config.messages.form.no_options }}</slot>
                        </div>
                        <p v-if="createFailed" class="px-3 pt-2 text-xs text-kore-destructive-text">{{ config.messages.vue.action_error }}</p>
                        <!-- Se dice al llegar; verse, se ve siempre debajo: si saliera aquí, la lista bajaría bajo el ratón. -->
                        <p v-if="isFull" class="sr-only">{{ replaceText(config.messages.vue.max_reached, { max: max! }) }}</p>
                    </div>

                    <!-- `mousedown.prevent`: el foco se queda donde está el teclado. -->
                    <div
                        v-show="!loading && (count || failed)"
                        ref="scroller"
                        class="max-h-60 min-h-0 overflow-auto overscroll-contain p-1 [overflow-anchor:none]"
                        @scroll.passive="onScroll"
                        @mousedown.prevent
                    >
                        <div
                            :id="listId"
                            role="listbox"
                            :aria-labelledby="label ? `${fieldId}-label` : ($attrs['aria-labelledby'] as string | undefined)"
                            :aria-label="label ? undefined : ($attrs['aria-label'] as string | undefined)"
                            :aria-multiselectable="multiple ? 'true' : undefined"
                        >
                            <div v-if="view.before.value" role="presentation" :style="{ height: `${view.before.value}px` }" />
                            <div
                                v-for="section in sections"
                                :key="section.id"
                                :role="section.group === undefined ? 'presentation' : 'group'"
                                :aria-label="section.group"
                            >
                                <template v-for="{ row, at } in section.rows" :key="row.id">
                                    <!-- El nombre lo da el `aria-label` del grupo, que sigue aunque esta fila no esté pintada. -->
                                    <div v-if="!row.option" :data-row="at" role="presentation" class="px-2.5 pt-2 pb-1 text-xs font-medium text-kore-muted-fg truncate">
                                        <span aria-hidden="true">{{ row.group }}</span>
                                    </div>
                                    <div
                                        v-else
                                        :id="`${listId}-${row.id}`"
                                        :data-row="at"
                                        role="option"
                                        :aria-selected="isSelected(row.option)"
                                        :aria-disabled="isBlocked(row.option) ? 'true' : undefined"
                                        :aria-setsize="view.windowed.value ? count : undefined"
                                        :aria-posinset="view.windowed.value ? row.index + 1 : undefined"
                                        class="flex items-center gap-2 px-2.5 py-1.5 text-sm text-kore-fg kore-option"
                                        :class="[
                                            isSelected(row.option) && 'font-medium',
                                            active === row.index && 'bg-kore-accent',
                                            isBlocked(row.option) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
                                        ]"
                                        @click="choose(row.option)"
                                        @mousemove="!row.option.disabled && (active = row.index)"
                                    >
                                        <div v-if="$slots.option" class="flex-1 min-w-0">
                                            <slot
                                                name="option"
                                                :option="(row.option.raw as Item)"
                                                :label="row.option.label"
                                                :selected="isSelected(row.option)"
                                                :active="active === row.index"
                                                :disabled="isBlocked(row.option)"
                                            />
                                        </div>
                                        <template v-else>
                                            <img v-if="row.option.image" :src="row.option.image" alt="" class="size-6 rounded-full object-cover shrink-0" />
                                            <div class="flex-1 min-w-0">
                                                <span class="block truncate">{{ row.option.label }}</span>
                                                <span v-if="row.option.description" class="block text-xs font-normal text-kore-muted-fg truncate">{{ row.option.description }}</span>
                                            </div>
                                        </template>
                                        <Check v-if="isSelected(row.option)" class="size-4 shrink-0 text-kore-primary-text" aria-hidden="true" />
                                    </div>
                                </template>
                            </div>
                            <div v-if="view.after.value" role="presentation" :style="{ height: `${view.after.value}px` }" />

                            <div
                                v-if="canCreate"
                                :id="`${listId}-create`"
                                :data-row="rows.length"
                                role="option"
                                aria-selected="false"
                                :aria-busy="creating ? 'true' : undefined"
                                class="flex items-center gap-2 px-2.5 py-1.5 cursor-pointer text-sm kore-option text-kore-primary-text"
                                :class="active === filtered.length && 'bg-kore-accent'"
                                @click="create"
                                @mousemove="active = filtered.length"
                            >
                                <KoreSpinner v-if="creating" :class="CONTROL_ICON_SIZE[size]" class="shrink-0" />
                                <Plus v-else :class="CONTROL_ICON_SIZE[size]" class="shrink-0" aria-hidden="true" />
                                <span>{{ config.messages.form.create }} «<span class="font-medium">{{ search }}</span>»</span>
                            </div>
                        </div>

                        <div v-if="loadingMore || failed || hasMore" data-kore-pages class="flex items-center justify-center gap-2 px-2.5 py-1.5 text-xs text-kore-muted-fg">
                            <template v-if="loadingMore">
                                <KoreSpinner class="size-3.5" />
                                <span role="status">{{ config.messages.form.loading }}</span>
                            </template>
                            <template v-else>
                                <span v-if="failed && count" role="alert" class="text-kore-destructive-text">{{ config.messages.vue.load_error }}</span>
                                <button
                                    type="button"
                                    class="px-2 py-1 font-medium text-kore-primary-text hover:bg-kore-muted kore-transition kore-focus rounded-kore-sm"
                                    @click="failed ? retry() : loadMore()"
                                >
                                    {{ failed ? config.messages.vue.retry : config.messages.vue.load_more }}
                                </button>
                            </template>
                        </div>
                    </div>

                    <p v-if="multiple && max" aria-hidden="true" class="border-t border-kore-border px-3 py-1.5 text-center text-xs text-kore-muted-fg">{{ replaceText(config.messages.vue.max_reached, { max }) }}</p>

                    <div v-if="$slots.footer" class="border-t border-kore-border">
                        <slot name="footer" :close="() => close(true)" :search />
                    </div>
                </div>
            </Teleport>
        </div>
    </KoreField>
</template>
