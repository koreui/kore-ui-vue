# KoreChartFunnel

Un embudo: las etapas de un proceso como franjas cuyo ancho es su valor. Sirve para ver cuánto se pierde en cada paso. Va dentro de un [KoreChart](chart.md), sin otras marcas.

## Uso básico

```vue
<script setup lang="ts">
import { KoreChart, KoreChartFunnel } from '@kore-ui/vue';

const conversion = [
    { etapa: 'Visitas', usuarios: 12000 },
    { etapa: 'Registros', usuarios: 4800 },
    { etapa: 'Pagan', usuarios: 620 },
];
</script>

<template>
    <KoreChart :data="conversion" x="etapa" height="18rem" aria-label="Embudo de conversión">
        <KoreChartFunnel y="usuarios" />
    </KoreChart>
</template>
```

Las etapas salen en el orden de las filas: no se reordenan.

## Cifras de cada etapa

Junto a cada una van tres cifras:

- **El valor**, con el `format` del gráfico. Un `null` cuenta como cero.
- **La conversión:** el porcentaje sobre la primera etapa.
- **La pérdida:** el porcentaje que se pierde respecto a la etapa anterior, en rojo. La primera no la tiene.

El color dice el orden, de la primera etapa a la última, y no se puede cambiar.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `y` | `string \| (fila, i) => unknown` | obligatoria | De dónde sale el valor |
| `label` | `string` | — | El nombre de la lista de cifras para un lector de pantalla |
| `highlight` | `boolean` | `true` | Señalar una etapa atenúa las demás. De fábrica, `chart.highlight` |
| `show` | `boolean` | `true` | `false` la quita sin dejar su color a la siguiente |

## Accesibilidad

Las cifras son una lista de texto. El dibujo está oculto para los lectores de pantalla.
