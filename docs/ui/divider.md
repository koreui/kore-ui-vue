# KoreDivider

Línea que separa contenido, con texto o icono opcional.

## Uso básico

```vue
<script setup lang="ts">
import { KoreDivider } from '@kore-ui/vue';
</script>

<template>
    <KoreDivider />
    <KoreDivider label="o" />
</template>
```

## Con texto o icono

`label` e `icon`, o el slot por defecto. `align` lo coloca a la izquierda (`left`), al centro (`center`) o a la derecha (`right`).

## Vertical

`orientation="vertical"` pinta una línea que ocupa el alto de su contenedor flex. No admite texto.

```vue
<div class="flex h-8 items-center gap-4">
    <span>Uno</span>
    <KoreDivider orientation="vertical" />
    <span>Dos</span>
</div>
```

## Estilo de la línea

`type` es `solid`, `dashed` o `dotted`; el de fábrica se cambia en `createKoreUi({ ui: { divider: { type: 'dashed' } } })`.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | — | Texto en medio de la línea |
| `icon` | `Component \| string` | — | Icono antes del texto |
| `align` | `left \| center \| right` | `center` | Dónde va el texto |
| `orientation` | `horizontal \| vertical` | `horizontal` | Sentido de la línea |
| `type` | `solid \| dashed \| dotted` | — | Sin él, `ui.divider.type`, que de fábrica es `solid` |

## Slots

| Slot | Descripción |
|---|---|
| `default` | Contenido en medio de la línea, después de `label` |

## Accesibilidad

- Es un `role="separator"` con `aria-orientation`. Con `label`, ese es su nombre.
