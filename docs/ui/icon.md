# KoreIcon

Pinta un icono con los tamaños, colores y animaciones del sistema.

## Uso básico

```vue
<script setup lang="ts">
import { KoreIcon } from '@kore-ui/vue';
import { Check } from '@lucide/vue';
</script>

<template>
    <KoreIcon :name="Check" size="lg" color="success" />
</template>
```

`name` acepta un componente, como los de `@lucide/vue` o los de cualquier otra colección, o el nombre con el que se registró:

```ts
createKoreUi({ icons: { check: Check } });
```

Pasar el componente no necesita registro. Un nombre sin registrar no pinta nada y avisa en la consola durante el desarrollo.

## Tamaños, colores y animaciones

- `size`: `xs`, `sm`, `md`, `lg`, `xl` o `2xl`. Sin él, `ui.icon.size` o `ui.size`; una clase `size-*`, `w-*` o `h-*` manda sobre el de fábrica.
- `color`: `primary`, `secondary`, `success`, `warning`, `destructive`, `info` o `muted`. Sin él, hereda el del texto. `error` lo pinta de `destructive`.
- `animation`: `spin`, `pulse`, `bounce` o `ping`.

## Con texto

`label` escribe un texto junto al icono, y `labelPosition` dice a qué lado.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `name` | `Component \| string` | obligatoria | El icono |
| `size` | `xs \| sm \| md \| lg \| xl \| 2xl` | — | Tamaño |
| `color` | `primary \| secondary \| success \| warning \| destructive \| info \| muted` | — | Color |
| `animation` | `spin \| pulse \| bounce \| ping` | — | Animación |
| `error` | `boolean` | `false` | Color de error |
| `label` | `string` | — | Texto junto al icono |
| `labelPosition` | `left \| right` | `right` | Lado del texto |
| `strokeWidth` | `number \| string` | — | Grosor del trazo |

## Accesibilidad

- Es decorativo (`aria-hidden`) salvo que lleve `aria-label`.
- Un icono que dice algo por sí solo necesita `aria-label` o `label`.
