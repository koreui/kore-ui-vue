# KoreChart

Contenedor de un gráfico. Recibe los datos y, dentro, una marca por cada cosa que se dibuja: barras, líneas, áreas… Dibuja con SVG y HTML, sin librerías, y los colores siguen el tema.

## Uso básico

```vue
<script setup lang="ts">
import { KoreChart, KoreChartBar, KoreChartLine } from '@kore-ui/vue';

const ventas = [
    { mes: 'Ene', ingresos: 1240, gastos: 800 },
    { mes: 'Feb', ingresos: 3180, gastos: 1500 },
    { mes: 'Mar', ingresos: 2470, gastos: 1100 },
];
</script>

<template>
    <KoreChart :data="ventas" x="mes" title="Ingresos y gastos" format="currency" legend tooltip>
        <KoreChartBar y="gastos" label="Gastos" />
        <KoreChartLine y="ingresos" label="Ingresos" curve="monotone" />
    </KoreChart>
</template>
```

Se pinta en el orden en que se escriben las marcas: aquí la línea queda por encima de las barras. Con SSR, el gráfico ya va dibujado en el HTML.

## Componentes

| Componente | Para qué sirve |
|---|---|
| `KoreChart` | El contenedor |
| [`KoreChartBar`](bar.md) | Barras, agrupadas o apiladas |
| [`KoreChartLine`](line.md) | Una línea |
| [`KoreChartArea`](area.md) | El área bajo una línea |
| [`KoreChartScatter`](scatter.md) | Una nube de puntos |
| [`KoreChartDonut`](donut.md) | Un donut o una tarta |
| [`KoreChartWaterfall`](waterfall.md) | Una cascada: los saltos entre un valor inicial y uno final |
| [`KoreChartGauge`](gauge.md) | Un número sobre un arco, con rangos de color |
| [`KoreChartFunnel`](funnel.md) | Un embudo: las etapas de un proceso y lo que se pierde en cada una |
| [`KoreChartHeatmap`](heatmap.md) | Una matriz en la que el color es el valor |
| [`KoreChartAxisX`, `KoreChartAxisY`](axes.md) | Los ejes |
| [`KoreChartReference`](axes.md#referencias) | Una línea o una franja que señala un valor |
| [`KoreChartLegend`, `KoreChartTooltip`](legend-tooltip.md) | La leyenda y el tooltip |
| [`KoreChartZoom`](zoom.md) | Ampliar un tramo |
| [`KoreChartStream`](streaming.md) | Pedir los datos cada cierto tiempo |

Barras, líneas, áreas y puntos se mezclan en un gráfico. Las demás marcas van solas: si se mezclan, las otras no se pintan y en desarrollo sale un aviso en la consola.

## Datos

`data` es una lista de filas, tal como la manda el servidor. `x`, y la `y` de cada marca, son el nombre de una propiedad (`total`, `cliente.nombre`) o una función `(fila, i) => valor`.

- Un número que llega como texto (`"12.50"`) vale.
- Un `null` es un hueco, no un cero: la línea se corta y la barra no se dibuja.
- Si todos los valores de `x` son fechas ISO (`2026-03-05`) u objetos `Date`, el eje X es [de fechas](time-axis.md).

## Marcas

Van directamente en el slot. Dentro de otro componente no se leen. Se pueden poner con `v-if` y `v-for`, o como lista en la prop `marks`, que sirve para decidirlas desde el código:

```vue
<KoreChart :data="ventas" x="mes" :marks="[{ type: 'bar', y: 'gastos' }, { type: 'line', y: 'ingresos' }]" />
```

El color depende del orden. Si una marca desaparece con `v-if`, las siguientes cambian el suyo. Con `:show="false"` no se dibuja, pero conserva su color:

```vue
<KoreChart :data="ventas" x="mes">
    <KoreChartLine y="gastos" label="Gastos" :show="verGastos" />
    <KoreChartLine y="ingresos" label="Ingresos" />
</KoreChart>
```

## Colores

Hay ocho colores de datos, de `chart-1` a `chart-8`, que se reparten en el orden en que se escriben las marcas. Una novena serie sale en gris y avisa en la consola: agrupa las menores o reparte los datos en varios gráficos.

`color` cambia el de una serie. Admite:

- Un token: `primary`, `secondary`, `accent`, `destructive`, `success`, `warning`, `info`, `muted-fg`, `chart-1` a `chart-8`, `seq-1` a `seq-7` u `ord-1` a `ord-7`.
- Un color CSS con `#` o con una función: `#e11d48`, `oklch(…)`, `var(--mio)`.

Con otra cosa, como `tomato`, se usa el color que le tocaba y sale un aviso en la consola.

## Formato

`format` dice cómo se escriben los valores en el eje, el tooltip y la tabla:

| Valor | 7000 se escribe |
|---|---|
| `number` | `7.000` |
| `currency` | con la moneda de la configuración |
| `percent` | `7.000 %`. El dato ya es el porcentaje: 73 es `73 %` |
| `compact` | `7 mil` en español, `7K` en inglés |
| Opciones de `Intl.NumberFormat` | `{ style: 'currency', currency: 'EUR' }`. Con `style: 'percent'`, 0,73 es `73 %` |
| `(valor) => string` | lo que devuelva la función |

El idioma y la moneda son los de `form.number`, o los de `chart.locale` y `chart.currency`.

## Señalar y elegir un dato

`v-model:active` es la posición de la fila señalada en `data`. Dos gráficos que la comparten se mueven a la vez:

```vue
<KoreChart v-model:active="dia" :data="ventas" x="fecha" tooltip><KoreChartLine y="total" /></KoreChart>
<KoreChart v-model:active="dia" :data="ventas" x="fecha" tooltip><KoreChartBar y="pedidos" /></KoreChart>
```

`@select` llega al pulsar un dato, o con Intro cuando está señalado con el teclado:

```vue
<KoreChart :data="ventas" x="mes" @select="({ row }) => router.visit(`/ventas/${row.mes}`)">
    <KoreChartBar y="ingresos" />
</KoreChart>
```

## Estados

- **Cargando:** `skeleton` pinta una silueta en lugar del gráfico. Un número dice cuántas barras tiene.
- **Sin datos:** un mensaje con el icono `chart.emptyIcon`. Se cambia con el slot `empty`.
- **Todas las series apagadas:** quedan los ejes.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `data` | `T[] \| null` | — | Una fila por punto |
| `x` | `string \| (fila, i) => unknown` | el número de fila | La propiedad del eje X, o la de los nombres |
| `marks` | `KoreChartMark[]` | — | [Las marcas](#marcas) como lista, en vez de en el slot o además de ellas |
| `title` | `string` | — | El título. Es también su nombre para un lector de pantalla |
| `ariaLabel` | `string` | `title` | El nombre para un lector de pantalla |
| `height` | `string \| number` | `16rem` | El alto: una medida CSS, o píxeles. De fábrica, `chart.height` |
| `aspect` | `string \| number` | — | La proporción, en vez del alto: `16 / 9` |
| `orientation` | `vertical \| horizontal` | `vertical` | `horizontal` tumba las barras |
| `grid` | `boolean` | `true` | La rejilla |
| `legend` | `boolean \| 'top' \| 'bottom'` | `false` | [La leyenda](legend-tooltip.md) |
| `tooltip` | `boolean` | `false` | [El tooltip](legend-tooltip.md) |
| `zoom` | `boolean` | `false` | [El zoom](zoom.md) |
| `format` | `KoreChartFormat` | `number` | [Cómo se escriben los valores](#formato) |
| `skeleton` | `boolean \| number` | `false` | La silueta, mientras llegan los datos |
| `v-model:active` | `number \| null` | — | La posición en `data` de la fila señalada |
| `v-model:hidden` | `string[]` | — | Las series apagadas en la leyenda, por su `id` o por la columna de `y` |
| `v-model:window` | `[number, number] \| null` | — | El tramo que se ve, en tanto por ciento del total: `[25, 50]`. `null` es todo |

Los tres `v-model` son opcionales: sin ellos, el gráfico lleva ese estado solo.

## Slots

| Slot | Recibe | Descripción |
|---|---|---|
| `default` | — | Las marcas |
| `title` | — | El título, si hace falta algo más que un texto |
| `tooltip` | `{ row, index, label, series }` | El contenido del tooltip |
| `empty` | `{ isZoomed }` | Cuando no hay nada que pintar. `isZoomed` dice si es porque el tramo ampliado está vacío |
| `center` | `{ value, label }` | El hueco de un donut o de un medidor. `value` es el total o el valor, y `label`, ese número ya escrito |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `select` | `{ row, index, indexes, series }` | Se ha pulsado un dato. `indexes` trae más de una fila en la porción «Otros» de un donut, y `series` es `null` si no se ha pulsado justo encima de una marca |
| `update:active` | `number \| null` | Se ha señalado otra fila |
| `update:hidden` | `string[]` | Se ha apagado o encendido una serie |
| `update:window` | `[number, number] \| null` | Ha cambiado el tramo que se ve |

## Teclado

Con `tooltip` o `@select`, el gráfico recibe el foco:

| Tecla | Qué hace |
|---|---|
| `←` `→` | Va al dato anterior o al siguiente. En un gráfico tumbado, `↑` y `↓` |
| `Inicio` `Fin` | Va al primero o al último |
| `Intro` `Espacio` | Lo elige: `select` |
| `Escape` | Deja de señalar |

## Configuración

Los valores de fábrica de todos los gráficos, en `createKoreUi({ chart: { … } })`:

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `height` | `string` | `16rem` | El alto |
| `ticks` | `number` | `5` | Cuántas marcas buscar en el eje Y |
| `xTicks` | `number` | `6` | Cuántas buscar en un eje X de fechas o de números |
| `maxXLabels` | `number` | `12` | Cuántas etiquetas como mucho en un eje X de categorías |
| `barPadding` | `number` | `0.2` | Qué parte del ancho de cada categoría queda libre entre barras |
| `tableMaxRows` | `number` | `500` | Cuántas filas como mucho en la tabla accesible |
| `timezone` | `string` | `UTC` | La zona en la que se leen y se escriben las fechas |
| `locale` | `string` | `es` | El idioma de los números y las fechas. Si no se pone, el de `form.number` |
| `currency` | `string` | `USD` | La moneda de `format="currency"`. Si no se pone, la de `form.number` |
| `highlight` | `boolean` | `true` | Señalar una porción de un donut o una etapa de un embudo atenúa las demás |
| `emptyIcon` | `Component \| string` | `ChartLine` | El icono del gráfico sin datos |

## Accesibilidad

- El dibujo está oculto para los lectores de pantalla. En su lugar leen una tabla con los mismos datos, hasta `tableMaxRows` filas.
- Pon siempre `title` o `aria-label`. Sin ninguno, la tabla se llama «Datos del gráfico».
- Las flechas leen cada dato en voz alta.
