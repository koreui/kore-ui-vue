# KoreColorPicker

Selector de color a partir de una paleta de muestras, con un campo para escribir un valor hexadecimal. Sirve para el color de una etiqueta, una categoría o un tema.

## Uso básico

```vue
<script setup lang="ts">
import { KoreColorPicker } from '@kore-ui/vue';
import { ref } from 'vue';

const color = ref<string | null>(null);
</script>

<template>
    <KoreColorPicker v-model="color" name="color" label="Color" />
</template>
```

Al pulsar el campo se abre la paleta. Un color de la paleta se guarda tal como está escrito en ella, por ejemplo `#3b82f6`. Uno propio, como `#rrggbb` en minúsculas.

## Paleta en línea

Con `inline` la paleta queda siempre a la vista, sin campo ni desplegable. Si hay un color elegido, sale debajo un botón para quitarlo.

## Paleta personalizada

`colors` sustituye los 24 colores de fábrica y `columns` fija cuántas muestras hay por fila. Cada color es un texto hexadecimal o `{ value, label }`: con `label`, es lo que se lee en el campo y lo que oye un lector de pantalla.

```vue
<KoreColorPicker v-model="marca" inline :columns="3" :colors="[{ value: '#1a1a2e', label: 'Noche' }, '#e94560']" />
```

## Colores propios

Con `allow-custom`, activado de fábrica, el panel tiene un campo hexadecimal de 3 o 6 dígitos y el selector de color del sistema, que trae cuentagotas. `:allow-custom="false"` quita los dos.

## Estados

```vue
<KoreColorPicker label="Deshabilitado" disabled />
<KoreColorPicker label="Obligatorio" required />
<KoreColorPicker label="Con error" error="Selecciona un color" />
<KoreColorPicker label="Grande" size="lg" />
```

`size` cambia el campo y las muestras. Con `readonly` no se abre la paleta ni cambia el color, pero el valor se envía. En un formulario HTML viaja en un campo oculto con el `name`.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `string \| null` | — | El color en hexadecimal |
| `colors` | lista de `string` o `{ value, label }` | — | La paleta. Sin ella, 24 colores |
| `columns` | `number` | — | Muestras por fila. Sin ella, `form.colorPicker.columns` |
| `allowCustom` | `boolean` | — | Permite un color fuera de la paleta. Sin ella, `form.colorPicker.allowCustom` |
| `inline` | `boolean` | `false` | La paleta, siempre a la vista |
| `clearable` | `boolean` | `true` | Botón para quitar el color |
| `placeholder` | `string` | — | Texto sin color elegido. Sin ella, «Elegir color» |
| `label` | `string` | — | Etiqueta |
| `hint` | `string` | — | Ayuda bajo el campo. Con un error, se enseña el error |
| `name` | `string` | — | Nombre con el que se envía y clave con la que se busca su error |
| `id` | `string` | generado | El del control |
| `error` | `string \| string[]` | — | Mensaje de error. Manda sobre el de `provideKoreErrors()` |
| `showError` | `boolean` | `true` | `false` no enseña el error ni marca el campo |
| `size` | `sm \| md \| lg` | — | Tamaño. Sin ella, el de `form.size` |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | Se lee y se envía, pero no se cambia |
| `required` | `boolean` | `false` | Asterisco en la etiqueta y el formulario no se envía vacío |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Configuración

En `createKoreUi({ form: { colorPicker: { … } } })`.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `form.colorPicker.columns` | `number` | `8` | Valor de `columns` |
| `form.colorPicker.allowCustom` | `boolean` | `true` | Valor de `allowCustom` |

## Métodos

Con una `ref`: `focus()`, `open()` y `close()`.

## Teclado

La paleta es una sola parada del tabulador. Dentro se recorre con las flechas, `Inicio` y `Fin`. `Escape` cierra el panel.

## Accesibilidad

- Cada muestra es un botón cuyo nombre es su `label` o su valor hexadecimal, y la elegida lleva `aria-pressed="true"`.
- Los nombres salen de `messages.form.pick_color`, `messages.form.custom_color`, `messages.form.apply` y `messages.vue.full_palette`.
- Con `readonly` el campo lleva `aria-readonly="true"`.
