# KoreDataTable

Una tabla con búsqueda, filtros, orden, páginas, selección, acciones y edición. Para pintar filas y nada más, usa [KoreTable](../ui/table.md).

## Con las filas en el navegador

Con una lista lo hace todo sin pedir nada:

```vue
<script setup lang="ts">
const columns: KoreColumn<Producto>[] = [
    { key: 'nombre', label: 'Producto', sortable: true },
    { key: 'precio', label: 'Precio', type: 'number', currency: 'MXN', sortable: true },
    { key: 'existencias', label: 'Existencias', type: 'number', aggregate: 'sum' },
];
</script>

<template><KoreDataTable caption="Productos" :columns :rows="productos" exporter /></template>
```

## Con el servidor

Con un paginador de Laravel, cada cambio es una visita de Inertia que queda en la dirección: se puede recargar, compartir y volver atrás. Si la página pedida ya no existe, se pide la última que haya.

```vue
<script setup lang="ts">
import { useTableVisit } from '@kore-ui/vue/inertia';

const filters: KoreTableFilter[] = [
    { key: 'pais', label: 'País', type: 'multiselect', options: paises },
    { key: 'saldo', label: 'Saldo', type: 'number-range' },
    { key: 'alta', label: 'Alta', type: 'date-range' },
];
const tabla = useTableVisit({ filters, only: ['clientes'] });
</script>

<template><KoreDataTable v-bind="tabla" caption="Clientes" :columns :rows="clientes" /></template>
```

| Opción | Descripción |
|---|---|
| `filters` | Los de la tabla. `v-bind` se los pasa |
| `only` | Las props que se vuelven a pedir. Sin ella, todas |
| `defaults` | `{ perPage, sorts }`: lo que el servidor hace si no se le dice nada. No se escribe en la dirección, y ese orden no se suma al que elija el usuario |
| `name` | Un prefijo, si hay varias tablas en la página: `altas_page` |
| `visit` | Lo demás que admite `router.get` |

`tabla.reload()` vuelve a pedir lo mismo.

### Lo que recibe Rust

| Parámetro | Ejemplo |
|---|---|
| Búsqueda | `q=ana` |
| Orden | `sort=-saldo,nombre` (`-` es de mayor a menor) |
| `text`, `select`, `number`, `date` | `rol=admin` |
| `boolean` | `activo=1`, `activo=0` |
| `multiselect` | `pais[]=1&pais[]=2` |
| `number-range` | `saldo_min=100&saldo_max=500` |
| `date-range` | `alta_from=2026-01-01&alta_to=2026-01-31` |
| Páginas | `page=2&per_page=50`, o `cursor=…` |
| Filtro guardado | `preset=deudores` |

Por eso un filtro no se puede llamar `q`, `sort`, `page`, `per_page`, `preset` ni `cursor`, ni como el extremo de otro (`saldo_min`). En desarrollo se avisa.

```rust
#[laravel::query]
pub struct Filtros {
    q: Option<String>,
    sort: Option<String>,
    #[default = 25]
    #[validate(min_value(1), max_value(100))]
    per_page: u32,
    #[default]
    pais: Vec<u32>,
    saldo_min: Option<f64>,
    saldo_max: Option<f64>,
}
```

Lo que llega lo puede escribir cualquiera: compara el campo de `sort` con una lista cerrada y pon tope a `per_page`.

## Columnas

| Clave | Descripción |
|---|---|
| `key`, `label`, `align`, `class` | `key` admite puntos: `cliente.nombre` |
| `type` | Abajo. De fábrica, `text` |
| `sortable`, `sortKey` | `sortKey` es el campo del servidor, si no es `key` |
| `searchable` | En el navegador, dónde se busca. Si ninguna lo dice, en las de texto, insignia y enlace |
| `width`, `minWidth`, `maxWidth`, `wrap` | En píxeles. Con `maxWidth` el texto se recorta |
| `format`, `empty` | Qué se escribe, y qué si no hay valor |
| `description`, `descriptionPosition` | Una segunda línea, debajo o encima |
| `href`, `newTab`, `copyable` | |
| `pinned` | `left` o `right`: no se mueve al desplazarse. En estrecho se sueltan las que taparían a las demás |
| `hidden`, `deselected`, `hideable` | No existe; empieza oculta; no se puede ocultar |
| `collapse` | Pasa al desplegable en estrecho |
| `editable` | [Edición](#editar-una-celda) |
| `aggregate`, `aggregateLabel` | Total al pie: `sum`, `avg`, `min`, `max`, `count` o una función |

| `type` | Opciones propias |
|---|---|
| `number` | `decimals`, `currency`, `prefix`, `suffix`, `locale` |
| `date` | `dateFormat`, `relative`, `tooltipFormat`, `timezone`, `locale` |
| `boolean` | `trueIcon`, `falseIcon`, `trueColor`, `falseColor`, `trueLabel`, `falseLabel`, `showLabel`, `size` |
| `badge` | `colors`, `icons`, `labels`, `variant`, `size`, `dot` |
| `image` | `name`, `size`, `shape`, `plain` |
| `link` | `href`, `icon`, `color` |
| `color` | `swatch`, `shape`, `showLabel` |
| `progress` | `max`, `circle`, `color`, `showValue`, `striped`, `size` |
| `actions` | `actions`, `display` (`dropdown` o `inline`), `icon` |

Para cualquier otra cosa, el slot `cell-<key>`.

En las fechas sirven `min`, `max` y `count`. Con el servidor, los totales los calcula él: `:aggregates="{ saldo: 1200 }"`. En el navegador se suma lo filtrado, no solo la página.

## Filtros

`type` es `text`, `select`, `multiselect`, `boolean`, `number`, `number-range`, `date` o `date-range`. Todos llevan `key`, `label`, `placeholder`, `hidden`, `pill` (el texto de su pastilla) y, para filtrar en el navegador, `column` o `match(fila, valor)`. Los de elegir llevan `options`, siempre `[{ value, label }]`; los numéricos admiten `step`, y los de fecha, `minDate` y `maxDate`. En `number`, `operator` compara con `=`, `>=`, `<=`, `>` o `<`. En el navegador, los de fecha buscan el día que se ve, en la zona de su columna.

`filter-layout` los pone en un `popover`, desplegables bajo la barra (`slide-down`), siempre a la vista (`inline`) o en un cajón (`drawer`).

Los filtros guardados son `presets`: `{ key, label, icon, filters, sorts, search, perPage, count, default }`.

## Selección y acciones

`selectable` pone las casillas; si hay `bulkActions`, ya vienen. Una función dice qué filas se pueden elegir. Mayús+clic elige un tramo. Lo elegido se conserva al cambiar de página, y se suelta al buscar o filtrar. Desmarcar una fila después de «Seleccionar las 1000» deja elegidas solo las demás de la página: así una acción nunca alcanza a la que se ha quitado.

```ts
const bulkActions: KoreBulkAction<Cliente>[] = [
    {
        label: 'Borrar',
        icon: Trash2,
        color: 'destructive',
        confirm: { title: '¿Borrar :count clientes?', type: 'destructive' },
        run: ({ ids, all, query }) =>
            visitAsync((visita) => router.delete('/clientes', { data: all ? { filtros: query } : { ids }, ...visita })),
    },
];
```

`all` es `true` si se han elegido todas las que coinciden, también las que no se han cargado: entonces `ids` va vacía y manda `query`. Si una acción no puede con eso, escóndela con `hidden: ({ all }) => all`. Al terminar bien se quita la selección; con `keepSelection: true` se queda.

Las acciones de una fila son una columna `type: 'actions'`, con `label`, `icon`, `color`, `href` o `run`, `confirm`, `hidden`, `disabled` y `separator`. `confirm` necesita `<KoreConfirm />` en el layout. Esconder una acción no es un permiso: compruébalo en el servidor.

## Editar una celda

```vue
<KoreDataTable :columns :rows="clientes" :save-cell="guardar" />
```

```ts
{ key: 'nombre', label: 'Nombre', editable: { validate: (v) => (v ? null : 'Escribe un nombre') } }

const guardar = (cliente: Cliente, campo: string, valor: unknown) =>
    visitAsync((visita) => router.patch(`/clientes/${cliente.id}`, { [campo]: valor as string }, { async: true, preserveState: true, preserveScroll: true, ...visita }));
```

`async` es necesario: sin él, Inertia cancela un guardado en cuanto se guarda otra celda o se cambia de página, y la tabla lo da por fallido.

Intro y salir de la celda guardan, y Escape lo deja. Si no se ha cambiado el texto, no se guarda nada. Si el servidor lo rechaza, la celda se abre otra vez con lo escrito y el motivo. Si llegan datos nuevos mientras se escribe, la celda sigue abierta; si su fila ya no viene en ellos, se cierra sin guardar. En una fecha con hora se edita el día, y se guarda sin la hora. `editable.input` es `text`, `number`, `email`, `date`, `textarea` o `select`; una columna `boolean` se cambia con un interruptor.

## Exportar

`exporter` descarga un CSV de lo filtrado cuando las filas están en el navegador, hasta `datatable.exportMaxRows`. Con el servidor, una función:

```ts
const exportar = (formato: string, { query, columns, selection }: KoreTableExport) => window.open(`/clientes/exportar?formato=${formato}`);
```

`export-formats` son los que se ofrecen, y `file-name` el nombre. Van las columnas que se ven; con `export-hidden`, también las que el usuario ha ocultado. Un texto que empiece por `=`, `+`, `-` o `@` sale con un apóstrofo delante, para que Excel no lo ejecute; los números negativos, no.

## Props

| Prop | De fábrica | Descripción |
|---|---|---|
| `columns` | — | |
| `rows` | — | Lista o paginador (`paginate`, `simple_paginate`, `cursor_paginate`). Sin nada, la silueta |
| `rowKey` | `id` | Propiedad o función |
| `rowClass` | — | |
| `caption` | — | El nombre de la tabla |
| `searchable`, `searchPlaceholder` | `true` | |
| `multiSort` | `true` | Ordenar por varias columnas |
| `defaultSorts` | — | El orden con el que empieza el servidor. Lo pone `useTableVisit` |
| `paginated` | `true` | `false`, todas seguidas |
| `perPageOptions`, `paginatorVariant` | `datatable` | `default`, `simple`, `compact` o `minimal` |
| `filtersOpen` | `false` | Con `slide-down`, empieza abierto |
| `columnSelect`, `columnMenu` | `true` | Elegir columnas, y el menú de cada cabecera |
| `savedViews` | `false` | El usuario guarda sus vistas con nombre. Repetir un nombre sustituye la vista |
| `stateKey` | — | Recuerda columnas y vistas en el navegador |
| `density`, `layout` | `datatable` | |
| `maxHeight` | — | Con él, la cabecera se queda fija |
| `striped`, `hoverable`, `bordered`, `shadow` | | [Aspecto](../ui/look.md) |
| `responsive` | `scroll` | `collapse` pliega columnas; `card` hace una ficha por fila |
| `breakpoint` | `768` | El ancho de la tabla, no el de la ventana |
| `loading`, `emptyText`, `emptyIcon`, `animated` | | |

`v-model:query`, `v-model:selected`, `v-model:all-selected`, `v-model:hidden`, `v-model:pins` y `v-model:views` son opcionales. Los valores de fábrica se cambian en `createKoreUi({ datatable: { … } })`.

Sin Inertia, `readTableQuery()` y `writeTableQuery()` leen y escriben el estado en la dirección, con los mismos nombres.

Eventos: los de `v-model`, y `correct-page` cuando la página pedida ya no existe, justo antes de pedir la última que hay.

Slots: `cell-<key>`, `header-<key>`, `filter-<key>` (`filter`, `value`, `set`), `detail` (lo que se despliega bajo la fila), `bulk`, `empty`, `before-toolbar`, `after-toolbar`, `toolbar-end` y `after-table`.

Con un `ref`: `query`, `update()`, `selection()`, `clearSelection()` y `exportAs()`.

## Teclado

`↑` y `↓` recorren las filas y `←` y `→`, sus celdas. `Espacio` elige la fila (con Mayús, un tramo), `Intro` abre o edita la celda marcada, `/` va al buscador y `Escape` deja de recorrer.

De `datatable` en la configuración salen también `searchDebounce` (`300` ms sin escribir antes de buscar) y `filterLayout` (`popover`).

## Diferencias con kore-ui

- Las consultas las hace tu servidor: aquí no hay clase PHP. Por eso las columnas y los filtros se escriben en TypeScript.
- Las vistas se guardan en el navegador con `stateKey`; para tenerlas en tu base de datos, usa `v-model:views`.
- Excel y PDF los hace el servidor, con `exporter`.
- Con las filas en el navegador, los textos con números se ordenan por su número: «Usuario 6» va antes que «Usuario 521». Una base de datos los pone al revés.
- Se copia con el botón de la celda, no pulsando el texto. Un sí/no editable se ve igual que uno que no lo es.

Nuevo: funciona también sin servidor, con tipos por columna, celdas que se editan con teclado, detalle por fila y cursor.
