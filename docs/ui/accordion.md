# KoreAccordion

Lista de paneles que se abren y se cierran al pulsar su cabecera. Cada panel es un `KoreAccordionItem` dentro de un `KoreAccordion`.

## Uso básico

```vue
<script setup lang="ts">
import { KoreAccordion, KoreAccordionItem } from '@kore-ui/vue';
</script>

<template>
    <KoreAccordion>
        <KoreAccordionItem id="envio" title="¿Cuánto tarda el envío?">Entre dos y cuatro días.</KoreAccordionItem>
        <KoreAccordionItem id="pago" title="¿Cómo se paga?">Con tarjeta.</KoreAccordionItem>
    </KoreAccordion>
</template>
```

De fábrica solo hay un panel abierto: al abrir uno se cierra el anterior. Con `multiple` pueden estar abiertos varios.

## Abrir desde el código

`v-model` lleva el `id` del panel abierto, o un array de `id` con `multiple`. Mientras es `undefined`, manda el `open` de cada elemento.

```vue
<KoreAccordion v-model="abierto">…</KoreAccordion>
<KoreAccordion v-model="abiertos" multiple>…</KoreAccordion>
```

## Variantes

`bordered` (de fábrica) rodea la lista con un borde, `flush` solo separa los paneles con una línea y `separated` pinta cada panel como una caja.

```vue
<KoreAccordion variant="separated">…</KoreAccordion>
```

## Icono, título y deshabilitado

`icon` admite un componente o el nombre con el que se registró en `createKoreUi({ icons })`. El slot `title` sustituye al texto y recibe `open`. Un elemento con `disabled` no se abre ni se cierra.

```vue
<KoreAccordionItem id="perfil" :icon="User">
    <template #title="{ open }">Perfil {{ open ? '(abierto)' : '' }}</template>
    Configuración del perfil.
</KoreAccordionItem>
```

## Contenido diferido

Con `lazy`, el contenido se pinta la primera vez que se abre el panel; con `lazy="unmount"`, solo mientras está abierto.

## Anidar

Dentro de un `KoreAccordionItem`, los elementos interiores van en su propio `KoreAccordion`: si no, se apuntan al de fuera. Un `KoreAccordionItem` sin `KoreAccordion` se abre y se cierra por su cuenta.

## Configuración

La variante de fábrica se cambia en `createKoreUi({ ui: { accordion: { variant: 'flush' } } })`.

## Props

### KoreAccordion

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `string \| number \| (string \| number)[] \| null` | — | El `id` de lo abierto. Un array con `multiple` |
| `multiple` | `boolean` | `false` | Varios paneles abiertos a la vez |
| `variant` | `bordered \| flush \| separated` | — | Aspecto. Sin él, `ui.accordion.variant`, que de fábrica es `bordered` |
| `headingLevel` | `2 \| 3 \| 4 \| 5 \| 6` | `3` | El nivel de encabezado de los títulos |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

### KoreAccordionItem

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `id` | `string \| number` | — | Con el que aparece en el `v-model`. Sin él se genera uno |
| `title` | `string` | — | Texto de la cabecera |
| `icon` | `Component \| string` | — | Icono antes del título |
| `disabled` | `boolean` | `false` | No se puede abrir ni cerrar |
| `open` | `boolean` | `false` | Empieza abierto. Con el `v-model` del acordeón definido, manda este |
| `lazy` | `boolean \| 'unmount'` | `false` | Cuándo se pinta el contenido |

## Slots

De `KoreAccordionItem`:

| Slot | Descripción |
|---|---|
| `default` | Contenido del panel |
| `title` | En el lugar de `title`. Recibe `open` |

El slot por defecto de `KoreAccordion` lleva los elementos.

## Accesibilidad

- La cabecera es un `<button>` dentro de un encabezado, con `aria-expanded` y `aria-controls`: se abre y se cierra con Intro o Espacio.
- El panel es un `role="region"` nombrado por su cabecera.
- Lo que hay en un panel cerrado queda fuera del tabulador (`inert`).
- Si un formulario tiene un campo obligatorio sin rellenar dentro de un panel cerrado, al enviarlo se abre el panel.
