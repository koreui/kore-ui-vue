# KoreToolbar

Barra que reparte acciones y controles en tres zonas: inicio, centro y final. Sirve para las acciones de un editor, de una tabla o de la cabecera de una página.

## Uso básico

```vue
<script setup lang="ts">
import { KoreButton, KoreToolbar } from '@kore-ui/vue';
</script>

<template>
    <KoreToolbar aria-label="Documento">
        <template #start><KoreButton label="Guardar" /></template>
        <template #end><KoreButton label="Cancelar" variant="outline" /></template>
    </KoreToolbar>
</template>
```

Lo que escribas fuera de los slots con nombre va a la zona central.

## Con borde

`variant="bordered"` añade borde, fondo y sombra.

## Justificación

`justify` decide cómo se reparten las zonas: `between` (de fábrica), `start`, `center` o `end`.

## Cuando no cabe

Lo que no cabe pasa a otra línea. Con `:wrap="false"` se queda en una.

## Rol

El contenedor lleva `role="toolbar"`, y con él las flechas, Inicio y Fin recorren los controles. Un campo de texto, unas pestañas o un rango conservan sus flechas. Si la barra es la cabecera de una página y no un grupo de controles, pasa `:role="false"`.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `variant` | `default \| bordered` | — | Sin ella, `ui.toolbar.variant` (`default`) |
| `justify` | `between \| start \| center \| end` | `between` | Reparto de las zonas |
| `wrap` | `boolean` | `true` | Lo que no cabe pasa a otra línea |
| `role` | `string \| false` | `toolbar` | `false` lo quita, y con él las flechas |
| `ariaLabel` | `string` | — | Nombre de la barra |

## Slots

| Slot | Descripción |
|---|---|
| `start` | Zona inicial |
| `default` | Zona central |
| `end` | Zona final |

## Configuración

```ts
createKoreUi({
    ui: { toolbar: { variant: 'default' } },
});
```
