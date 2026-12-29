# KoreRadioGroup y KoreRadio

Botones de opción para elegir una sola entre pocas. `KoreRadioGroup` les pone etiqueta, ayuda y error, y puede crear las opciones a partir de una lista. Si las opciones son muchas, usa [KoreSelect](select.md).

## Uso básico

```vue
<script setup lang="ts">
import { KoreRadio, KoreRadioGroup } from '@kore-ui/vue';
import { ref } from 'vue';

const vista = ref('lista');
</script>

<template>
    <KoreRadioGroup v-model="vista" name="vista" label="Vista">
        <KoreRadio value="lista" label="Lista" />
        <KoreRadio value="rejilla" label="Rejilla" />
    </KoreRadioGroup>
</template>
```

El `v-model` va en el grupo. Un `KoreRadio` suelto lleva el suyo: los que comparten variable forman una elección.

```vue
<KoreRadio v-model="plan" name="plan" value="basico" label="Básico" />
<KoreRadio v-model="plan" name="plan" value="pro" label="Pro" />
```

## Opciones desde una lista

`options` admite los mismos formatos que [KoreSelect](select.md#formato-de-las-opciones). El tipo del `v-model` sale de las opciones y el valor conserva el suyo: un `2` no vuelve como `"2"`.

```vue
<KoreRadioGroup
    v-model="form.plan"
    name="plan"
    label="Elige tu plan"
    :options="[
        { value: 'gratis', label: 'Gratis', description: '0 € al mes' },
        { value: 'pro', label: 'Pro', description: '29 € al mes' },
    ]"
/>
```

## En línea y tarjetas

`inline` coloca las opciones en horizontal. `variant="card"` convierte cada una en una tarjeta que se pulsa entera. La `class` del grupo va al contenedor de las opciones.

```vue
<KoreRadioGroup v-model="vista" label="Vista" :options="['Lista', 'Rejilla']" inline />
<KoreRadioGroup v-model="plan" label="Plan" :options="planes" variant="card" class="sm:grid-cols-2" />
```

## Estados

```vue
<KoreRadioGroup v-model="plan" label="Plan" :options="planes" required />
<KoreRadioGroup v-model="plan" label="Plan" :options="planes" error="Elige un plan." />
<KoreRadio value="anual" label="Anual" disabled />
```

Sin `name`, el grupo genera uno: sin un nombre común las flechas no pasan de una opción a otra. En un formulario HTML ese nombre también se envía, así que pon el tuyo. Si quien recibe el `v-model` no acepta el cambio, vuelve a marcarse la opción anterior.

## Props

### KoreRadioGroup

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | el de las opciones | — | El valor elegido |
| `options` | lista u objeto | — | Las opciones. Sin ellas se escriben en el slot |
| `optionLabel` | `string` | `label` | Clave del texto |
| `optionValue` | `string` | `value` | Clave del valor |
| `optionDescription` | `string` | `description` | Clave del texto secundario |
| `optionDisabled` | `string` | `disabled` | Clave que marca una opción como no elegible |
| `inline` | `boolean` | `false` | Opciones en horizontal; saltan de línea si no caben |
| `variant` | `plain \| card` | `plain` | `card`: tarjetas que se pulsan enteras |
| `label` | `string` | — | Etiqueta del grupo |
| `hint` | `string` | — | Ayuda bajo el grupo. Con un error, se enseña el error |
| `name` | `string` | generado | `name` común de las opciones y clave del error |
| `id` | `string` | generado | El del contenedor |
| `error` | `string \| string[]` | — | Mensaje de error. Manda sobre el de `provideKoreErrors()` |
| `showError` | `boolean` | `true` | `false` no enseña el error ni marca el campo |
| `size` | `sm \| md \| lg` | `md` | Tamaño de las opciones |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | Se envía, pero no se cambia |
| `required` | `boolean` | `false` | El navegador no deja enviarlo sin elegir |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

### KoreRadio

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | como `value` | — | Solo suelto: dentro de un grupo manda el del grupo |
| `value` | cualquiera | obligatoria | El valor que representa |
| `label` | `string` | — | Etiqueta |
| `description` | `string` | — | Texto secundario bajo la etiqueta |
| `labelPosition` | `left \| right` | `right` | Lado de la etiqueta |
| `name` | `string` | el del grupo | `name` del `<input>` y clave del error |
| `id` | `string` | generado | El del `<input>` |
| `error` | `string \| string[]` | — | Mensaje de error bajo esta opción |
| `showError` | `boolean` | `true` | `false` no enseña el error |
| `size` | `sm \| md \| lg` | el del grupo, o `md` | Tamaño |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | Se envía, pero no se cambia |
| `required` | `boolean` | `false` | El navegador exige elegir una del mismo `name` |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Componente | Slot | Recibe | Descripción |
|---|---|---|---|
| `KoreRadioGroup` | `default` | — | Las opciones escritas con `KoreRadio` |
| `KoreRadioGroup` | `option` | `{ option, label, checked }` | La etiqueta de cada opción de `options` |
| `KoreRadioGroup` | `description` | `{ option, checked }` | La descripción de cada opción de `options` |
| `KoreRadio` | `default` | — | La etiqueta, si lleva algo más que texto |
| `KoreRadio` | `description` | — | La descripción |

## Métodos

Con una `ref` al componente:

| Método | Descripción |
|---|---|
| `focus()` | Enfoca la opción marcada o, sin ninguna, la primera que se pueda usar |
| `input` | El elemento `<input>`, solo en `KoreRadio` |

## Teclado

Son radios del navegador: `Tab` entra en el grupo, las flechas cambian de opción y la marcan, y `Espacio` marca la enfocada.

## Accesibilidad

- El grupo tiene `role="radiogroup"` y toma su nombre de `label`. Sin ella, pon un `aria-label`.
- Cada opción es un `<input type="radio">` con su `<label for>`. Pulsar la descripción también la elige, menos en sus enlaces.
- La ayuda, la descripción y el error se unen al control con `aria-describedby`. Con error, el control lleva `aria-invalid` y el mensaje se anuncia.
