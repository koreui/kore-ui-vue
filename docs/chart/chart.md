# KoreChart

Gráficos en SVG y HTML, sin librerías. El servidor los pinta enteros y siguen el tema solos.

```vue
<KoreChart :data="ventas" x="fecha" title="Ventas" legend tooltip>
    <KoreChartArea y="tienda" label="Tienda" />
    <KoreChartLine y="web" label="Web" />
</KoreChart>
```

`data` es la lista tal como la manda el servidor. `x` e `y` son el nombre de una columna (`total`, `cliente.nombre`) o una función `(fila, i) => valor`. Un decimal que llega como texto (`"12.50"`) vale; un `null` es un hueco, no un cero.

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `data` | `T[]` | `[]` | Una fila por punto |
| `x` | `string \| función` | el número de fila | El eje X, o los nombres |
| `marks` | `KoreChartMark[]` | — | Las marcas como lista: `[{ type: 'bar', y: 'total' }]` |
| `title` | `string` | — | También es su nombre para los lectores de pantalla |
| `ariaLabel` | `string` | `title` | Ponlo si no hay título |
| `height` | `string \| number` | `16rem` | |
| `aspect` | `string \| number` | — | La proporción, en vez del alto: `16 / 9` |
| `orientation` | `vertical \| horizontal` | `vertical` | `horizontal` tumba las barras |
| `grid` | `boolean` | `true` | |
| `legend` | `boolean \| top \| bottom` | `false` | |
| `tooltip`, `zoom` | `boolean` | `false` | |
| `format` | [formato](#formato) | `number` | Cómo se escriben los valores |
| `skeleton` | `boolean \| number` | `false` | La silueta, mientras llegan los datos |

| `v-model` | Tipo | Descripción |
|---|---|---|
| `v-model:active` | `number \| null` | La fila señalada. Compartido entre dos gráficos, los sincroniza |
| `v-model:hidden` | `string[]` | Las series apagadas en la leyenda |
| `v-model:window` | `[number, number] \| null` | El tramo que se ve, en % del total. Funciona también sin `zoom`, para seguir a otro gráfico |

Los tres son opcionales. Evento `select` (`{ row, index, indexes, series }`) al pulsar un dato, o con Intro. Slots: `title`, `empty` (`isZoomed`), `tooltip` (`row`, `index`, `label`, `series`) y `center` (`value`, `label`), el hueco de un donut o de un medidor.

## Marcas

Van en el slot, directamente: dentro de otro componente no se leen. Valen `v-if`, `v-for` y `:show`. Para repartirlas entre componentes, usa `marks`.

Todas tienen `y`, `label` y `show`. Con `:show="false"` la marca no se ve pero guarda su color; con `v-if`, las siguientes cambian el suyo.

| Marca | Props |
|---|---|
| `KoreChartLine` | `color`, `id`, `curve` (`linear`, `monotone`, `step`), `dots`, `maxGap` |
| `KoreChartArea` | Lo de la línea, menos `dots`, y `stack` |
| `KoreChartBar` | `color`, `id`, `stack` |
| `KoreChartScatter` | `color`, `id`, `size`, la columna que da el tamaño |
| `KoreChartWaterfall` | `total`, la columna que marca los totales, y `connectors` |
| `KoreChartDonut` | `inner` (0 es una tarta), `pad`, `max`, `highlight` |
| `KoreChartFunnel` | `highlight` |
| `KoreChartGauge` | `min`, `max`, `sweep` (180 es un semicírculo), `thresholds`, `caption` |
| `KoreChartHeatmap` | `row`, la columna de las filas, y `buckets` (3 a 7) |

Línea, área, barra y puntos se mezclan, y se pintan en el orden en que se escriben. Las demás van solas en su gráfico. Las que tienen el mismo `stack` se apilan.

Hay ocho colores que se distinguen con daltonismo, y cinco en una nube de puntos. La serie siguiente sale en gris y avisa en la consola: agrupa las menores. Un donut lo hace solo: a partir de `max` porciones, las menores se juntan en «Otros».

`color` es un token (`primary`, `success`, `chart-1`…`chart-8`) o un color CSS con `#` o función: `#e11d48`, `oklch(…)`, `var(--mio)`. Los nombres (`tomato`) no valen.

```vue
<KoreChart :data="[{ uso: 72.5 }]" format="percent" aria-label="Disco">
    <KoreChartGauge y="uso" caption="Disco usado" :thresholds="{ 60: 'success', 85: 'warning', 100: 'destructive' }" />
</KoreChart>
```

En una cascada, cada fila es un cambio y las marcadas en `total` son el acumulado. Con su valor a `null`, el total se calcula solo.

## Ejes

```vue
<KoreChartAxisX timezone="America/Mexico_City" />
<KoreChartAxisY :min="0" format="currency" />
```

| `KoreChartAxisX` | De fábrica | Descripción |
|---|---|---|
| `scale` | `auto` | `band`, `time` o `linear`. Con fechas ISO u objetos `Date`, `auto` es `time` |
| `timezone` | `chart.timezone` | |
| `ticks`, `maxLabels` | `6`, `12` | Cuántas etiquetas buscar, y cuántas como mucho si son categorías |
| `format` | `number` | Los formatos con nombre son para `scale="linear"`. Una función vale en cualquier eje: recibe el número, la categoría o, con fechas, los milisegundos |
| `show` | `true` | |

| `KoreChartAxisY` | De fábrica | Descripción |
|---|---|---|
| `min`, `max` | — | Lo que se salga se recorta |
| `ticks` | `5` | Una pista: salen números redondos |
| `format` | el del gráfico | |
| `show` | `true` | |

En un eje de fechas cada punto está en su momento: tres días sin datos ocupan tres días. La línea cruza ese hueco salvo que le pongas `max-gap="2d"`. Las barras miden lo que la separación más pequeña entre dos fechas: si dos lecturas van muy juntas, todas salen finas, y con `scale="band"` no. Los números hay que pedirlos con `scale="linear"`, porque unos años son categorías; una nube de puntos ya los usa.

La zona es fija (UTC) y no la del navegador: el servidor no la conoce y pintaría otra hora. Una fecha sin zona escrita se lee en la del gráfico.

## Referencias

```vue
<KoreChartReference :y="900" label="Meta" color="success" />
<KoreChartReference x="2026-02-10" to="2026-02-14" label="Sin servicio" />
```

Una línea a una altura (`y`) o en un punto del eje X (`x`). Con `to`, una franja.

## Formato

`number`, `currency`, `percent` (73 se escribe «73 %»), `compact`, unas opciones de `Intl.NumberFormat` o una función. El idioma y la moneda son los de `form.number`, o los de `chart`.

## Leyenda, tooltip y zoom

Las props `legend`, `tooltip` y `zoom` bastan. Para ajustarlos, sus componentes: `KoreChartLegend` (`position`), `KoreChartTooltip` (`crosshair`) y `KoreChartZoom` (`slider`, `wheel`).

- La leyenda apaga y enciende series. Con todas apagadas quedan los ejes.
- El tooltip sigue al ratón, al dedo y a las flechas. En un gráfico tumbado se recorre con arriba y abajo.
- El zoom se hace arrastrando sobre el dibujo, con Ctrl o ⌘ y la rueda, con la barra de abajo o con los botones. Doble clic vuelve. El eje del valor se ajusta a lo que se ve. Con el dedo, si hay tooltip, arrastrar recorre los datos y se amplía con los botones.

## Datos que llegan solos

```vue
<KoreChartStream every="5s" :load="() => visitAsync((cb) => router.reload({ only: ['lecturas'], ...cb }))" />
```

`load` trae los datos como quieras. Si devuelve una promesa, no se vuelve a pedir hasta que acabe. Se para con la pestaña oculta, con el gráfico ampliado y mientras alguien señala un dato. Dos gráficos con la **misma función** en `load` piden una sola vez, y señalar uno para los dos: decláralas en el `<script>`, porque dos funciones iguales escritas en la plantilla son distintas. Fija `min` y `max` del eje para que no cambie de escala con cada lectura.

Barras y puntos se deslizan a su sitio. Si hay una línea o un área no se anima nada, porque el trazo no puede y se despegarían de él.

## Configuración

`createKoreUi({ chart: { … } })`: `height`, `ticks`, `xTicks`, `maxXLabels`, `barPadding`, `tableMaxRows` (500), `timezone` (`UTC`), `locale`, `currency`, `highlight` y `emptyIcon`.

## Accesibilidad

El dibujo está oculto para los lectores de pantalla, que leen una tabla con los mismos datos (hasta `tableMaxRows` filas). Con tooltip o `select`, el gráfico recibe el foco y las flechas leen cada dato.

## Diferencias con kore-ui

- `compact` escribe como cada idioma: «7 mil» en español y «7K» en inglés.
- `call`, en los datos en directo, es `load`.
- La moneda es la de `form.number` y no el euro. Se cambia en `chart.currency`.
- La geometría se calcula en TypeScript y no en PHP, en el servidor con SSR y en el navegador. El resultado es el mismo.
- El zoom no pide nada al servidor, y no necesita un `v-model`.
- Lo que allí es una excepción (mezclar un donut con una línea, un color mal escrito, una novena serie) aquí avisa en la consola y pinta lo que se puede.
- Una nube de puntos usa un eje de números sin pedirlo.
- Nuevo: `KoreChartReference`, `marks`, `select`, teclado, gráficos sincronizados, rueda, `orientation` con tooltip, formato con `Intl` o función, donut con `max`, ejes que se reajustan al apagar una serie, y etiquetas que se ajustan al ancho en vez de recortarse.
