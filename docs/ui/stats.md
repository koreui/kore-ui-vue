# KoreStats

Tarjeta para una métrica: una cifra con su etiqueta, un icono y la variación respecto a un valor anterior.

## Uso básico

```vue
<script setup lang="ts">
import { KoreStats } from '@kore-ui/vue';
import { Users } from '@lucide/vue';
</script>

<template>
    <KoreStats label="Usuarios totales" :value="12450" :icon="Users" />
</template>
```

Un número cuenta desde cero hasta su valor la primera vez que se ve, y va de uno a otro cuando cambia. En una página que llega ya pintada del servidor no cuenta al cargar: el número está a la vista. Un texto se deja como está.

## Formato de la cifra

El número se escribe con el idioma de `form.number.locale`. `format` recibe las opciones de `Intl.NumberFormat` o una función:

```vue
<KoreStats label="Ventas" :value="48250" :format="{ style: 'currency', currency: 'MXN' }" />
<KoreStats label="Disco" :value="0.82" :format="(n) => `${Math.round(n * 100)} %`" />
```

## Con tendencia

Con `previous-value` se calcula la variación en porcentaje, redondeada a un decimal. Si ya la tienes calculada, pásala en `change`.

```vue
<KoreStats label="Usuarios" :value="1250" :previous-value="1000" />
<KoreStats label="Gastos" :value="800" :previous-value="1000" invert-trend />
```

`trend="auto"` (de fábrica) elige la flecha y el color según el signo; con un cambio de 0 % va en gris y sin flecha. `up` y `down` fijan la dirección y `none` oculta la variación. `invert-trend` es para cuando bajar es bueno.

## Colores

`color` cambia el color del icono.

## Variante compact

`variant="compact"` pone el icono, la etiqueta, la cifra y la variación en una fila, con menos relleno.

## Contenido bajo la cifra

El slot va debajo: un texto o un gráfico pequeño.

```vue
<KoreStats label="Pedidos" :value="318">En los últimos 30 días</KoreStats>
```

## Como enlace

Con `href` la tarjeta es un enlace. Una dirección que ejecute código se ignora.

## Sin animación

```vue
<KoreStats label="Total" :value="9999" :animated="false" />
```

La cifra sale ya con su valor, con el formato del idioma.

## Silueta

```vue
<KoreStats label="Ventas" :value="ventas" :skeleton="cargando" />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | — | Etiqueta |
| `value` | `number \| string \| null` | — | La cifra. Un texto se deja como está |
| `previousValue` | `number \| null` | — | Valor anterior, para calcular la variación |
| `change` | `number \| null` | — | La variación en porcentaje, si ya la tienes |
| `trend` | `auto \| up \| down \| none` | `auto` | Dirección de la variación |
| `invertTrend` | `boolean` | `false` | Bajar es bueno: gastos, quejas |
| `format` | `Intl.NumberFormatOptions \| (valor) => string` | — | Cómo se escribe el número. Sin ella, según el idioma |
| `icon` | `Component \| string` | — | Icono |
| `color` | `KoreTone` | `primary` | Color del icono |
| `href` | `string` | — | La tarjeta es un enlace |
| `variant` | `default \| compact` | — | Sin ella, `ui.stats.variant` |
| `animated` | `boolean` | — | Cuenta hasta el valor. Sin ella, `ui.stats.animated` (`true`) |
| `skeleton` | `boolean` | `false` | Pinta la silueta |
| `bordered` | `boolean` | — | Borde. Sin ella, el [aspecto](look.md) general (con borde) |
| `shadow` | `boolean` | — | Sombra. Sin ella, el aspecto general (con sombra) |
| `padding` | `boolean` | — | Relleno. Sin ella, el aspecto general (con relleno) |

## Slots

| Slot | Descripción |
|---|---|
| `default` | Debajo de la cifra y de la variación, en las dos variantes |

## Configuración

```ts
createKoreUi({
    ui: { stats: { variant: 'default', animated: true } },
});
```

## Accesibilidad

- El lector de pantalla y la impresión reciben la cifra final, no la cuenta.
- La cuenta no se hace si el sistema pide reducir el movimiento (`prefers-reduced-motion`).
- La flecha de la variación lleva un texto oculto que dice si sube o baja.
