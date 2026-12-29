# KoreTable y KorePagination

Pinta los datos que le des. Ordenar, filtrar y paginar es cosa del servidor. Si quieres que lo haga la tabla, con buscador y filtros, usa [KoreDataTable](../data/datatable.md).

```vue
<KoreTable
    v-model:sort="orden"
    caption="Clientes"
    :headers="[
        { key: 'nombre', label: 'Nombre', sortable: true },
        { key: 'pais.nombre', label: 'País' },
        { key: 'saldo', label: 'Saldo', align: 'right', format: (v) => dinero(v) },
    ]"
    :paginator="clientes"
    :link-props="{ preserveScroll: true }"
>
    <template #cell-nombre="{ row, value }"><Link :href="`/clientes/${row.id}`">{{ value }}</Link></template>
</KoreTable>
```

`paginator` es el de Laravel tal como llega, de Rust o de PHP: `paginate`, `simple_paginate`, `cursor_paginate`, y dentro de un API Resource. Sin él, usa `rows`.

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `headers` | columnas | — | Abajo |
| `rows` | lista | — | |
| `paginator` | paginador | — | Da las filas y pinta su pie |
| `animated` | `boolean` | `true` | |
| `linkProps` | objeto | — | Props para los enlaces del pie cuando son un componente, como `Link` de Inertia |
| `rowKey` | propiedad o función | `id` | Qué identifica a cada fila |
| `rowClass` | función | — | |
| `caption` | `string` | — | El nombre de la tabla. `caption-hidden`, solo para lectores de pantalla |
| `density` | `compact \| normal \| relaxed` | `ui.table.density` | |
| `striped`, `hoverable` | `boolean` | `false`, `true` | |
| `bordered`, `shadow`, `compact` | `boolean` | [aspecto](look.md) | |
| `headerless` | `boolean` | `false` | |
| `maxHeight`, `stickyHeader` | | — | Cabecera fija al desplazarse |
| `emptyText`, `emptyIcon` | | | O el slot `empty` |
| `loading` | `boolean` | `false` | Un velo sobre las filas que ya están |
| `skeleton` | `boolean \| number` | `false` | La silueta mientras no hay filas |

Slots: `cell-<key>` (`row`, `value`, `index`), `header-<key>` (`header`, `direction`; el texto, sin tocar el botón de ordenar), `empty`, `footer` y `pagination`. Una columna de botones puede tener cualquier `key`: `cell-acciones`.

## Columnas

`key` (con puntos entra en objetos), `label`, `align`, `sortable`, `format`, `width`, `wrap` y `class`. Un texto a secas es una columna de filas que son listas: `['Ana', 32]`.

## Ordenar en Rust

`v-model:sort` es `{ key, direction }` o `null`:

```ts
const orden = computed({
    get: () => props.orden,
    set: (o) => router.get('/clientes', { orden: o?.key, sentido: o?.direction }, { preserveState: true }),
});
```

En Rust, `.appends(&filtros)` conserva el orden al cambiar de página.

## Paginación suelta

```vue
<KorePagination :paginator="clientes" info />
<KorePagination v-model:page="pagina" :total="95" :per-page="10" />
```

Con `paginator` son enlaces; con `total`, botones, y `page` baja sola si al filtrar quedan menos páginas. Otras props: `siblings` (páginas a cada lado, `2`), `info` (el recuento, también slot), `linkProps`, `variant` (`default`, `simple` o `compact`), `more` (hay más páginas aunque no se sepa el total), `as`, `label` y `disabled`.

## Novedades frente a kore-ui

Slots por celda con tipos, `format`, ordenación con `v-model`, cabecera fija, `skeleton`, y la paginación como componente propio.

## Diferencias con el original

- No hay `responsive`: el desplazamiento a los lados está siempre puesto.
