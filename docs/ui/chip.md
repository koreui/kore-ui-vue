# KoreChip

Elemento compacto para una etiqueta, un filtro o algo seleccionado, con icono o imagen y un botón opcional para quitarlo.

## Uso básico

```vue
<script setup lang="ts">
import { KoreChip } from '@kore-ui/vue';
</script>

<template>
    <KoreChip label="Etiqueta" />
    <KoreChip label="Activo" color="success" />
</template>
```

## Colores, variantes y tamaños

- `color`: `muted` (de fábrica), `primary`, `secondary`, `success`, `warning`, `destructive` o `info`.
- `variant`: `soft`, `solid` u `outline`. La de fábrica se cambia en `createKoreUi({ ui: { chip: { variant: 'outline' } } })`.
- `size`: `sm` o `md`.

## Icono e imagen

`icon` admite un componente o el nombre con el que se registró en `createKoreUi({ icons })`. `image` pone una imagen circular y manda sobre `icon`.

## Quitar

`removable` añade un botón. La etiqueta desaparece sola y emite `remove`; con `v-model:open` lo decide el componente de fuera. También se quita con Supr o Retroceso.

```vue
<KoreChip v-for="e in etiquetas" :key="e" :label="e" removable @remove="quitar(e)" />
```

## Marcar

Con `selectable` se marca al pulsar, como un filtro: `v-model:selected`. Sin marcar se pinta con borde; marcada, con su variante, y si era `muted` toma el color principal.

```vue
<KoreChip v-model:selected="soloMios" label="Solo míos" selectable />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model:open` | `boolean` | `true` | Si se ve |
| `v-model:selected` | `boolean` | `false` | Marcada, con `selectable` |
| `label` | `string` | — | Texto |
| `icon` | `Component \| string` | — | Icono delante del texto |
| `image` | `string` | — | Imagen circular delante del texto |
| `color` | `primary \| secondary \| success \| warning \| destructive \| info \| muted` | `muted` | Color |
| `size` | `sm \| md` | `md` | Tamaño |
| `variant` | `soft \| solid \| outline` | — | Sin ella, `ui.chip.variant`, que de fábrica es `soft` |
| `removable` | `boolean` | `false` | Botón de quitar |
| `selectable` | `boolean` | `false` | Se marca al pulsar |
| `disabled` | `boolean` | `false` | Ni se marca ni se quita |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Descripción |
|---|---|
| `default` | Contenido, después de `label` |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `remove` | — | Se ha quitado con el botón o con el teclado |

## Teclado

Supr o Retroceso quitan la etiqueta que tiene el foco. Mantener la tecla pulsada quita solo una.

## Accesibilidad

- El botón de quitar se llama «Quitar: » y el `label`; el texto sale de `messages.ui.remove`.
- El de marcar lleva `aria-pressed`.
- Al quitar una, el foco pasa a la siguiente que se pueda quitar, también si cada una va en un `<li>`.
