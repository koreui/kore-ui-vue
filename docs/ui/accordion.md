# KoreAccordion

```vue
<KoreAccordion v-model="abierta">
    <KoreAccordionItem id="envio" title="¿Cuánto tarda el envío?">Entre dos y cuatro días.</KoreAccordionItem>
    <KoreAccordionItem id="pago" title="¿Cómo se paga?" icon="credit-card">Con tarjeta.</KoreAccordionItem>
</KoreAccordion>
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `id \| id[] \| null` | — | Lo abierto. Un array con `multiple` |
| `multiple` | `boolean` | `false` | |
| `variant` | `bordered \| flush \| separated` | `ui.accordion.variant` | |
| `headingLevel` | `2`–`6` | `3` | El nivel de los títulos |
| `animated` | `boolean` | `true` | |

## KoreAccordionItem

`id`, `title` (o su slot, que recibe `open`), `icon`, `disabled`, `lazy` (como en [KoreTab](tab.md)) y `open`, que lo abre al empezar si el `v-model` está sin definir. Fuera de un `KoreAccordion` se abre y se cierra por su cuenta.

Dentro de otro `KoreAccordionItem`, envuelve los elementos en su propio `KoreAccordion`: si no, se apuntan al de fuera.

## Novedades frente a kore-ui

Los títulos son encabezados, el contenido puede ser `lazy`, y lo cerrado queda fuera del tabulador: antes se llegaba a enlaces que no se veían. El panel mide 4 px más: es lo que necesita el anillo de foco de su primera línea para no cortarse.
