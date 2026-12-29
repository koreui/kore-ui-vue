# KoreDescriptions

Ficha de datos: parejas de etiqueta y valor en una rejilla.

## Uso básico

```vue
<script setup lang="ts">
import { KoreDescriptions, KoreDescriptionsItem } from '@kore-ui/vue';
</script>

<template>
    <KoreDescriptions title="Cliente">
        <KoreDescriptionsItem label="Nombre" value="Juan Pérez" />
        <KoreDescriptionsItem label="Correo">juan@ejemplo.com</KoreDescriptionsItem>
    </KoreDescriptions>
</template>
```

## Desde una lista

Con `items` se pinta desde datos. El slot `item-<key>` sustituye el valor de la entrada con esa `key`:

```vue
<KoreDescriptions
    :columns="2"
    empty-text="—"
    :items="[
        { label: 'Nombre', value: cliente.nombre },
        { label: 'Teléfono', value: cliente.telefono },
        { key: 'estado', label: 'Estado', span: 2 },
    ]"
>
    <template #item-estado><KoreBadge label="Activo" color="success" /></template>
</KoreDescriptions>
```

`true` y `false` se escriben «Sí» y «No», y donde no hay valor sale `emptyText`.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `key` | `string` | — | Para rellenarla con `item-<key>` |
| `label` | `string` | — | Etiqueta. Obligatoria |
| `value` | `string \| number \| boolean \| null` | — | Valor |
| `icon` | `Component \| string` | — | Icono junto a la etiqueta |
| `span` | `1 \| 2 \| 3` | `1` | Columnas que ocupa |

## Columnas, disposición y aspecto

`columns` es 1, 2 o 3; en el móvil siempre es una. `layout` pone la etiqueta al lado (`horizontal`) o encima (`vertical`). `bordered` separa las celdas con líneas, y `size` es `sm`, `md` o `lg`.

```ts
createKoreUi({ ui: { descriptions: { columns: 2, layout: 'vertical', size: 'sm', bordered: true } } });
```

## Props

### KoreDescriptions

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `title` | `string` | — | Título |
| `description` | `string` | — | Texto bajo el título |
| `titleAs` | `string` | `h3` | La etiqueta del título |
| `items` | `KoreDescription[]` | — | Las entradas |
| `columns` | `1 \| 2 \| 3` | — | Sin él, `ui.descriptions.columns`, que de fábrica es 1 |
| `layout` | `horizontal \| vertical` | — | Sin él, `ui.descriptions.layout`, que de fábrica es `horizontal` |
| `bordered` | `boolean` | — | Celdas con líneas. Sin él, `ui.descriptions.bordered`, `ui.look.bordered` o no |
| `size` | `sm \| md \| lg` | — | Sin él, `ui.descriptions.size`, que de fábrica es `md` |
| `emptyText` | `string` | — | Lo que sale donde no hay valor |

### KoreDescriptionsItem

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | obligatoria | Etiqueta |
| `value` | `string \| number \| boolean \| null` | — | Valor. El slot por defecto manda sobre él |
| `icon` | `Component \| string` | — | Icono junto a la etiqueta |
| `span` | `1 \| 2 \| 3` | `1` | Columnas que ocupa, como mucho las de la lista |

## Slots

| Slot | Descripción |
|---|---|
| `default` | En `KoreDescriptions`, entradas detrás de las de `items`; en `KoreDescriptionsItem`, el valor |
| `item-<key>` | El valor de la entrada con esa `key`. Recibe `item` |

## Accesibilidad

- Es una lista de definiciones: cada etiqueta es un `<dt>` y cada valor un `<dd>`.
