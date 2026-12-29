import { ChartLine, ChevronRight, Inbox } from '@lucide/vue';
import { inject, type Component, type InjectionKey } from 'vue';
import type { KoreModalSize } from './composables/modal-layout';
import { en } from './locale/en';
import { es, type KoreMessages } from './locale/es';
import type { KoreCarouselVisible } from './components/KoreCarousel.vue';
import type { KoreEditorTool } from './components/KoreEditor.vue';
import type { KorePaginationVariant } from './components/KorePagination.vue';
import type { KoreResultStatus } from './components/KoreResult.vue';
import type { KoreBreakpoint } from './composables/shell';
import type { KoreSpotlightSearch } from './composables/spotlight';
import type { KoreThemeMode } from './composables/theme';
import type { KoreBadgeVariant, KoreTone } from './utils/palette';
import type { KorePlacement } from './utils/floating';

export type KoreSize = 'sm' | 'md' | 'lg';
export type KoreColor = 'primary' | 'secondary' | 'success' | 'warning' | 'destructive' | 'info';
export type KoreButtonVariant = 'solid' | 'outline' | 'ghost' | 'soft' | 'link';
/** Un componente de icono, o el nombre con el que se registró en `createKoreUi({ icons })`. */
export type KoreIconSource = Component | string;
export type KoreToastPosition =
    | 'top-left' | 'top-center' | 'top-right'
    | 'bottom-left' | 'bottom-center' | 'bottom-right';

/** Banderas de aspecto. `null` es «no opino». */
export type KoreLook = {
    bordered: boolean | null;
    shadow: boolean | null;
    padding: boolean | null;
    compact: boolean | null;
};

/** Los ajustes de `config/kore-ui.php`. Las diferencias están en `docs/venir-de-livewire.md`. */
export interface KoreConfig {
    messages: KoreMessages;
    icons: Record<string, Component>;
    /** Con qué se pinta lo que tiene `href`. Con el `Link` de Inertia, navega sin recargar. */
    link: Component | string;
    /** La dirección de la página. Con Inertia, `() => usePage().url`: el servidor la necesita para marcar el menú. */
    currentUrl: (() => string) | null;
    /** `false` apaga el movimiento en toda la aplicación. */
    motion: boolean;
    ui: {
        size: KoreSize;
        /** El aspecto de todas las superficies a la vez. */
        look: KoreLook;
        button: { variant: KoreButtonVariant; color: KoreColor };
        accordion: { variant: 'bordered' | 'flush' | 'separated' };
        alert: { variant: KoreBadgeVariant };
        avatar: { shape: 'circle' | 'square' };
        badge: { variant: KoreBadgeVariant };
        boolean: { trueIcon: KoreIconSource | null; falseIcon: KoreIconSource | null; trueColor: KoreTone; falseColor: KoreTone };
        card: Pick<KoreLook, 'bordered' | 'shadow' | 'padding'>;
        carousel: {
            autoplay: boolean;
            /** Milisegundos. */
            interval: number;
            loop: boolean;
            pauseOnHover: boolean;
            showIndicators: boolean;
            showNavigation: boolean;
            numVisible: KoreCarouselVisible;
            /** Píxeles entre diapositivas. */
            gap: number;
        };
        chip: { variant: KoreBadgeVariant };
        clipboard: { variant: 'input' | 'inline' | 'icon' };
        descriptions: { size: KoreSize; columns: 1 | 2 | 3; layout: 'horizontal' | 'vertical'; bordered: boolean | null };
        divider: { type: 'solid' | 'dashed' | 'dotted' };
        /** `null`, el de `ui.size`. */
        icon: { size: KoreSize | null };
        /** `width`: el de `KoreDropdown`. */
        dropdown: { position: KorePlacement; width: 'auto' | 'sm' | 'md' | 'lg' | number };
        loading: { type: 'spinner' | 'dots' | 'pulse' };
        pageLoading: { type: 'spinner' | 'dots' | 'pulse'; blur: boolean; text: string | null };
        progress: { size: KoreSize; color: KoreTone | 'auto' };
        skeleton: { animation: 'shimmer' | 'pulse' | 'none' };
        kanban: { columnWidth: string };
        sortable: { handle: boolean };
        splitter: { orientation: 'horizontal' | 'vertical'; gutterSize: number };
        transfer: { searchable: boolean };
        stats: Pick<KoreLook, 'bordered' | 'shadow' | 'padding'> & { variant: 'default' | 'compact'; animated: boolean };
        stepper: { variant: 'horizontal' | 'vertical' | 'compact'; linear: boolean };
        tab: { variant: 'line' | 'pill' | 'enclosed' };
        table: Pick<KoreLook, 'bordered' | 'shadow' | 'compact'> & { density: 'compact' | 'normal' | 'relaxed' };
        timeline: { variant: 'left' | 'right' | 'alternate' };
        toolbar: { variant: 'default' | 'bordered' };
        speedDial: { icon: KoreIconSource | null; direction: 'up' | 'down' | 'left' | 'right'; size: KoreSize };
        kbd: { size: KoreSize; variant: 'raised' | 'flat' };
        prose: { size: KoreSize };
        result: { status: KoreResultStatus };
        /** `delay`, en milisegundos. */
        tooltip: { position: KorePlacement; delay: number };
    };
    form: {
        size: KoreSize;
        select: { debounce: number; minSearch: number };
        textarea: { rows: number };
        password: { toggleable: boolean; strength: boolean; minLength: number };
        number: {
            /** Código ISO 4217. */
            currency: string;
            /** Etiqueta BCP 47 con la que se escriben los números: `es-MX`, `de-DE`. */
            locale: string;
            /** Decimales. `null` los deduce de la moneda o del `step`. */
            precision: number | null;
        };
        /** Fechas y horas: `KoreDatepicker` y `KoreTimePicker`. */
        datepicker: {
            /** De fábrica, el mismo de los números. */
            locale: string;
            /** 0 es domingo. */
            startOfWeek: number;
            timeFormat: '24' | '12';
        };
        maskable: {
            /** El hueco del marcador de posición. */
            slotChar: string;
            /** Vaciar al salir un campo a medias. */
            autoClear: boolean;
            /** El v-model lleva los literales de la máscara. */
            emitFormatted: boolean;
        };
        colorPicker: { columns: number; allowCustom: boolean };
        editor: {
            toolbar: readonly KoreEditorTool[];
            minHeight: string;
            /** `null` crece sin límite. */
            maxHeight: string | null;
            /** Milisegundos. */
            debounce: number;
        };
        rating: { stars: number; clearable: boolean };
        /** `max: null`, sin máximo. */
        keyValue: { addable: boolean; deletable: boolean; reorderable: boolean; max: number | null };
        /** Filas mínimas y máximas; `null`, sin máximo. */
        repeater: { min: number; max: number | null };
        upload: {
            /** MB por archivo; `null`, sin límite en el navegador. */
            maxSize: number | null;
            autoUpload: boolean;
            /** Cuántos se suben a la vez. */
            parallel: number;
            retryable: boolean;
            maxRetries: number;
            /** Milisegundos. */
            retryDelay: number;
        };
    };
    overlay: { size: KoreModalSize; closeOnClickAway: boolean; closeOnEscape: boolean; backdropBlur: boolean };
    toast: {
        position: KoreToastPosition;
        /** Segundos; 0 lo deja fijo. */
        timeout: number;
        dismissible: boolean;
        maxVisible: number;
        expandDelay: number;
        collapseDelay: number;
        swipeToDismiss: boolean;
        /** Lleva el foco a los avisos, y otra vez de vuelta. `false` lo quita. */
        hotkey: string | false;
    };
    confirm: { size: KoreSize; closeOnEscape: boolean; closeOnClickAway: boolean };
    /** `KoreDataTable`. */
    datatable: {
        perPage: number;
        perPageOptions: readonly number[];
        density: 'compact' | 'normal' | 'relaxed';
        /** `fixed` hace exactos los `width` de las columnas. */
        layout: 'auto' | 'fixed';
        paginator: KorePaginationVariant;
        /** Milisegundos sin escribir antes de buscar. */
        searchDebounce: number;
        filterLayout: 'popover' | 'slide-down' | 'inline' | 'drawer';
        columnSelect: boolean;
        columnMenu: boolean;
        savedViews: boolean;
        responsive: 'scroll' | 'collapse' | 'card';
        /** El ancho de la tabla, no el de la ventana, en píxeles. */
        breakpoint: number;
        /** Filas como mucho en el CSV que se hace en el navegador. */
        exportMaxRows: number;
        emptyIcon: KoreIconSource;
    };
    chart: {
        /** Una medida CSS. */
        height: string;
        /** Cuántas marcas buscar en el eje del dato. Es una pista. */
        ticks: number;
        /** Lo mismo en un eje X de fechas o de números. */
        xTicks: number;
        /** Cuántas etiquetas como mucho en un eje de categorías. */
        maxXLabels: number;
        /** De 0 a 1, lo que queda libre de cada banda entre barras. */
        barPadding: number;
        /** Hasta cuántas filas lleva la tabla que leen los lectores de pantalla. */
        tableMaxRows: number;
        /** La zona de las fechas con hora. Fija, y no la del navegador: el servidor no la conoce. */
        timezone: string;
        /** De fábrica, los de `form.number`. */
        locale: string;
        currency: string;
        /** Atenuar las demás porciones de un donut o etapas de un embudo al pasar por una. */
        highlight: boolean;
        emptyIcon: KoreIconSource;
    };
    /** El de la primera visita. */
    theme: { default: KoreThemeMode };
    shell: {
        sidebar: {
            collapsible: boolean;
            collapsed: boolean;
            width: string;
            collapsedWidth: string;
            /** Por debajo, la barra es un cajón. */
            breakpoint: KoreBreakpoint;
            /** Recordar si está reducida, en la cookie `kore_sidebar`. */
            persist: boolean;
            /** Marcar sola la página actual. */
            smart: boolean;
            overlay: boolean;
            rail: boolean;
            expandOnHover: boolean;
            badgeMax: number;
            placement: 'left' | 'right';
        };
        navbar: { sticky: boolean; bordered: boolean | null };
    };
    breadcrumbs: { separator: string | Component; size: 'xs' | KoreSize; jsonLd: boolean | string };
    spotlight: {
        /** La tecla que la abre, con Ctrl o ⌘. `false`, ninguna. */
        shortcut: string | false;
        /** Sin él, el texto del idioma. */
        placeholder: string | null;
        /** Dónde buscar además en el servidor, si no lo dice el componente. */
        search: KoreSpotlightSearch | undefined;
        showResultsWithoutInput: boolean;
        showRecent: boolean;
        recentCount: number;
        maxHistory: number;
        maxResults: number;
        /** Milisegundos. */
        debounce: number;
    };
}

type DeepPartial<T> = { [K in keyof T]?: T[K] extends Record<string, unknown> ? DeepPartial<T[K]> : T[K] };

export type KoreOptions = DeepPartial<Omit<KoreConfig, 'messages' | 'icons' | 'link' | 'currentUrl' | 'breadcrumbs'>> & {
    link?: Component | string;
    currentUrl?: () => string;
    /** Las que leyó el servidor. Sin ellas, con SSR la barra y el tema se colocan al hidratar. */
    cookies?: { kore_sidebar?: string | null; kore_theme?: string | null } | null;
    breadcrumbs?: Partial<KoreConfig['breadcrumbs']>;
    /** Paquete de textos. De fábrica, español. */
    locale?: 'es' | 'en' | KoreMessages;
    /** Textos sueltos que sustituyen a los del paquete. */
    messages?: { [G in keyof KoreMessages]?: Partial<KoreMessages[G]> };
    icons?: Record<string, Component>;
};

export function resolveConfig(options: KoreOptions = {}): KoreConfig {
    const base = typeof options.locale === 'object' ? options.locale : options.locale === 'en' ? en : es;

    return {
        messages: {
            form: { ...base.form, ...options.messages?.form },
            ui: { ...base.ui, ...options.messages?.ui },
            confirm: { ...base.confirm, ...options.messages?.confirm },
            datatable: { ...base.datatable, ...options.messages?.datatable },
            vue: { ...base.vue, ...options.messages?.vue },
        },
        icons: options.icons ?? {},
        link: options.link ?? 'a',
        currentUrl: options.currentUrl ?? null,
        motion: options.motion ?? true,
        ui: {
            size: options.ui?.size ?? 'md',
            look: { bordered: null, shadow: null, padding: null, compact: null, ...options.ui?.look },
            button: { variant: 'solid', color: 'primary', ...options.ui?.button },
            accordion: { variant: 'bordered', ...options.ui?.accordion },
            alert: { variant: 'soft', ...options.ui?.alert },
            avatar: { shape: 'circle', ...options.ui?.avatar },
            badge: { variant: 'soft', ...options.ui?.badge },
            boolean: { trueIcon: null, falseIcon: null, trueColor: 'success', falseColor: 'destructive', ...options.ui?.boolean },
            card: { bordered: null, shadow: null, padding: null, ...options.ui?.card },
            carousel: { autoplay: false, interval: 5000, loop: true, pauseOnHover: true, showIndicators: true, showNavigation: true, numVisible: 1, gap: 16, ...options.ui?.carousel },
            chip: { variant: 'soft', ...options.ui?.chip },
            clipboard: { variant: 'input', ...options.ui?.clipboard },
            descriptions: { size: 'md', columns: 1, layout: 'horizontal', bordered: null, ...options.ui?.descriptions },
            divider: { type: 'solid', ...options.ui?.divider },
            dropdown: { position: 'bottom-start', width: 'auto', ...options.ui?.dropdown },
            icon: { size: null, ...options.ui?.icon },
            loading: { type: 'spinner', ...options.ui?.loading },
            pageLoading: { type: 'spinner', blur: true, text: null, ...options.ui?.pageLoading },
            progress: { size: 'md', color: 'primary', ...options.ui?.progress },
            skeleton: { animation: 'shimmer', ...options.ui?.skeleton },
            kanban: { columnWidth: '18rem', ...options.ui?.kanban },
            sortable: { handle: false, ...options.ui?.sortable },
            splitter: { orientation: 'horizontal', gutterSize: 8, ...options.ui?.splitter },
            transfer: { searchable: true, ...options.ui?.transfer },
            stats: { variant: 'default', animated: true, bordered: null, shadow: null, padding: null, ...options.ui?.stats },
            stepper: { variant: 'horizontal', linear: false, ...options.ui?.stepper },
            tab: { variant: 'line', ...options.ui?.tab },
            table: { density: 'normal', bordered: null, shadow: null, compact: null, ...options.ui?.table },
            timeline: { variant: 'left', ...options.ui?.timeline },
            toolbar: { variant: 'default', ...options.ui?.toolbar },
            speedDial: { icon: null, direction: 'up', size: 'sm', ...options.ui?.speedDial },
            kbd: { size: 'md', variant: 'raised', ...options.ui?.kbd },
            prose: { size: 'md', ...options.ui?.prose },
            result: { status: 'info', ...options.ui?.result },
            tooltip: { position: 'top', delay: 200, ...options.ui?.tooltip },
        },
        form: {
            size: options.form?.size ?? 'md',
            select: { debounce: 300, minSearch: 2, ...options.form?.select },
            textarea: { rows: 4, ...options.form?.textarea },
            password: { toggleable: true, strength: false, minLength: 8, ...options.form?.password },
            // Fijo y no el del navegador: el servidor no lo conoce y el SSR pintaría otro texto.
            number: { currency: 'USD', locale: base === en ? 'en' : 'es', precision: null, ...options.form?.number },
            datepicker: {
                locale: options.form?.number?.locale ?? (base === en ? 'en' : 'es'),
                startOfWeek: 1,
                timeFormat: '24',
                ...options.form?.datepicker,
            },
            maskable: { slotChar: '_', autoClear: false, emitFormatted: false, ...options.form?.maskable },
            colorPicker: { columns: 8, allowCustom: true, ...options.form?.colorPicker },
            editor: {
                toolbar: [
                    'bold', 'italic', 'underline', 'strike', '|', 'h2', 'h3', '|', 'ul', 'ol', 'quote', 'pre', '|',
                    'left', 'center', 'right', '|', 'link', 'unlink', 'image', '|', 'clear', 'undo', 'redo', 'fullscreen',
                ],
                minHeight: '12rem',
                maxHeight: null,
                debounce: 0,
                ...options.form?.editor,
            },
            rating: { stars: 5, clearable: true, ...options.form?.rating },
            keyValue: { addable: true, deletable: true, reorderable: false, max: null, ...options.form?.keyValue },
            repeater: { min: 0, max: null, ...options.form?.repeater },
            upload: { maxSize: null, autoUpload: true, parallel: 3, retryable: false, maxRetries: 3, retryDelay: 2000, ...options.form?.upload },
        },
        overlay: { size: '2xl', closeOnClickAway: true, closeOnEscape: true, backdropBlur: false, ...options.overlay },
        toast: {
            position: 'top-right',
            timeout: 5,
            dismissible: true,
            maxVisible: 5,
            expandDelay: 150,
            collapseDelay: 300,
            swipeToDismiss: true,
            hotkey: 'F8',
            ...options.toast,
        },
        confirm: { size: 'md', closeOnEscape: true, closeOnClickAway: false, ...options.confirm },
        datatable: {
            perPage: 25,
            perPageOptions: [10, 25, 50, 100],
            density: 'normal',
            layout: 'auto',
            paginator: 'default',
            searchDebounce: 300,
            filterLayout: 'popover',
            columnSelect: true,
            columnMenu: true,
            savedViews: false,
            responsive: 'scroll',
            breakpoint: 768,
            exportMaxRows: 10_000,
            emptyIcon: Inbox,
            ...options.datatable,
        },
        chart: {
            height: '16rem',
            ticks: 5,
            xTicks: 6,
            maxXLabels: 12,
            barPadding: 0.2,
            tableMaxRows: 500,
            timezone: 'UTC',
            locale: options.form?.number?.locale ?? (base === en ? 'en' : 'es'),
            currency: options.form?.number?.currency ?? 'USD',
            highlight: true,
            emptyIcon: ChartLine,
            ...options.chart,
        },
        theme: { default: 'system', ...options.theme },
        shell: {
            sidebar: {
                collapsible: true,
                collapsed: false,
                width: '16rem',
                collapsedWidth: '4rem',
                breakpoint: 'lg',
                persist: true,
                smart: true,
                overlay: true,
                rail: false,
                expandOnHover: false,
                badgeMax: 99,
                placement: 'left',
                ...options.shell?.sidebar,
            },
            navbar: { sticky: true, bordered: null, ...options.shell?.navbar },
        },
        breadcrumbs: { separator: ChevronRight, size: 'md', jsonLd: false, ...options.breadcrumbs },
        spotlight: {
            shortcut: 'k',
            placeholder: null,
            search: undefined,
            showResultsWithoutInput: true,
            showRecent: true,
            recentCount: 5,
            maxHistory: 10,
            maxResults: 50,
            debounce: 300,
            ...options.spotlight,
        },
    };
}

export const KORE_CONFIG: InjectionKey<KoreConfig> = Symbol('kore-config');

/** Constante e inmutable, así que compartirla entre peticiones de SSR no filtra nada. */
const DEFAULTS = resolveConfig();

export function useKoreConfig(): KoreConfig {
    return inject(KORE_CONFIG, DEFAULTS);
}
