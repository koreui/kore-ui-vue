/** Lo que se le cuenta a `KoreDataTable`: columnas, filtros, acciones y estado. */
import type { KoreColor, KoreIconSource, KoreSize } from '../config';
import type { KoreBadgeVariant, KoreTone } from './palette';
import type { KoreProgressColor } from './progress';
import type { KoreTableKey, KoreTableSort } from '../components/KoreTable.vue';
import type { KoreConfirmOptions } from '../composables/confirm';

export type KoreRowId = string | number;
export type KorePinSide = 'left' | 'right';

export interface KoreCellOption {
    value: string | number;
    label: string;
}

export interface KoreEditable<T> {
    /** De fábrica, según la columna: `number`, `select` si hay `options`, o `text`. */
    input?: 'text' | 'number' | 'email' | 'date' | 'textarea' | 'select';
    options?: readonly KoreCellOption[];
    /** Un texto es el error; sin él, vale. */
    validate?: (value: any, row: T) => string | null | undefined | false;
}

interface BaseColumn<T> {
    /** La propiedad de la fila. Con puntos, una de dentro: `cliente.nombre`. */
    key: KoreTableKey<T>;
    label?: string;
    align?: 'left' | 'center' | 'right';
    /** Píxeles. Se cumplen al pie de la letra con `layout="fixed"`. */
    width?: number;
    minWidth?: number;
    /** El texto que no cabe se recorta y se ve entero al pasar por encima. */
    maxWidth?: number;
    /** `false` no parte el texto en varias líneas. */
    wrap?: boolean;
    class?: string;
    sortable?: boolean;
    /** El campo por el que ordena el servidor, si no es `key`. */
    sortKey?: string;
    /** Se busca en ella cuando las filas están en el navegador. Si ninguna lo dice, en las de texto, insignia y enlace. */
    searchable?: boolean;
    /** No existe para el usuario: ni en la tabla ni en el menú de columnas. */
    hidden?: boolean;
    /** Empieza oculta, y se puede enseñar desde el menú de columnas. */
    deselected?: boolean;
    /** `false`: no se puede ocultar. */
    hideable?: boolean;
    pinned?: KorePinSide;
    /** Con `responsive="collapse"`, en estrecho pasa al desplegable de la fila. */
    collapse?: boolean;
    /** Lo que se escribe si no hay valor. */
    empty?: string;
    format?: (value: any, row: T) => string;
    /** Una segunda línea en la celda. */
    description?: (row: T) => string | null | undefined;
    descriptionPosition?: 'above' | 'below';
    copyable?: boolean;
    /** Convierte la celda en un enlace. */
    href?: (row: T) => string | null | undefined;
    newTab?: boolean;
    /** Se edita en su sitio. Se guarda con la prop `saveCell`. */
    editable?: boolean | KoreEditable<T>;
    /** Un total al pie. Con las filas en el navegador se calcula de todas las filtradas. */
    aggregate?: 'sum' | 'avg' | 'min' | 'max' | 'count' | ((rows: readonly T[]) => unknown);
    aggregateLabel?: string;
}

export interface KoreNumberFormat {
    decimals?: number;
    /** Código ISO 4217. */
    currency?: string;
    prefix?: string;
    suffix?: string;
    /** De fábrica, el de `form.number`. */
    locale?: string;
}

type Typed<T> =
    | { type?: 'text' }
    | ({ type: 'number' } & KoreNumberFormat)
    | {
          type: 'date';
          /** De fábrica, día, mes y año con todas sus cifras. */
          dateFormat?: Intl.DateTimeFormatOptions;
          /** «Hace 3 días». */
          relative?: boolean;
          tooltipFormat?: Intl.DateTimeFormatOptions;
          /** En la que se escriben los instantes. Una fecha sin zona se escribe tal cual. */
          timezone?: string;
          locale?: string;
      }
    | { type: 'boolean'; trueIcon?: KoreIconSource; falseIcon?: KoreIconSource; trueColor?: KoreTone; falseColor?: KoreTone; trueLabel?: string; falseLabel?: string; showLabel?: boolean; size?: KoreSize }
    | {
          type: 'badge';
          /** Un color por valor, o cómo se elige. */
          colors?: Record<string, KoreTone> | ((value: any, row: T) => KoreTone | undefined);
          icons?: Record<string, KoreIconSource>;
          labels?: Record<string, string>;
          variant?: KoreBadgeVariant;
          size?: KoreSize;
          dot?: boolean;
      }
    | { type: 'image'; /** Una foto a secas, sin iniciales de repuesto. */ plain?: boolean; name?: KoreTableKey<T> | ((row: T) => string); size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'; shape?: 'circle' | 'square' }
    | { type: 'link'; href: (row: T) => string | null | undefined; icon?: KoreIconSource; color?: KoreColor }
    | { type: 'color'; swatch?: KoreSize; shape?: 'circle' | 'rounded' | 'square'; showLabel?: boolean }
    | { type: 'progress'; max?: number; circle?: boolean; color?: KoreProgressColor; showValue?: boolean; striped?: boolean; size?: KoreSize }
    | { type: 'actions'; actions: readonly KoreRowAction<T>[] | ((row: T) => readonly KoreRowAction<T>[]); display?: 'dropdown' | 'inline'; icon?: KoreIconSource };

export type KoreColumn<T = any> = BaseColumn<T> & Typed<T>;

export interface KoreRowAction<T = any> {
    label: string;
    icon?: KoreIconSource;
    color?: Exclude<KoreColor, 'secondary'>;
    href?: (row: T) => string;
    newTab?: boolean;
    /** Puede tardar: mientras, la acción no se repite. */
    run?: (row: T) => unknown;
    /** Pregunta antes. Necesita `<KoreConfirm>` en el layout. */
    confirm?: string | KoreConfirmOptions | ((row: T) => string | KoreConfirmOptions);
    /** Esconde la acción. No es un permiso: eso lo comprueba el servidor. */
    hidden?: boolean | ((row: T) => boolean);
    disabled?: boolean | ((row: T) => boolean);
    /** Una línea antes. */
    separator?: boolean;
}

export interface KoreTableSelection<T = any> {
    /** Vacía si se han elegido todas las que coinciden: ahí manda `query`. */
    ids: KoreRowId[];
    /** Todas las que coinciden con la búsqueda y los filtros, también las de otras páginas. */
    all: boolean;
    count: number;
    /** Las elegidas que el navegador tiene delante. */
    rows: T[];
    query: KoreTableQuery;
}

export interface KoreBulkAction<T = any> {
    label: string;
    icon?: KoreIconSource;
    color?: Exclude<KoreColor, 'secondary'>;
    run: (selection: KoreTableSelection<T>) => unknown;
    /** `:count` es cuántas hay elegidas. */
    confirm?: string | KoreConfirmOptions;
    hidden?: boolean | ((selection: KoreTableSelection<T>) => boolean);
    separator?: boolean;
    /** Al terminar bien se quita la selección. `true` la deja. */
    keepSelection?: boolean;
}

interface BaseFilter {
    /** Su nombre en la dirección, y la propiedad de la fila si no hay `column`. */
    key: string;
    label: string;
    placeholder?: string;
    column?: string;
    hidden?: boolean;
    /** El texto de su pastilla. De fábrica, «Etiqueta: valor». */
    pill?: (value: any) => string;
    /** Cómo se filtra cuando las filas están en el navegador. */
    match?: (row: any, value: any) => boolean;
}

export type KoreTableFilter = BaseFilter &
    (
        | { type?: 'text' }
        | { type: 'select'; options: readonly KoreCellOption[]; searchable?: boolean }
        | { type: 'multiselect'; options: readonly KoreCellOption[]; searchable?: boolean; max?: number }
        | { type: 'boolean'; trueLabel?: string; falseLabel?: string }
        | { type: 'number'; operator?: '=' | '>=' | '<=' | '>' | '<'; min?: number; max?: number; step?: number }
        | { type: 'number-range'; min?: number; max?: number; step?: number }
        | { type: 'date'; minDate?: string; maxDate?: string }
        | { type: 'date-range'; minDate?: string; maxDate?: string }
    );

export type KoreNumberRange = {
    min: number | null;
    max: number | null;
};
/** Un número en `number-range`, una lista en `multiselect`, `[desde, hasta]` en `date-range`. */
export type KoreFilterValue = string | number | boolean | null | undefined | KoreNumberRange | (string | number | null)[];

/** `type` y no `interface`: así se puede mandar tal cual con el `router` de Inertia. */
export type KoreTableQuery = {
    search: string;
    /** El primero manda y los demás desempatan. */
    sorts: KoreTableSort[];
    filters: Record<string, KoreFilterValue>;
    page: number;
    perPage: number;
    /** El filtro guardado que está puesto. */
    preset: string | null;
    /** Solo con paginación por cursor. */
    cursor: string | null;
};

export interface KoreTablePreset {
    key: string;
    label: string;
    icon?: KoreIconSource;
    filters?: Record<string, KoreFilterValue>;
    sorts?: KoreTableSort[];
    search?: string;
    perPage?: number;
    count?: number;
    /** El que se pone al empezar, si las filas están en el navegador y no se da `query`. */
    default?: boolean;
    hidden?: boolean;
}

export interface KoreTableView {
    id: string;
    name: string;
    query: Pick<KoreTableQuery, 'search' | 'sorts' | 'filters' | 'perPage'>;
    hidden: string[];
    pins: Record<string, KorePinSide | null>;
}
