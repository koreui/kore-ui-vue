# KoreEmptyState

Lo que se enseña donde no hay datos: título, explicación, icono o imagen y una acción.

## Uso básico

```vue
<script setup lang="ts">
import { KoreButton, KoreEmptyState } from '@kore-ui/vue';
import { Search } from '@lucide/vue';
</script>

<template>
    <KoreEmptyState title="Sin facturas" description="Crea la primera." :icon="Search">
        <template #action><KoreButton label="Nueva factura" /></template>
    </KoreEmptyState>
</template>
```

## Icono o imagen

`icon` admite un componente o el nombre con el que se registró en `createKoreUi({ icons })`; `image` es una dirección y manda sobre `icon`.

## Tamaños

`size="sm"` es para un hueco pequeño, como una lista o una tarjeta.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `title` | `string` | — | Título |
| `description` | `string` | — | Explicación |
| `icon` | `Component \| string` | — | Icono |
| `image` | `string` | — | Imagen, en lugar del icono |
| `size` | `sm \| md` | `md` | Tamaño |
| `titleAs` | `string` | `h3` | La etiqueta del título |

## Slots

| Slot | Descripción |
|---|---|
| `default` | Contenido bajo la descripción |
| `icon` | En el lugar del icono |
| `action` | Botones o enlaces |

## Accesibilidad

- La imagen es decorativa (`alt=""`): lo que haya que saber va en `title` y `description`.
