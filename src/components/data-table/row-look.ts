import type { TableColumn } from '../../composables/table-columns';

/** Lo que comparten todas las filas de una tabla. */
export interface RowLook {
    readonly columns: readonly TableColumn[];
    readonly collapsed: readonly TableColumn[];
    readonly cell: string;
    readonly canExpand: boolean;
    readonly span: number;
    readonly tone: { striped?: boolean; hoverable?: boolean; rowClass?: (row: any, index: number) => unknown };
    alignOf(column: TableColumn): string;
    pinClass(key: string): string;
    pinStyle(key: string): Record<string, string> | undefined;
}
