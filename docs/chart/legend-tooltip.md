# KoreChartLegend y KoreChartTooltip

La leyenda dice qué es cada color, y apaga y enciende series. El tooltip enseña los valores del dato señalado. Van dentro de un [KoreChart](chart.md).

## Uso básico

Las props `legend` y `tooltip` de `KoreChart` los ponen con sus valores de fábrica:

```vue
<KoreChart :data="ventas" x="mes" legend tooltip>
    <KoreChartBar y="gastos" label="Gastos" />
    <KoreChartLine y="ingresos" label="Ingresos" />
</KoreChart>
```

Para ajustarlos, usa sus componentes:

```vue
<KoreChart :data="ventas" x="mes">
    <KoreChartBar y="gastos" label="Gastos" />
    <KoreChartLegend position="bottom" />
    <KoreChartTooltip :crosshair="false" />
</KoreChart>
```

## Apagar series

Cada entrada de la leyenda es un botón. Apagar una serie la quita del dibujo, del tooltip y de la tabla accesible, y el eje Y se reajusta a las que quedan. Con todas apagadas quedan los ejes.

`v-model:hidden` lee y cambia cuáles están apagadas, por su `id` o por la columna de `y`:

```vue
<KoreChart v-model:hidden="apagadas" :data="ventas" x="mes" legend>…</KoreChart>
```

## Cómo se señala un dato

Con el ratón, el dedo o las flechas del teclado. El tooltip va al dato más cercano y enseña todas las series de esa fila; las que no tienen dato escriben «—». El slot `tooltip` cambia su contenido:

```vue
<KoreChart :data="ventas" x="mes" tooltip>
    <KoreChartBar y="ingresos" label="Ingresos" />
    <template #tooltip="{ row, label }">{{ label }}: {{ row.ingresos }}</template>
</KoreChart>
```

## En los demás tipos

- Un donut y un embudo llevan su propia lista con las cifras.
- Un mapa de calor lleva tooltip y leyenda sin pedirlos.
- Un medidor no tiene ninguno de los dos.

## Props

### KoreChartLegend

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `show` | `boolean` | `true` | `false` la quita, también si el gráfico lleva la prop `legend` |
| `position` | `top \| bottom` | `top` | Encima o debajo del dibujo |

### KoreChartTooltip

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `show` | `boolean` | `true` | `false` lo quita, también si el gráfico lleva la prop `tooltip` |
| `crosshair` | `boolean` | `true` | La línea que marca la fila señalada |

## Accesibilidad

Las entradas de la leyenda son botones con `aria-pressed`, y el nombre de la serie va siempre escrito junto al color.
