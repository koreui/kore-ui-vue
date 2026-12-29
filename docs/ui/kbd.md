# KoreKbd

Una tecla o una combinación de teclas.

## Uso básico

```vue
<script setup lang="ts">
import { KoreKbd } from '@kore-ui/vue';
</script>

<template>
    <KoreKbd>Esc</KoreKbd>
    <KoreKbd keys="mod+shift+k" />
</template>
```

## Combinaciones

`keys` separa las teclas con `+` y escribe los símbolos: `mod` es ⌘ en Mac y Ctrl en lo demás; también `ctrl`, `alt`, `shift`, `meta`, `enter`, `backspace`, `up`, `down`, `left`, `right`, `esc`, `tab`, `space` y `plus`. En el servidor no se conoce el sistema, así que se pinta Ctrl y en un Mac cambia al cargar.

## Variantes y tamaños

`variant` es `raised` (con relieve) o `flat` (solo el borde, y la combinación en una sola caja). `size` es `sm`, `md` o `lg`.

```ts
createKoreUi({ ui: { kbd: { size: 'sm', variant: 'flat' } } });
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `keys` | `string` | — | Una combinación: `mod+shift+k`. Manda sobre el slot |
| `size` | `sm \| md \| lg` | — | Sin él, `ui.kbd.size`, que de fábrica es `md` |
| `variant` | `raised \| flat` | — | Sin ella, `ui.kbd.variant`, que de fábrica es `raised` |

## Slots

| Slot | Descripción |
|---|---|
| `default` | La tecla, cuando no hay `keys` |

## Accesibilidad

- Se pinta con la etiqueta `<kbd>`.
