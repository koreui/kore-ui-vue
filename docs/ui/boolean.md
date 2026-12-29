# KoreBoolean

Un sí o un no pintado como icono de color, para tablas y fichas. Con `null` enseña que no se sabe.

## Uso básico

```vue
<script setup lang="ts">
import { KoreBoolean } from '@kore-ui/vue';
</script>

<template>
    <KoreBoolean :value="true" />
    <KoreBoolean :value="false" />
    <KoreBoolean :value="null" />
</template>
```

`value` es obligatorio. `0` cuenta como no. `null` pinta un guion gris, con el texto «Sin valor».

## Con texto

`showLabel` escribe el texto al lado del icono. `trueLabel` y `falseLabel` lo cambian:

```vue
<KoreBoolean :value="activo" show-label true-label="Activo" false-label="Inactivo" />
```

## Iconos y colores

`trueIcon` y `falseIcon` admiten un componente o el nombre con el que se registró en `createKoreUi({ icons })`. `trueColor` y `falseColor` son `primary`, `secondary`, `success`, `warning`, `destructive`, `info` o `muted`. Para toda la aplicación:

```ts
createKoreUi({ ui: { boolean: { trueColor: 'primary', falseColor: 'muted' } } });
```

## Tamaños

`size` es `sm`, `md` o `lg`.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `value` | `boolean \| number \| null` | obligatoria | El valor. `null` es «no se sabe» |
| `trueIcon` | `Component \| string` | — | Icono del sí. Sin él, `ui.boolean.trueIcon` o una marca |
| `falseIcon` | `Component \| string` | — | Icono del no. Sin él, `ui.boolean.falseIcon` o un aspa |
| `trueColor` | `KoreTone` | — | Color del sí. Sin él, `ui.boolean.trueColor`, que de fábrica es `success` |
| `falseColor` | `KoreTone` | — | Color del no. Sin él, `ui.boolean.falseColor`, que de fábrica es `destructive` |
| `trueLabel` | `string` | — | Texto del sí. Sin él, «Sí» en el idioma de la aplicación |
| `falseLabel` | `string` | — | Texto del no. Sin él, «No» |
| `size` | `sm \| md \| lg` | `md` | Tamaño |
| `showLabel` | `boolean` | `false` | Escribe el texto al lado |

## Accesibilidad

- Sin `showLabel` es un `role="img"` cuyo nombre es el texto del estado: no depende del color ni del icono.
- El «Sin valor» de `null` no se puede cambiar por componente; está en `messages.vue.no_value`.
