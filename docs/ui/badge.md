# KoreBadge

Etiqueta pequeña para marcar un estado, una categoría o un recuento, con colores semánticos y tres variantes.

## Uso básico

```vue
<script setup lang="ts">
import { KoreBadge } from '@kore-ui/vue';
</script>

<template>
    <KoreBadge label="Nuevo" />
    <KoreBadge label="Activo" color="success" />
    <KoreBadge label="Pendiente" color="warning" variant="outline" />
</template>
```

## Colores, variantes y tamaños

- `color`: `primary`, `secondary`, `success`, `warning`, `destructive`, `info` o `muted`.
- `variant`: `soft`, `solid` u `outline`. La de fábrica se cambia en `createKoreUi({ ui: { badge: { variant: 'solid' } } })`.
- `size`: `sm`, `md` o `lg`.

## Con icono

`icon` admite un componente o el nombre con el que se registró en `createKoreUi({ icons })`:

```vue
<KoreBadge label="Verificado" :icon="Check" color="success" />
```

## Recuentos

Con `max`, un `label` numérico mayor se escribe como `99+`:

```vue
<KoreBadge :label="128" :max="99" />
```

## Punto

`dot` pinta solo un punto del color. No se ven `label`, `icon`, `size` ni `variant`; `label` queda como nombre para lectores de pantalla.

```vue
<KoreBadge dot color="success" label="En línea" />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string \| number` | — | Texto |
| `icon` | `Component \| string` | — | Icono delante del texto |
| `size` | `sm \| md \| lg` | `md` | Tamaño |
| `variant` | `soft \| solid \| outline` | — | Aspecto. Sin él, `ui.badge.variant`, que de fábrica es `soft` |
| `color` | `primary \| secondary \| success \| warning \| destructive \| info \| muted` | `primary` | Color |
| `dot` | `boolean` | `false` | Solo un punto de color |
| `max` | `number` | — | Con un `label` numérico mayor, escribe `max+` |

## Slots

| Slot | Descripción |
|---|---|
| `default` | Contenido, después de `label`. No se pinta con `dot` |

## Accesibilidad

- El color no dice nada por sí solo a quien no lo ve: el texto tiene que bastar. A un `dot` dale un `label`.
