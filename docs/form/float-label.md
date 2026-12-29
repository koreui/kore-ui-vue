# KoreFloatLabel

Envuelve un campo y hace que su etiqueta esté dentro del control mientras está vacío, y suba al enfocarlo o cuando tiene valor. Sirve para formularios compactos.

## Uso básico

```vue
<script setup lang="ts">
import { KoreFloatLabel, KoreInput } from '@kore-ui/vue';
import { ref } from 'vue';

const nombre = ref('');
</script>

<template>
    <KoreFloatLabel label="Nombre completo">
        <KoreInput v-model="nombre" name="nombre" />
    </KoreFloatLabel>
</template>
```

El campo de dentro va sin `label`: el nombre se lo da este componente. Si tiene `placeholder`, se ve cuando la etiqueta ha subido.

## Variante over

Es la de fábrica. La etiqueta está centrada dentro del campo y sube sobre el borde superior.

## Variante in

La etiqueta no sale del campo: se encoge y sube, y el texto se escribe debajo. En un código de [`KoreInputOtp`](input-otp.md) no cabe dentro, así que va al borde.

## Variante on

La etiqueta está siempre sobre el borde. Solo cambia de color.

## Con otros campos

Funciona con los campos de la librería que tienen un control de texto, un `<select>` o un botón que abre un panel, y con un `<input>` propio.

```vue
<KoreFloatLabel label="Contraseña">
    <KorePassword v-model="clave" />
</KoreFloatLabel>

<KoreFloatLabel label="Biografía" variant="in">
    <KoreTextarea v-model="biografia" />
</KoreFloatLabel>
```

Un campo de fecha del navegador, un color, un archivo, un código o un `<select>` cuya primera opción tiene texto siempre enseñan algo, así que en ellos la etiqueta está siempre arriba.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | — | Texto de la etiqueta |
| `variant` | `over \| in \| on` | `over` | Comportamiento de la etiqueta |
| `required` | `boolean` | `false` | Pone el asterisco |
| `animated` | `boolean` | `true` | `false` apaga la transición |

## Slots

| Slot | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `default` | — | — | El campo al que se le pone la etiqueta |

## Accesibilidad

- Al montarse busca el control de dentro y une la etiqueta con `for` e `id`. Si el control no tiene `id`, le pone uno.
- `required` en este componente solo pinta el asterisco: quien valida es el campo de dentro.
