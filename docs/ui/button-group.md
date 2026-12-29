# KoreButtonGroup

Une varios botones en un bloque con los bordes conectados.

## Uso básico

```vue
<script setup lang="ts">
import { KoreButton, KoreButtonGroup } from '@kore-ui/vue';
</script>

<template>
    <KoreButtonGroup label="Vista">
        <KoreButton label="Día" variant="outline" />
        <KoreButton label="Mes" variant="outline" />
    </KoreButtonGroup>
</template>
```

## Orientación

`orientation` es `horizontal` (de fábrica) o `vertical`.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | — | De qué es el grupo. Sin él, `messages.ui.button_group` («Acciones») |
| `orientation` | `horizontal \| vertical` | `horizontal` | Hacia dónde se apilan |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Descripción |
|---|---|
| `default` | Los botones |

## Accesibilidad

- Es un `role="group"` con `aria-label`, para que un lector de pantalla anuncie que los botones van juntos.
