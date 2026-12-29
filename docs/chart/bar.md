# KoreChartBar

Una barra por fila. Sirve para comparar cantidades entre categorías, con varias series agrupadas o apiladas, en vertical o en horizontal. Va dentro de un [KoreChart](chart.md).

## Uso básico

```vue
<script setup lang="ts">
import { KoreChart, KoreChartBar } from '@kore-ui/vue';

const ventas = [
    { mes: 'Ene', ingresos: 1240, gastos: 800 },
    { mes: 'Feb', ingresos: 3180, gastos: 1500 },
];
</script>

<template>
    <KoreChart :data="ventas" x="mes" aria-label="Ingresos por mes" format="currency" tooltip>
        <KoreChartBar y="ingresos" label="Ingresos" />
    </KoreChart>
</template>
```

El eje Y incluye siempre el cero: la longitud de la barra es el valor. Un `null` no dibuja barra.

## Agrupadas y apiladas

Varias marcas sin `stack` se ponen una junto a otra. Las que tienen el mismo `stack` se acumulan en una columna, con la primera abajo:

```vue
<KoreChart :data="canales" x="mes" legend tooltip>
    <KoreChartBar y="web" label="Web" stack="canal" />
    <KoreChartBar y="tienda" label="Tienda" stack="canal" />
</KoreChart>
```

## Horizontales

`orientation="horizontal"` es una prop de `KoreChart`. Pone las categorías a la izquierda y el valor abajo, y deja sitio para nombres largos:

```vue
<KoreChart :data="departamentos" x="depto" orientation="horizontal" tooltip>
    <KoreChartBar y="tickets" />
</KoreChart>
```

Un gráfico horizontal solo admite barras: las demás marcas no se pintan y sale un aviso en la consola. Tiene tooltip y leyenda, pero no zoom ni eje de fechas. El eje del valor busca cuatro marcas como mucho.

## Barras en un eje de fechas

Las barras miden lo que la separación más pequeña entre dos fechas. Si dos lecturas van muy juntas, todas salen finas. Con `scale="band"` en [`KoreChartAxisX`](axes.md), cada fila ocupa lo mismo.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `y` | `string \| (fila, i) => unknown` | obligatoria | De dónde sale el valor |
| `label` | `string` | la columna de `y` | El nombre en la leyenda, el tooltip y la tabla accesible |
| `id` | `string` | la columna de `y` | Con qué se nombra en `v-model:hidden`. Hace falta si `y` es una función |
| `color` | `KoreChartColor` | según el orden | Un [token o un color CSS](chart.md#colores) |
| `stack` | `string` | — | Las barras con el mismo nombre se apilan |
| `show` | `boolean` | `true` | `false` la quita sin dejar su color a la siguiente |
