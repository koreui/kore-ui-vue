# KoreTable y KorePagination

`KoreTable` pinta filas que ya tienes: una lista o un paginador de Laravel. No busca ni filtra, y ordenar es cosa de quien le da las filas. Si quieres que lo haga la tabla, usa [KoreDataTable](../data/datatable.md). `KorePagination` es su pie de páginas, que también se puede usar suelto.

## Uso básico

```vue
<script setup lang="ts">
import { KoreTable } from '@kore-ui/vue';

const clientes = [
    { id: 1, nombre: 'Ana García', correo: 'ana@example.com', pais: { nombre: 'España' } },
    { id: 2, nombre: 'Carlos López', correo: 'carlos@example.com', pais: { nombre: 'México' } },
];
</script>

<template>
    <KoreTable
        caption="Clientes"
        :headers="[
            { key: 'nombre', label: 'Nombre' },
            { key: 'correo', label: 'Correo' },
            { key: 'pais.nombre', label: 'País' },
        ]"
        :rows="clientes"
    />
</template>
```

Cada fila se identifica por su `id`. Si se llama de otra forma, dilo con `row-key="codigo"` o con una función. Una fila sin identificador vale igual: se usa su posición.

## Columnas

Cada elemento de `headers` es un objeto `KoreTableHeader`:

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `key` | `string` | obligatoria | La propiedad de la fila. Con puntos, una de dentro: `pais.nombre` |
| `label` | `string` | `key` | El texto de la cabecera |
| `align` | `left \| center \| right` | `left` | Alineación de la cabecera y de sus celdas |
| `format` | `(valor, fila) => string` | — | Qué texto se escribe |
| `sortable` | `boolean` | `false` | La cabecera es un botón que cambia `v-model:sort` |
| `width` | `string` | — | Un ancho de CSS: `12rem`, `30%` |
| `wrap` | `boolean` | `true` | `false` no parte el texto en varias líneas |
| `class` | `string` | — | Clases para la cabecera y las celdas |

Un texto a secas también es una columna. Entonces su clave es la posición y cada fila es una lista:

```vue
<KoreTable :headers="['Nombre', 'Edad']" :rows="[['Ana', 32], ['Luis', 41]]" />
```

## Slots por celda

El slot `cell-<key>` sustituye el contenido de una columna y recibe la fila. Con las filas tipadas, `value` tiene el tipo de esa propiedad. La columna no tiene que existir en los datos: una de botones puede tener cualquier `key`.

```vue
<KoreTable :headers="[{ key: 'nombre', label: 'Nombre' }, { key: 'acciones', label: 'Acciones', align: 'right' }]" :rows="clientes">
    <template #cell-nombre="{ row, value }">
        <Link :href="`/clientes/${row.id}`">{{ value }}</Link>
    </template>
    <template #cell-acciones="{ row }">
        <KoreButton label="Ver" size="sm" variant="ghost" @click="ver(row)" />
    </template>
</KoreTable>
```

## Orden

`v-model:sort` es `{ key, direction }` o `null`. Pulsar una cabecera pasa de ascendente a descendente y a sin orden. La tabla no mueve las filas: ordénalas tú o pídeselo al servidor.

```vue
<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { KoreTable, type KorePaginator, type KoreTableSort } from '@kore-ui/vue';
import { computed } from 'vue';

const props = defineProps<{ clientes: KorePaginator<{ id: number; nombre: string; edad: number }>; orden: KoreTableSort | null }>();

const orden = computed({
    get: () => props.orden,
    set: (o) => router.get('/clientes', { orden: o?.key, sentido: o?.direction }, { preserveState: true }),
});
</script>

<template>
    <KoreTable
        v-model:sort="orden"
        caption="Clientes"
        :headers="[{ key: 'nombre', label: 'Nombre', sortable: true }, { key: 'edad', label: 'Edad', sortable: true, align: 'right' }]"
        :paginator="clientes"
    />
</template>
```

En Rust, `one_of` cierra la lista de campos por los que se puede ordenar y `appends` conserva el orden al cambiar de página:

```rust
#[laravel::query]
#[derive(Serialize)]
pub struct Orden {
    #[validate(one_of(["nombre", "edad"]))]
    orden: Option<String>,
    #[validate(one_of(["asc", "desc"]))]
    sentido: Option<String>,
}

let clientes = Paginator::new(visibles, total, 15, pagination::current_page()).appends(&orden);
```

## Paginación

Pasa en `paginator` el de Laravel tal como llega: `paginate`, `simple_paginate` o `cursor_paginate`, también dentro de un API Resource. De él salen las filas, el recuento y los enlaces del pie. `link-props` llega a cada enlace, que de fábrica es el componente de `createKoreUi({ link })`:

```vue
<KoreTable :headers :paginator="clientes" :link-props="{ preserveScroll: true, only: ['clientes'] }" />
```

El pie sale si hay más de una página o si el paginador conoce el total y hay filas. Para cambiarlo, el slot `pagination`:

```vue
<KoreTable :headers :rows="visibles">
    <template #pagination>
        <KorePagination v-model:page="pagina" :total="clientes.length" :per-page="5" info />
    </template>
</KoreTable>
```

### Paginación suelta

```vue
<KorePagination :paginator="clientes" info />
<KorePagination v-model:page="pagina" :total="95" :per-page="10" />
```

Con `paginator` son enlaces. Con `total` son botones que cambian `v-model:page`, y la página baja sola si al filtrar quedan menos. Si no sabes el total, `more` dice si hay una página después.

| `variant` | Cómo es |
|---|---|
| `default` | Flechas y números |
| `simple` | «Anterior» y «Siguiente» |
| `compact` | «3 / 12», que siempre ocupa lo mismo |
| `minimal` | Los números sin cajas |

## Cabecera fija

Con `max-height` la tabla se desplaza por dentro y con `sticky-header` la cabecera se queda arriba:

```vue
<KoreTable :headers :rows="clientes" max-height="20rem" sticky-header />
```

## Estados

- **Sin filas:** `empty-text` y `empty-icon`, o el slot `empty`.
- **Cargando por primera vez:** `skeleton` pinta la silueta en lugar de la tabla, con cinco filas o las que digas: `:skeleton="3"`.
- **Actualizando:** con `loading`, un velo tapa las filas que ya hay y no se puede pulsar en ellas.

## Props

### KoreTable

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `headers` | `(string \| KoreTableHeader)[]` | obligatoria | [Las columnas](#columnas) |
| `rows` | `T[]` | — | Las filas |
| `paginator` | `KorePaginator<T>` | — | Un paginador de Laravel. Da las filas, si no hay `rows`, y pinta el pie |
| `linkProps` | `Record<string, unknown>` | — | Props para los enlaces del pie, cuando son un componente como `Link` de Inertia |
| `rowKey` | `string \| (fila, i) => string \| number` | `id` | Qué identifica a cada fila |
| `rowClass` | `(fila, i) => unknown` | — | Clases para cada fila |
| `v-model:sort` | `KoreTableSort \| null` | — | [El orden puesto](#orden) |
| `caption` | `string` | — | El nombre de la tabla, en un `<caption>` |
| `captionHidden` | `boolean` | `false` | Deja el nombre solo para lectores de pantalla |
| `striped` | `boolean` | `false` | Da fondo a una fila de cada dos |
| `hoverable` | `boolean` | `true` | Resalta la fila bajo el ratón |
| `bordered` | `boolean` | `false` | Líneas entre columnas. Sigue a [`ui.look`](look.md) |
| `shadow` | `boolean` | `false` | Sombra del marco. Sigue a [`ui.look`](look.md) |
| `compact` | `boolean` | `false` | Lo mismo que `density="compact"`. Si están las dos, manda `density` |
| `density` | `compact \| normal \| relaxed` | `normal` | El relleno de las celdas. De fábrica, `ui.table.density` |
| `headerless` | `boolean` | `false` | Quita la fila de cabeceras |
| `stickyHeader` | `boolean` | `false` | La cabecera no se va al desplazarse. Necesita `maxHeight` |
| `maxHeight` | `string` | — | Una medida CSS. Lo que no cabe se desplaza por dentro |
| `emptyText` | `string` | el del idioma | El texto cuando no hay filas |
| `emptyIcon` | `Component \| string` | `Inbox` | El icono cuando no hay filas |
| `loading` | `boolean` | `false` | Un velo sobre las filas que ya están |
| `skeleton` | `boolean \| number` | `false` | La silueta en lugar de la tabla. Un número dice cuántas filas |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

Los demás atributos (`class`, `id`, `data-*`) van al `<div>` que enmarca la tabla. Si las columnas no caben, se desplazan de lado dentro del marco.

### KorePagination

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `paginator` | `KorePaginator` | — | Un paginador de Laravel. Las páginas son enlaces |
| `v-model:page` | `number` | `1` | Sin `paginator`, la página en la que se está |
| `total` | `number` | — | Sin `paginator`, cuántos resultados hay |
| `perPage` | `number` | `15` | Sin `paginator`, cuántos por página |
| `more` | `boolean` | — | Sin `paginator` ni `total`, si hay una página después |
| `variant` | `default \| simple \| compact \| minimal` | `default` | [Cómo se ve](#paginación-suelta) |
| `siblings` | `number` | `2` | Cuántas páginas se ven a cada lado de la actual |
| `info` | `boolean` | `false` | El recuento: «Mostrando 1 a 15 de 45 resultados» |
| `as` | `Component \| string` | el de `createKoreUi({ link })` | El componente de los enlaces |
| `linkProps` | `Record<string, unknown>` | — | Props para cada enlace |
| `label` | `string` | el del idioma | El nombre de la navegación para un lector de pantalla |
| `disabled` | `boolean` | `false` | No se puede cambiar de página |

## Slots

| Slot | Recibe | Descripción |
|---|---|---|
| `cell-<key>` | `{ row, value, index }` | El contenido de una celda |
| `header-<key>` | `{ header, direction }` | El texto de una cabecera. Si la columna ordena, va dentro de su botón |
| `empty` | — | Cuando no hay filas |
| `footer` | — | Filas `<tr>` completas, dentro de un `<tfoot>` |
| `pagination` | — | El pie de páginas |

`KorePagination` tiene el slot `info`, que recibe `{ from, to, total }` y sustituye el texto del recuento.

## Configuración

En `createKoreUi({ ui: { table: { … } } })`:

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `density` | `compact \| normal \| relaxed` | `normal` | El relleno de las celdas de todas las `KoreTable` |
| `bordered` | `boolean \| null` | `null` | Líneas entre columnas. `null` deja que decida `ui.look` |
| `shadow` | `boolean \| null` | `null` | Sombra del marco. `null` deja que decida `ui.look` |
| `compact` | `boolean \| null` | `null` | Densidad `compact`. `null` deja que decida `ui.look` |

Manda la prop, después `ui.table` y después [`ui.look`](look.md). Los textos están en `messages.datatable`.

## Accesibilidad

- Cada cabecera es un `<th scope="col">`. Si ordena, lleva `aria-sort` y su botón dice «Ordenar por» y el nombre de la columna.
- Pon siempre `caption`: sin él, un lector de pantalla anuncia la tabla sin decir de qué es. Un `aria-label` no sirve, porque va al `<div>` del marco.
- Si la tabla se desplaza, se puede enfocar y recorrer con las flechas.
- La silueta y el velo se anuncian como contenido que se está cargando.
- La navegación de páginas es un `<nav>` con nombre, cada número dice «Ir a la página» y la actual lleva `aria-current`.
