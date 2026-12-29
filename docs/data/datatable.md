# KoreDataTable

Tabla con búsqueda, filtros, orden, páginas, selección, acciones, edición y exportación. Trabaja con una lista que ya está en el navegador o con un paginador de Laravel. Para pintar filas y nada más, usa [KoreTable](../ui/table.md).

## Uso básico

Con una lista en `rows`, la tabla busca, ordena, filtra y pagina en el navegador:

```vue
<script setup lang="ts">
import { KoreDataTable, type KoreColumn } from '@kore-ui/vue';

interface Producto {
    id: number;
    nombre: string;
    precio: number;
    existencias: number;
}

defineProps<{ productos: Producto[] }>();

const columns: KoreColumn<Producto>[] = [
    { key: 'nombre', label: 'Producto', sortable: true },
    { key: 'precio', label: 'Precio', type: 'number', currency: 'MXN', sortable: true },
    { key: 'existencias', label: 'Existencias', type: 'number', aggregate: 'sum' },
];
</script>

<template>
    <KoreDataTable caption="Productos" :columns :rows="productos" />
</template>
```

Cada fila se identifica por su `id`. Si se llama de otra forma, dilo con `row-key="codigo"` o con una función. Mientras `rows` sea `null` o `undefined`, se ve la silueta de la tabla.

## Con el servidor

Con un paginador de Laravel (`paginate`, `simple_paginate` o `cursor_paginate`) en `rows`, la tabla no busca ni ordena: pide cada cambio. `useTableVisit()` lo convierte en una visita de Inertia que queda en la dirección, así que se puede recargar, compartir y volver atrás.

```vue
<script setup lang="ts">
import { KoreDataTable, type KoreColumn, type KorePaginator, type KoreTableFilter } from '@kore-ui/vue';
import { useTableVisit } from '@kore-ui/vue/inertia';

interface Cliente {
    id: number;
    nombre: string;
    pais: number;
    saldo: number;
    alta: string;
}

defineProps<{ clientes: KorePaginator<Cliente> }>();

const filters: KoreTableFilter[] = [
    { key: 'pais', label: 'País', type: 'multiselect', options: [{ value: 1, label: 'México' }, { value: 2, label: 'España' }] },
    { key: 'saldo', label: 'Saldo', type: 'number-range' },
    { key: 'alta', label: 'Alta', type: 'date-range' },
];
const tabla = useTableVisit({ filters, only: ['clientes'] });

const columns: KoreColumn<Cliente>[] = [
    { key: 'nombre', label: 'Nombre', sortable: true },
    { key: 'saldo', label: 'Saldo', type: 'number', currency: 'MXN', sortable: true },
    { key: 'alta', label: 'Alta', type: 'date', sortable: true },
];
</script>

<template>
    <KoreDataTable v-bind="tabla" caption="Clientes" :columns :rows="clientes" />
</template>
```

Opciones de `useTableVisit()`:

| Opción | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `filters` | `KoreTableFilter[]` | — | Los filtros. `v-bind` se los pasa a la tabla |
| `only` | `string[]` | todas | Las props de la página que se vuelven a pedir |
| `defaults` | `{ sorts?, perPage? }` | — | Lo que hace el servidor si no se le dice nada. No se escribe en la dirección, y ese orden no se suma al que elija el usuario |
| `name` | `string` | — | Prefijo de los parámetros, para tener varias tablas en una página: con `altas`, `altas_page` |
| `visit` | `object` | — | Lo demás que admite `router.get` |

`tabla.reload()` vuelve a pedir lo mismo. Si la página pedida ya no existe, por ejemplo tras borrar su última fila, se pide la última que haya.

### Lo que recibe Rust

| Parámetro | Ejemplo |
|---|---|
| Búsqueda | `q=ana` |
| Orden | `sort=-saldo,nombre` (`-` es de mayor a menor) |
| Filtro `text`, `select`, `number` o `date` | `rol=admin` |
| Filtro `boolean` | `activo=1`, `activo=0` |
| Filtro `multiselect` | `pais[]=1&pais[]=2` |
| Filtro `number-range` | `saldo_min=100&saldo_max=500` |
| Filtro `date-range` | `alta_from=2026-01-01&alta_to=2026-01-31` |
| Páginas | `page=2&per_page=50`, o `cursor=…` |
| Filtro guardado | `preset=deudores` |

Un filtro no se puede llamar `q`, `sort`, `page`, `per_page`, `preset` ni `cursor`, ni como el extremo de otro (`saldo_min`). En desarrollo se avisa.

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
    alta_from: Option<Date>,
    alta_to: Option<Date>,
}
```

Cualquiera puede escribir esos parámetros. Compara el campo de `sort` con una lista cerrada y pon un máximo a `per_page`:

```rust
let orden = match campo.trim_start_matches('-') {
    "nombre" => a.nombre.cmp(&b.nombre),
    "saldo" => a.saldo.total_cmp(&b.saldo),
    _ => Ordering::Equal,
};
```

### Sin Inertia

`readTableQuery()` y `writeTableQuery()` leen y escriben el estado en una dirección con los mismos nombres. Con `v-model:query` recibes cada cambio y pides los datos como quieras.

## Columnas

`columns` es una lista de `KoreColumn`. Con el tipo de la fila, `KoreColumn<Producto>`, TypeScript comprueba las claves.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `key` | `string` | obligatoria | La propiedad de la fila. Con puntos, una de dentro: `cliente.nombre` |
| `label` | `string` | `key` | La cabecera |
| `type` | [tipo de columna](#tipos-de-columna) | `text` | Cómo se pinta el valor |
| `align` | `left \| center \| right` | según `type` | Los números van a la derecha; sí/no, imagen y acciones, al centro; lo demás, a la izquierda |
| `width` | `number` | — | Ancho en píxeles. Exacto con `layout="fixed"` |
| `minWidth` | `number` | — | Ancho mínimo en píxeles |
| `maxWidth` | `number` | — | Ancho máximo en píxeles. El texto que no cabe se recorta y se lee entero al pasar el ratón |
| `wrap` | `boolean` | `true`; en fechas, `false` | `false` no parte el texto en varias líneas |
| `class` | `string` | — | Clases para la cabecera y las celdas |
| `sortable` | `boolean` | `false` | Se puede ordenar por ella |
| `sortKey` | `string` | `key` | El campo por el que ordena el servidor |
| `searchable` | `boolean` | — | Se busca en ella, con las filas en el navegador. Si ninguna lo dice, se busca en las de texto, insignia y enlace |
| `format` | `(valor, fila) => string` | — | Qué texto se escribe |
| `empty` | `string` | — | Qué se escribe si no hay valor |
| `description` | `(fila) => string` | — | Una segunda línea en la celda |
| `descriptionPosition` | `above \| below` | `below` | Dónde va la segunda línea |
| `href` | `(fila) => string` | — | Convierte la celda en un enlace |
| `newTab` | `boolean` | `false` | El enlace se abre en otra pestaña |
| `copyable` | `boolean` | `false` | Un botón para copiar el valor |
| `pinned` | `left \| right` | — | No se mueve al desplazar la tabla. Si no hay sitio, se sueltan las que taparían a las demás |
| `hidden` | `boolean` | `false` | No existe para el usuario: ni en la tabla ni en el menú de columnas |
| `deselected` | `boolean` | `false` | Empieza oculta y se puede enseñar desde el menú |
| `hideable` | `boolean` | `true` | `false`: el usuario no puede ocultarla |
| `collapse` | `boolean` | `false` | Con `responsive="collapse"`, en estrecho pasa al desplegable de la fila |
| `editable` | `boolean \| KoreEditable` | `false` | Ver [Editar una celda](#editar-una-celda) |
| `aggregate` | `sum \| avg \| min \| max \| count` o función | — | Ver [Totales](#totales) |
| `aggregateLabel` | `string` | — | El texto que va delante del total |

### Tipos de columna

| `type` | Opciones propias |
|---|---|
| `text` | Ninguna |
| `number` | `decimals`, `currency` (código ISO 4217), `prefix`, `suffix`, `locale` |
| `date` | `dateFormat` (opciones de `Intl.DateTimeFormat`), `relative` («Hace 3 días»), `tooltipFormat`, `timezone`, `locale` |
| `boolean` | `trueIcon`, `falseIcon`, `trueColor`, `falseColor`, `trueLabel`, `falseLabel`, `showLabel`, `size` |
| `badge` | `colors` (un color por valor, o una función), `icons`, `labels`, `variant`, `size`, `dot`. Sin color, `muted` |
| `image` | `name` (propiedad o función; da las iniciales si no hay foto), `size` (`sm`), `shape` (`circle` o `square`), `plain` (solo la foto) |
| `link` | `href` (obligatoria), `icon`, `color` |
| `color` | `swatch` (tamaño de la muestra, `md`), `shape` (`rounded`), `showLabel` |
| `progress` | `max`, `circle`, `color` (`auto`), `showValue` (`true`), `striped`, `size` (`sm`) |
| `actions` | `actions`, `display` (`dropdown` o `inline`), `icon` |

```ts
const columns: KoreColumn<Cuenta>[] = [
    { key: 'foto', label: 'Foto', type: 'image', name: 'nombre' },
    { key: 'rol', label: 'Rol', type: 'badge', labels: { admin: 'Administrador' }, colors: { admin: 'primary' } },
    { key: 'alta', label: 'Alta', type: 'date', dateFormat: { dateStyle: 'medium' } },
    { key: 'uso', label: 'Uso', type: 'progress' },
];
```

Una fecha sin zona se escribe tal como llega. Un instante se escribe en `timezone`, que de fábrica es la de `chart.timezone`: `UTC`.

Para cualquier otra cosa, el slot `cell-<key>`:

```vue
<KoreDataTable :columns :rows="productos">
    <template #cell-nombre="{ row, value }">
        <strong>{{ value }}</strong> <small>{{ row.existencias }} en almacén</small>
    </template>
</KoreDataTable>
```

### Visibilidad de columnas

El botón «Columnas» de la barra deja ocultar las que no lleven `hideable: false`. El menú de cada cabecera ordena, oculta y fija la columna a un lado. Se quitan con `:column-select="false"` y `:column-menu="false"`. Con `state-key`, la elección se recuerda en el navegador.

### Totales

`aggregate` pone un total al pie. Con las filas en el navegador se calcula sobre todas las filtradas, no solo sobre la página. En las fechas sirven `min`, `max` y `count`. Con el servidor los calcula él y se pasan por columna: `:aggregates="{ saldo: 1200 }"`.

## Orden

Pulsar una cabecera ordena de menor a mayor, de mayor a menor y deja de ordenar. Se puede ordenar por varias columnas a la vez: la primera manda y las demás desempatan. Con `:multi-sort="false"`, solo por una. El orden puesto sale en una fila de etiquetas donde se puede quitar.

Con las filas en el navegador, los textos con números se ordenan por su número («Usuario 6» va antes que «Usuario 521») y lo que no tiene valor va siempre al final.

## Búsqueda

El buscador no distingue acentos ni mayúsculas, y encuentra las filas que contengan todas las palabras escritas. Espera `datatable.searchDebounce` milisegundos sin teclear. Se quita con `:searchable="false"`.

## Paginación

El usuario elige cuántas filas ve por página entre `per-page-options`. `paginator-variant` cambia el pie:

| Valor | Cómo es |
|---|---|
| `default` | Flechas y números |
| `simple` | «Anterior» y «Siguiente» |
| `compact` | «3 / 12», que siempre ocupa lo mismo |
| `minimal` | Los números sin cajas |

Con `:paginated="false"`, las filas del navegador salen todas seguidas.

## Filtros

```ts
const filters: KoreTableFilter[] = [
    { key: 'rol', label: 'Rol', type: 'select', options: [{ value: 'admin', label: 'Administrador' }] },
    { key: 'activo', label: 'Activo', type: 'boolean' },
    { key: 'saldo', label: 'Saldo', type: 'number-range' },
];
```

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `key` | `string` | obligatoria | Su nombre en la dirección, y la propiedad de la fila si no hay `column` |
| `label` | `string` | obligatoria | Etiqueta del campo |
| `type` | [tipo de filtro](#tipos-de-filtro) | `text` | Qué campo se enseña |
| `placeholder` | `string` | — | |
| `column` | `string` | `key` | La propiedad de la fila en la que se filtra |
| `match` | `(fila, valor) => boolean` | — | Cómo se filtra con las filas en el navegador |
| `pill` | `(valor) => string` | «Etiqueta: valor» | El texto de su etiqueta cuando está puesto |
| `hidden` | `boolean` | `false` | No se enseña |

### Tipos de filtro

| `type` | Valor | Opciones propias |
|---|---|---|
| `text` | `string` | Ninguna |
| `select` | el `value` de la opción | `options` (`[{ value, label }]`), `searchable` |
| `multiselect` | lista de `value` | `options`, `searchable`, `max` |
| `boolean` | `true` o `false` | `trueLabel`, `falseLabel` |
| `number` | `number` | `operator` (`=`, `>=`, `<=`, `>` o `<`), `min`, `max`, `step` |
| `number-range` | `{ min, max }` | `min`, `max`, `step` |
| `date` | `2026-10-12` | `minDate`, `maxDate` |
| `date-range` | `[desde, hasta]` | `minDate`, `maxDate` |

En el navegador, los de fecha buscan el día que se ve, en la zona de su columna. Para un campo propio, el slot `filter-<key>` recibe `filter`, `value` y `set`.

### Layouts de filtro

`filter-layout` dice dónde van los campos:

| Valor | Dónde |
|---|---|
| `popover` | En un panel que se abre desde su botón |
| `slide-down` | Desplegables bajo la barra. Con `filters-open`, empiezan abiertos |
| `inline` | Siempre a la vista |
| `drawer` | En un cajón lateral |

### Filtros guardados

`presets` son combinaciones ya preparadas, en pestañas sobre la barra. Pulsar la que está puesta la quita.

```ts
const presets: KoreTablePreset[] = [
    { key: 'deudores', label: 'Deudores', filters: { saldo: { min: null, max: 0 } }, sorts: [{ key: 'saldo', direction: 'asc' }] },
    { key: 'admins', label: 'Administradores', filters: { rol: 'admin' }, count: 40 },
];
```

Cada una lleva `key`, `label` y, si quieres, `icon`, `filters`, `sorts`, `search`, `perPage`, `count` (el número que sale al lado), `hidden` y `default` (la que se pone al empezar, con las filas en el navegador).

## Vistas guardadas

Con `saved-views`, el usuario guarda con un nombre la búsqueda, los filtros, el orden y las columnas que tiene puestos. Repetir un nombre sustituye la vista. Con `state-key` se guardan en su navegador; para tenerlas en tu base de datos, usa `v-model:views`.

```vue
<KoreDataTable :columns :rows="clientes" saved-views state-key="clientes" />
```

## Selección

`selectable` pone una casilla en cada fila; con `bulk-actions` ya vienen. Una función dice qué filas se pueden elegir. Mayús+clic elige un tramo.

Lo elegido se conserva al cambiar de página y se suelta al buscar o filtrar. Se lee con `v-model:selected`, una lista de identificadores. El usuario puede elegir también todas las que coinciden, con las de otras páginas: entonces `v-model:all-selected` es `true` y la lista no cuenta. Si después desmarca una fila, quedan elegidas solo las demás de la página, para que una acción nunca alcance a la que se ha quitado.

### Acciones en bloque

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

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | obligatoria | El nombre |
| `run` | `(seleccion) => unknown` | obligatoria | Lo que hace. Mientras su promesa no termina, no se repite |
| `icon` | `Component \| string` | — | |
| `color` | `primary \| success \| warning \| destructive \| info` | — | |
| `confirm` | `string` u opciones | — | Pregunta antes. `:count` es cuántas filas hay elegidas. Necesita [`<KoreConfirm />`](../feedback/confirm.md) en el layout |
| `hidden` | `boolean` o función | `false` | No sale |
| `separator` | `boolean` | `false` | Una línea antes |
| `keepSelection` | `boolean` | `false` | Al terminar bien, las filas siguen elegidas |

`run` recibe `{ ids, all, count, rows, query }`. `rows` son las elegidas que el navegador tiene delante: con las filas en el navegador, todas. Con `all`, `ids` va vacía y hay que usar `query`. Si una acción no puede con eso, escóndela con `hidden: ({ all }) => all`. Si falla, el error se enseña sobre la tabla y la selección se conserva.

## Acciones de fila

Una columna `type: 'actions'`, en un menú o con los iconos a la vista (`display: 'inline'`):

```ts
const acciones: KoreColumn<Cliente> = {
    key: 'acciones',
    label: 'Acciones',
    type: 'actions',
    pinned: 'right',
    actions: [
        { label: 'Editar', icon: Pencil, href: (c) => `/clientes/${c.id}/editar` },
        {
            label: 'Borrar',
            icon: Trash2,
            color: 'destructive',
            separator: true,
            confirm: (c) => ({ title: `¿Borrar ${c.nombre}?`, type: 'destructive' }),
            run: (c) => visitAsync((visita) => router.delete(`/clientes/${c.id}`, { preserveScroll: true, ...visita })),
        },
    ],
};
```

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | obligatoria | El nombre |
| `icon` | `Component \| string` | — | |
| `color` | `primary \| success \| warning \| destructive \| info` | — | |
| `href` | `(fila) => string` | — | La acción es un enlace |
| `newTab` | `boolean` | `false` | El enlace se abre en otra pestaña |
| `run` | `(fila) => unknown` | — | Lo que hace. Mientras su promesa no termina, no se repite |
| `confirm` | `string`, opciones o función | — | Pregunta antes. Necesita [`<KoreConfirm />`](../feedback/confirm.md) en el layout |
| `hidden` | `boolean` o función | `false` | No sale |
| `disabled` | `boolean` o función | `false` | Sale y no se puede pulsar |
| `separator` | `boolean` | `false` | Una línea antes |

`actions` también puede ser una función que recibe la fila. Esconder una acción no es un permiso: compruébalo en el servidor.

## Editar una celda

Marca la columna con `editable` y guarda el valor en `save-cell`:

```ts
const columns: KoreColumn<Cliente>[] = [
    { key: 'nombre', label: 'Nombre', editable: { validate: (v) => (v ? null : 'Escribe un nombre') } },
    { key: 'activo', label: 'Activo', type: 'boolean', editable: true },
];

const guardar = (cliente: Cliente, campo: string, valor: unknown) =>
    visitAsync((visita) =>
        router.patch(
            `/clientes/${cliente.id}`,
            { [campo]: valor as string },
            { async: true, preserveState: true, preserveScroll: true, ...visita },
        ),
    );
```

```vue
<KoreDataTable :columns :rows="clientes" :save-cell="guardar" />
```

`async: true` es necesario: sin él, Inertia cancela un guardado en cuanto se guarda otra celda o se cambia de página, y la tabla lo da por fallido. Con las filas en el navegador, `save-cell` tiene que cambiar la fila en tu lista.

| Clave de `editable` | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `input` | `text \| number \| email \| date \| textarea \| select` | según la columna | `select` si hay `options`; `number` o `date` si la columna lo es; si no, `text`. Una columna `boolean` se cambia de una pulsación |
| `options` | `[{ value, label }]` | — | Los valores que se pueden elegir |
| `validate` | `(valor, fila) => string \| null` | — | Un texto es el error, y no se guarda |

- Intro y salir de la celda guardan. Escape la deja como estaba. Mayús+Intro escribe un salto de línea en un `textarea`. Si el texto no ha cambiado, no se guarda nada.
- Si `save-cell` falla, la celda se abre otra vez con lo escrito y el motivo.
- Varias celdas se guardan de una en una y en orden.
- Si llegan datos nuevos mientras se escribe, la celda sigue abierta; si su fila ya no viene en ellos, se cierra sin guardar.
- En una fecha con hora se edita el día, y se guarda sin la hora.

## Exportar

Con las filas en el navegador, `exporter` descarga un CSV de lo filtrado, hasta `datatable.exportMaxRows` filas:

```vue
<KoreDataTable :columns :rows="productos" exporter file-name="productos" />
```

Con el servidor, `exporter` es una función. Con ella puedes ofrecer otros formatos:

```vue
<script setup lang="ts">
import { KoreDataTable, writeTableQuery, type KoreTableExport } from '@kore-ui/vue';

const exportar = (formato: string, { query, columns }: KoreTableExport) => {
    const direccion = writeTableQuery('/clientes/exportar', query, { perPage: 25, filters });
    window.open(`${direccion}${direccion.includes('?') ? '&' : '?'}formato=${formato}&columnas=${columns.join(',')}`);
};
</script>

<template>
    <KoreDataTable :columns :rows="clientes" :exporter="exportar" :export-formats="['csv', 'xlsx']" />
</template>
```

Van las columnas que se ven; con `export-hidden`, también las que el usuario ha ocultado. En el CSV, un texto que empiece por `=`, `+`, `-` o `@` sale con un apóstrofo delante, para que Excel no lo ejecute; los números negativos, no.

## Detalle de una fila

Con el slot `detail`, cada fila lleva una flecha que despliega su contenido debajo:

```vue
<KoreDataTable :columns :rows="clientes">
    <template #detail="{ row }">
        <p>{{ row.nombre }} tiene un saldo de {{ row.saldo }}.</p>
    </template>
</KoreDataTable>
```

## Pantallas estrechas

`responsive` dice qué pasa cuando la **tabla**, no la ventana, mide menos de `breakpoint` píxeles:

| Valor | Qué hace |
|---|---|
| `scroll` | Se desplaza de lado |
| `collapse` | Las columnas con `collapse: true` pasan a un desplegable en su fila. Si ninguna lo lleva, se quedan las dos primeras y las acciones |
| `card` | Cada fila es una ficha |

## Estados

- **Cargando:** con `loading` más de 200 ms, un velo tapa las filas y no se puede pulsar en ellas. Una respuesta rápida no llega a enseñarlo. `useTableVisit()` ya lo pasa.
- **Sin filas todavía:** con `rows` en `null`, la silueta.
- **Vacía:** `empty-text` y `empty-icon`, o el slot `empty`.
- **Error:** si una acción o una exportación falla, el motivo sale sobre las filas, con un botón para cerrarlo.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `columns` | `KoreColumn<T>[]` | obligatoria | [Las columnas](#columnas) |
| `rows` | `T[] \| KorePaginator<T> \| null` | — | Una lista o un paginador de Laravel. Sin nada todavía, la silueta |
| `rowKey` | `string \| (fila, i) => string \| number` | `id` | Qué identifica a cada fila |
| `rowClass` | `(fila, i) => unknown` | — | Clases para cada fila |
| `caption` | `string` | — | El nombre de la tabla para un lector de pantalla |
| `v-model:query` | `Partial<KoreTableQuery>` | — | Búsqueda, orden, filtros y página. Sin él, la tabla lo lleva sola |
| `searchable` | `boolean` | `true` | Enseña el buscador |
| `searchPlaceholder` | `string` | el del idioma | |
| `multiSort` | `boolean` | `true` | Ordenar por varias columnas a la vez |
| `defaultSorts` | `KoreTableSort[]` | — | El orden con el que empieza el servidor. Lo pone `useTableVisit()` |
| `paginated` | `boolean` | `true` | `false`: con las filas en el navegador, todas seguidas |
| `perPageOptions` | `number[]` | `[10, 25, 50, 100]` | Cuántas filas por página se pueden elegir |
| `paginatorVariant` | `default \| simple \| compact \| minimal` | `default` | [El pie](#paginación) |
| `filters` | `KoreTableFilter[]` | — | [Los filtros](#filtros) |
| `filterLayout` | `popover \| slide-down \| inline \| drawer` | `popover` | Dónde van los filtros |
| `filtersOpen` | `boolean` | `false` | Con `slide-down` o `drawer`, empieza abierto |
| `presets` | `KoreTablePreset[]` | — | [Filtros guardados](#filtros-guardados) |
| `selectable` | `boolean \| (fila) => boolean` | `true` si hay `bulkActions` | Casillas para elegir filas. Una función dice cuáles se pueden elegir |
| `v-model:selected` | `(string \| number)[]` | `[]` | Los identificadores elegidos, también los de otras páginas |
| `v-model:all-selected` | `boolean` | `false` | Están elegidas todas las que coinciden |
| `bulkActions` | `KoreBulkAction<T>[]` | — | [Acciones en bloque](#acciones-en-bloque) |
| `columnSelect` | `boolean` | `true` | El botón para ocultar columnas |
| `columnMenu` | `boolean` | `true` | El menú de cada cabecera |
| `v-model:hidden` | `string[]` | las `deselected` | Las columnas ocultas |
| `v-model:pins` | `Record<string, 'left' \| 'right' \| null>` | `{}` | Las columnas que el usuario ha fijado o soltado |
| `savedViews` | `boolean` | `false` | El usuario puede [guardar vistas](#vistas-guardadas) |
| `v-model:views` | `KoreTableView[]` | `[]` | Las vistas guardadas |
| `stateKey` | `string` | — | Recuerda columnas y vistas en el navegador. Un nombre por tabla |
| `saveCell` | `(fila, clave, valor) => unknown` | — | Guarda una [celda editable](#editar-una-celda) |
| `aggregates` | `Record<string, unknown>` | — | Los totales que ha calculado el servidor, por columna |
| `exporter` | `boolean \| (formato, contexto) => unknown` | `false` | [Exportar](#exportar) |
| `exportFormats` | `string[]` | `['csv']` | Los formatos que se ofrecen |
| `exportHidden` | `boolean` | `false` | Exportar también las columnas que el usuario ha ocultado |
| `fileName` | `string` | `export` | El nombre del CSV, sin extensión |
| `density` | `compact \| normal \| relaxed` | `normal` | La altura de las filas |
| `layout` | `auto \| fixed` | `auto` | `fixed` hace exactos los `width` de las columnas |
| `maxHeight` | `string` | — | Una medida CSS. Con ella, la cabecera no se va al desplazarse |
| `striped` | `boolean` | `false` | Filas alternas con fondo |
| `hoverable` | `boolean` | `true` | Resalta la fila bajo el ratón |
| `bordered` | `boolean` | `false` | Líneas entre columnas. Sigue a [`ui.look`](../ui/look.md) |
| `shadow` | `boolean` | `true` | Sombra. Sigue a [`ui.look`](../ui/look.md) |
| `responsive` | `scroll \| collapse \| card` | `scroll` | [Pantallas estrechas](#pantallas-estrechas) |
| `breakpoint` | `number` | `768` | El ancho de la tabla, en píxeles, por debajo del que cambia |
| `loading` | `boolean` | `false` | Se está pidiendo algo |
| `emptyText` | `string` | el del idioma | |
| `emptyIcon` | `Component \| string` | `Inbox` | |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Recibe | Descripción |
|---|---|---|
| `cell-<key>` | `{ row, value, index }` | El contenido de una celda |
| `header-<key>` | `{ column, direction }` | El texto de una cabecera |
| `filter-<key>` | `{ filter, value, set }` | El campo de un filtro |
| `detail` | `{ row, index }` | Lo que se despliega bajo la fila |
| `bulk` | `{ selection, clear }` | Junto a las acciones en bloque, con filas elegidas |
| `empty` | — | Cuando no hay filas |
| `before-toolbar` | — | Encima de la barra |
| `after-toolbar` | — | Entre la barra y las filas |
| `toolbar-end` | — | Al final de la barra |
| `after-table` | — | Debajo del pie |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `update:query` | `KoreTableQuery` | Ha cambiado la búsqueda, el orden, los filtros o la página |
| `update:selected` | `(string \| number)[]` | Han cambiado las filas elegidas |
| `update:allSelected` | `boolean` | Se han elegido todas las que coinciden, o se han soltado |
| `update:hidden` | `string[]` | Se ha ocultado o enseñado una columna |
| `update:pins` | `Record<string, 'left' \| 'right' \| null>` | Se ha fijado o soltado una columna |
| `update:views` | `KoreTableView[]` | Se ha guardado o borrado una vista |
| `correct-page` | `number` | La página pedida ya no existe. Llega justo antes del `update:query` que pide la última que hay |

## Métodos

Con una `ref` al componente:

| Método | Descripción |
|---|---|
| `query` | Lo que está pedido: búsqueda, orden, filtros y página |
| `update(cambios)` | Cambia parte de `query`: `update({ search: 'ana' })` |
| `selection()` | Lo elegido: `{ ids, all, count, rows, query }` |
| `clearSelection()` | Suelta lo elegido |
| `exportAs(formato)` | Exporta como si se pulsara el botón |

## Teclado

Funciona con el foco dentro de la tabla, o con el ratón encima si no hay nada enfocado. Todo lo que se puede pulsar se alcanza también con el tabulador.

| Tecla | Qué hace |
|---|---|
| `/` | Va al buscador |
| `↑` `↓` | Recorre las filas |
| `←` `→` | Recorre las celdas de la fila |
| `Intro` | Abre el enlace, el botón o el editor de la celda marcada |
| `Espacio` | Elige la fila. Con `Mayús`, un tramo |
| `Ctrl`+`A` o `⌘`+`A` | Con una fila marcada, elige todas las de la página |
| `Escape` | Deja de recorrer |

## Configuración

Los valores de fábrica de todas las tablas se cambian en `createKoreUi({ datatable: { … } })`. La prop, si se pone, manda.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `perPage` | `number` | `25` | Filas por página |
| `perPageOptions` | `number[]` | `[10, 25, 50, 100]` | Las que se pueden elegir |
| `density` | `compact \| normal \| relaxed` | `normal` | La altura de las filas |
| `layout` | `auto \| fixed` | `auto` | `fixed` hace exactos los `width` de las columnas |
| `paginator` | `default \| simple \| compact \| minimal` | `default` | El pie. En la tabla, `paginator-variant` |
| `searchDebounce` | `number` | `300` | Milisegundos sin escribir antes de buscar o de filtrar por texto |
| `filterLayout` | `popover \| slide-down \| inline \| drawer` | `popover` | Dónde van los filtros |
| `columnSelect` | `boolean` | `true` | El botón para ocultar columnas |
| `columnMenu` | `boolean` | `true` | El menú de cada cabecera |
| `savedViews` | `boolean` | `false` | El usuario puede guardar vistas |
| `responsive` | `scroll \| collapse \| card` | `scroll` | Qué pasa en estrecho |
| `breakpoint` | `number` | `768` | El ancho de la tabla, en píxeles, por debajo del que cambia |
| `exportMaxRows` | `number` | `10000` | Filas como mucho en el CSV que se hace en el navegador |
| `emptyIcon` | `Component \| string` | `Inbox` | El icono de la tabla vacía |
