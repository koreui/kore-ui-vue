# KoreChartHeatmap

Una matriz de celdas en la que el color es el valor. Sirve para ver patrones en dos dimensiones, como la actividad por hora y día. Va dentro de un [KoreChart](chart.md), sin otras marcas.

## Uso básico

```vue
<script setup lang="ts">
import { KoreChart, KoreChartHeatmap } from '@kore-ui/vue';

const actividad = [
    { dia: 'Lun', hora: '09', sesiones: 72 },
    { dia: 'Lun', hora: '10', sesiones: 68 },
    { dia: 'Mar', hora: '09', sesiones: 81 },
];
</script>

<template>
    <KoreChart :data="actividad" x="hora" height="14rem" aria-label="Actividad por hora y día">
        <KoreChartHeatmap y="sesiones" row="dia" :buckets="6" />
    </KoreChart>
</template>
```

Cada fila de `data` es una celda: `x` da la columna, `row` la fila e `y` el valor. Es lo que devuelve un `GROUP BY` por dos columnas.

- Las columnas y las filas salen en el orden en que aparecen por primera vez. Ordena la consulta por las dos.
- Si falta una combinación, o su valor es `null`, la celda queda sin color. No es un cero.
- Con muchas columnas se omiten etiquetas; las celdas se dibujan todas.

## Escalones de color

El color no es un degradado: se reparte en `buckets` tonos, de 3 a 7. El valor mínimo cae siempre en el primero y el máximo, en el último. Debajo, una leyenda enseña la escala.

El tooltip y la leyenda salen sin pedirlos. Se quitan con `<KoreChartTooltip :show="false" />` y `<KoreChartLegend :show="false" />`.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `y` | `string \| (fila, i) => unknown` | obligatoria | De dónde sale el valor |
| `label` | `string` | la columna de `y` | El nombre del valor en el tooltip |
| `row` | `string \| (fila, i) => unknown` | obligatoria | La columna que da la fila de cada celda |
| `buckets` | `number` | `5` | Cuántos tonos, de 3 a 7 |
| `show` | `boolean` | `true` | `false` la quita sin dejar su color a la siguiente |

## Accesibilidad

La tabla accesible es la misma matriz, con el nombre de cada fila y de cada columna. Con el foco en el mapa, las flechas recorren las celdas en las cuatro direcciones.
