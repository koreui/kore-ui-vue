# KoreTimeline

Lista ordenada de eventos unidos por una línea, cada uno con su marcador, título y fecha. Sirve para historiales, seguimiento de pedidos o registros de actividad.

## Uso básico

```vue
<script setup lang="ts">
import { KoreTimeline, KoreTimelineItem } from '@kore-ui/vue';
</script>

<template>
    <KoreTimeline>
        <KoreTimelineItem label="Pedido realizado" timestamp="15 de marzo de 2024" datetime="2024-03-15">
            Tu pedido se ha registrado.
        </KoreTimelineItem>
        <KoreTimelineItem label="Enviado" timestamp="16 de marzo de 2024" datetime="2024-03-16" />
    </KoreTimeline>
</template>
```

`timestamp` es el texto que se lee y `datetime` la fecha exacta, que va en el atributo de una etiqueta `<time>`.

## Desde un array

```vue
<KoreTimeline
    :items="[
        { label: 'Pedido', timestamp: '12 ene', datetime: '2026-01-12', color: 'success' },
        { label: 'Enviado', timestamp: '14 ene', description: 'Con seguimiento' },
    ]"
/>
```

El slot `item` recibe `item` e `index`, y sustituye a `description`.

## Iconos y colores

`icon` pinta un icono dentro del marcador; sin él, el marcador es un punto. `color` admite `primary`, `success`, `warning`, `destructive`, `info` y `muted`. El `color` de `KoreTimeline` es el de los eventos que no digan otro.

## Variantes

`left` (la de fábrica) pone los marcadores a la izquierda, `right` a la derecha, y `alternate` en el centro, con el contenido cambiando de lado en cada evento.

## Props

### KoreTimeline

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `items` | `{ label, description, timestamp, datetime, icon, color }[]` | — | Los eventos. O pon `KoreTimelineItem` en el slot |
| `variant` | `left \| right \| alternate` | — | Sin ella, `ui.timeline.variant` (`left`) |
| `color` | `primary \| success \| warning \| destructive \| info \| muted` | `primary` | El de los eventos que no digan otro |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

### KoreTimelineItem

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | — | Título del evento |
| `timestamp` | `string` | — | Fecha u hora, como se quiere leer |
| `datetime` | `string` | — | La fecha exacta, en ISO |
| `icon` | `Component \| string` | — | Icono del marcador |
| `color` | `primary \| success \| warning \| destructive \| info \| muted` | — | Sin él, el de `KoreTimeline` |

## Slots

| Slot | Descripción |
|---|---|
| `default` | En `KoreTimeline`, eventos sueltos, después de `items`; en `KoreTimelineItem`, la descripción |
| `item` | De `KoreTimeline`: la descripción de cada elemento de `items`. Recibe `item` e `index` |

## Configuración

```ts
createKoreUi({
    ui: { timeline: { variant: 'left' } },
});
```

## Accesibilidad

- Es una lista ordenada, así que un lector de pantalla anuncia cuántos eventos hay y en cuál está.
- Pasa `datetime` cuando conozcas la fecha exacta: un texto como «12 ene» no dice el año.
