# KoreChartAxisX, KoreChartAxisY y KoreChartReference

Ajustan los ejes de un [KoreChart](chart.md) y señalan valores sobre el dibujo. Los ejes salen sin escribirlos: ponlos cuando los valores de fábrica no sirvan.

## Uso básico

```vue
<script setup lang="ts">
import { KoreChart, KoreChartAxisX, KoreChartAxisY, KoreChartBar } from '@kore-ui/vue';

const ventas = [
    { mes: 'Ene', ingresos: 1240 },
    { mes: 'Feb', ingresos: 3180 },
];
</script>

<template>
    <KoreChart :data="ventas" x="mes" aria-label="Ingresos por mes">
        <KoreChartBar y="ingresos" />
        <KoreChartAxisX />
        <KoreChartAxisY :ticks="4" format="currency" />
    </KoreChart>
</template>
```

Un gráfico tiene un solo eje Y, compartido por todas sus series. Para dos medidas con unidades distintas, usa dos gráficos.

## Número de marcas

`ticks` es una pista: el eje busca números redondos y puede poner alguna más o menos. En un eje de categorías, `max-labels` es cuántas se escriben como mucho.

## Dominio fijo

`min` y `max` fijan el eje Y. No se redondean, y lo que se salga se recorta.

## Escala del eje X

| `scale` | Cuándo |
|---|---|
| `auto` | De fechas si todos los valores de `x` lo son; de números en una nube de puntos; si no, de categorías |
| `band` | Categorías: todas ocupan lo mismo |
| `time` | [Fechas](time-axis.md): cada punto está en su momento |
| `linear` | Números: cada punto está en su valor |

Los números hay que pedirlos con `scale="linear"`, porque unos años (2024, 2025) son categorías.

## Referencias

Una línea a una altura (`y`) o en un punto del eje X (`x`). Con `to`, una franja:

```vue
<KoreChart :data="ventas" x="fecha">
    <KoreChartLine y="total" />
    <KoreChartReference :y="900" label="Meta" color="success" />
    <KoreChartReference x="2026-02-10" to="2026-02-14" label="Sin servicio" />
</KoreChart>
```

## En un gráfico horizontal

`KoreChartAxisX` es siempre el de abajo y `KoreChartAxisY`, el de la izquierda, a la hora de ocultarlos con `show`. `ticks`, `min`, `max` y `format` del valor van en `KoreChartAxisY`, también tumbado.

## Props

### KoreChartAxisX

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `show` | `boolean` | `true` | `false` quita sus etiquetas |
| `scale` | `auto \| band \| time \| linear` | `auto` | [Cómo se reparten los valores](#escala-del-eje-x) |
| `timezone` | `string` | `UTC` | En qué zona se leen las fechas: `America/Mexico_City`. De fábrica, `chart.timezone` |
| `ticks` | `number` | `6` | Cuántas marcas buscar en un eje de fechas o de números. De fábrica, `chart.xTicks` |
| `maxLabels` | `number` | `12` | Cuántas etiquetas como mucho en un eje de categorías. De fábrica, `chart.maxXLabels` |
| `format` | `KoreChartFormat` | `number` | Cómo se escriben los números de este eje. Una función vale en cualquiera: recibe el número, la categoría o, con fechas, los milisegundos |

### KoreChartAxisY

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `show` | `boolean` | `true` | `false` quita sus etiquetas |
| `ticks` | `number` | `5` | Cuántas marcas buscar. De fábrica, `chart.ticks` |
| `format` | `KoreChartFormat` | el del gráfico | [Cómo se escriben los valores](chart.md#formato) |
| `min` | `number` | — | Dónde empieza el eje |
| `max` | `number` | — | Dónde termina el eje |

### KoreChartReference

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `show` | `boolean` | `true` | `false` la quita |
| `y` | `number` | — | Una línea a esa altura |
| `x` | `string \| number \| Date` | — | Una línea en ese punto del eje X: una categoría, una fecha o un número |
| `to` | `string \| number \| Date` | — | Hasta dónde: en vez de una línea, una franja |
| `label` | `string` | — | El texto junto a la línea |
| `color` | `KoreChartColor` | — | Un [token o un color CSS](chart.md#colores) |
