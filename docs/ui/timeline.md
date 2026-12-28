# KoreTimeline

```vue
<KoreTimeline
    :items="[
        { label: 'Pedido', timestamp: '12 ene', datetime: '2026-01-12', color: 'success', icon: 'check' },
        { label: 'Enviado', timestamp: '14 ene', description: 'Con seguimiento' },
    ]"
/>
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `items` | `{ label, description, timestamp, datetime, icon, color }[]` | — | O pon `KoreTimelineItem` en el slot |
| `variant` | `left \| right \| alternate` | `ui.timeline.variant` | |
| `color` | color | `primary` | El de los pasos que no digan otro |
| `animated` | `boolean` | `true` | |

El slot `item` recibe `item` e `index`, y sustituye a la descripción.
