# KoreChartZoom

Amplía un tramo del eje X y deja moverse por él. Sirve cuando hay más datos de los que se leen de una vez. Va dentro de un [KoreChart](chart.md) con barras, líneas, áreas o puntos.

## Uso básico

```vue
<KoreChart :data="visitas" x="dia" tooltip zoom>
    <KoreChartArea y="total" label="Visitas" />
</KoreChart>
```

La prop `zoom` lo pone con sus valores de fábrica. Para ajustarlo, su componente: `<KoreChartZoom :slider="false" />`.

Todo ocurre en el navegador, con las filas de `data`. El eje Y se ajusta a lo que se ve. Hacen falta tres filas o más.

## Gestos

| Gesto | Qué hace |
|---|---|
| Arrastrar sobre el dibujo | Amplía el tramo marcado |
| Doble clic | Vuelve a enseñar todo |
| `Ctrl` o `⌘` y la rueda, o dos dedos en el panel táctil | Amplía o reduce donde está el puntero |
| Arrastrar la ventana del gráfico pequeño | Se mueve por los datos |
| Arrastrar un borde de esa ventana | Cambia cuánto se ve |
| Los botones | Ampliar, reducir y ver todo |

Con el dedo y con tooltip, arrastrar recorre los datos: se amplía con los botones.

## El tramo que se ve

`v-model:window` es el tramo, en tanto por ciento del total: `[25, 50]`. `null` es todo. Dos gráficos que lo comparten se amplían a la vez, y el segundo no necesita `zoom`:

```vue
<KoreChart v-model:window="tramo" :data="visitas" x="dia" zoom><KoreChartArea y="total" /></KoreChart>
<KoreChart v-model:window="tramo" :data="visitas" x="dia"><KoreChartBar y="rebotes" /></KoreChart>
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `show` | `boolean` | `true` | `false` lo quita, también si el gráfico lleva la prop `zoom` |
| `slider` | `boolean` | `true` | El gráfico pequeño de debajo, con todo el periodo |
| `wheel` | `boolean` | `true` | Ampliar con `Ctrl` o `⌘` y la rueda, o con dos dedos en el panel táctil |

## Teclado

Con el foco en la ventana del gráfico pequeño:

| Tecla | Qué hace |
|---|---|
| `←` `→` | La mueve un 5 %. Con `Mayús`, un 25 % |
| `+` `-` | Amplía o reduce |
| `Inicio` | Vuelve a enseñar todo |
