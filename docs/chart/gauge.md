# KoreChartGauge

Un medidor: un solo número sobre un arco, con el color del rango en el que cae. Sirve para indicadores con umbrales, como el uso de un disco. Va dentro de un [KoreChart](chart.md), sin otras marcas.

## Uso básico

```vue
<script setup lang="ts">
import { KoreChart, KoreChartGauge } from '@kore-ui/vue';
</script>

<template>
    <KoreChart :data="[{ uso: 72.5 }]" format="percent" height="12rem" aria-label="Disco">
        <KoreChartGauge y="uso" caption="Disco usado" :thresholds="{ 60: 'success', 85: 'warning', 100: 'destructive' }" />
    </KoreChart>
</template>
```

Si `data` tiene varias filas, usa la primera con dato.

## Rangos de color

Cada clave de `thresholds` es hasta dónde llega un color. El valor toma el del primer límite que no supera y, si los supera todos, el del último. Una marca sobre el arco señala cada límite intermedio. Los colores son [los mismos](chart.md#colores) que en una serie.

Sin `thresholds`, el arco es del primer color de la paleta y no dice si el valor es bueno o malo.

## El arco

`min` y `max` fijan el rango y `sweep`, los grados que abarca: 270 es un velocímetro y 180, un semicírculo. Un valor fuera del rango deja el arco vacío o lleno, y el número sigue siendo el de verdad. Se escribe con el `format` del gráfico.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `y` | `string \| (fila, i) => unknown` | obligatoria | De dónde sale el valor |
| `label` | `string` | `caption`, o el del gráfico | El nombre para un lector de pantalla |
| `min` | `number` | `0` | El principio del arco |
| `max` | `number` | `100` | El final del arco |
| `sweep` | `number` | `270` | Los grados que abarca, de 10 a 350 |
| `thresholds` | `Record<number, KoreChartColor>` | — | [Hasta dónde llega cada color](#rangos-de-color) |
| `caption` | `string` | — | El texto bajo el número |
| `show` | `boolean` | `true` | `false` la quita sin dejar su color a la siguiente |

## Accesibilidad

El arco es una imagen con nombre: «Disco usado: 72,5 %». El nombre sale de `label`, de `caption` o del gráfico, en ese orden. El rango de color no se anuncia: si el estado importa, escríbelo también.
