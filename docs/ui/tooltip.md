# KoreTooltip

Texto breve de ayuda que aparece junto a un control al pasar el ratón por encima o al enfocarlo.

## Uso básico

```vue
<script setup lang="ts">
import { KoreButton, KoreTooltip } from '@kore-ui/vue';
import { Ellipsis } from '@lucide/vue';
</script>

<template>
    <KoreTooltip text="Más opciones">
        <KoreButton :icon="Ellipsis" aria-label="Más" />
    </KoreTooltip>
</template>
```

El control va en el slot. El texto es texto plano.

## Posición y espera

`position` es el lado del control: `top` (de fábrica), `bottom`, `left` o `right`, y también con `-start` o `-end` detrás. Si no cabe en ese lado, sale en el contrario. `delay` son los milisegundos que tarda en aparecer.

## Con el dedo y con el teclado

Sale con el ratón y con el foco del teclado; se va al salir, al pulsar y con Escape. En una pantalla táctil sale al mantener el dedo, y al soltar no se pulsa lo de dentro.

**Pon algo enfocable dentro.** Un texto suelto no lo alcanza quien usa el teclado. Y el tooltip no sustituye al nombre: un botón de solo icono necesita su `aria-label`.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `text` | `string \| null` | — | El texto. Vacío, no hay tooltip |
| `position` | `KorePlacement` | — | Lado en el que aparece. Sin ella, `ui.tooltip.position` (`top`) |
| `delay` | `number` | — | Milisegundos de espera. Sin ella, `ui.tooltip.delay` (`200`) |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Descripción |
|---|---|
| `default` | El control al que acompaña |

## Configuración

```ts
createKoreUi({
    ui: { tooltip: { position: 'top', delay: 200 } },
});
```

## Accesibilidad

- El control del slot recibe un `aria-describedby` con el texto, junto a lo que ya tuviera: un lector de pantalla lo lee aunque el tooltip no esté abierto.
- El recuadro visible lleva `aria-hidden="true"`, para que no se lea dos veces.
