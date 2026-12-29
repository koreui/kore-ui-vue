# KoreCheckbox y KoreCheckboxGroup

`KoreCheckbox` es una casilla con etiqueta y descripción, para una opción que se marca o se desmarca. `KoreCheckboxGroup` junta varias y guarda en una lista las que estén marcadas.

## Uso básico

```vue
<script setup lang="ts">
import { KoreCheckbox } from '@kore-ui/vue';
import { ref } from 'vue';

const avisos = ref(false);
</script>

<template>
    <KoreCheckbox v-model="avisos" name="avisos" label="Avisos por correo" />
</template>
```

El `v-model` guarda `true` o `false`. Con `true-value` y `false-value` guarda otros valores, y con una lista en el `v-model` añade o quita su `value`:

```vue
<KoreCheckbox v-model="estado" label="Activo" true-value="activo" false-value="baja" />

<KoreCheckbox v-model="canales" value="correo" label="Correo" />
<KoreCheckbox v-model="canales" value="sms" label="SMS" />
```

Lo que no es una prop (`data-*`, `class`, `@focus`…) pasa al `<input type="checkbox">`.

## Con descripción

```vue
<KoreCheckbox label="Notificaciones por email" description="Recibe actualizaciones semanales sobre tu cuenta" />
```

`label` y `description` son también slots, para poner algo más que texto, como un enlace a las condiciones:

```vue
<KoreCheckbox v-model="acepta" name="condiciones" required>
    Acepto las <a href="/condiciones" class="underline">condiciones</a>
</KoreCheckbox>
```

## Estado indeterminado

Para una casilla «seleccionar todo» con solo algunos elementos marcados. Se ve, pero no cambia el valor, y al pulsar la casilla deja de estar indeterminada.

```vue
<KoreCheckbox
    :model-value="todos"
    :indeterminate="algunos && !todos"
    label="Seleccionar todo"
    @update:model-value="marcarTodos"
/>
```

## Posición de la etiqueta

`label-position="left"` la pone delante de la casilla.

## Estados

```vue
<KoreCheckbox label="Deshabilitado" disabled />
<KoreCheckbox label="Solo lectura" readonly :model-value="true" />
<KoreCheckbox label="Con error" error="Debes aceptar los términos" />
<KoreCheckbox label="Grande" size="lg" />
```

Con `required`, el navegador no deja enviar el formulario sin marcarla. El error llega por `error` o por [`provideKoreErrors()`](../getting-started.md#errores-de-validación), que lo busca por `name`.

En un formulario HTML se envía `1` si no hay `value` ni `true-value`, que es lo que acepta la regla `boolean` de Laravel. Sin marcar no se envía nada. El botón `type="reset"` devuelve el valor inicial.

## Grupo de casillas

El `v-model` es la lista de valores marcados. `options` admite los mismos formatos que [`KoreSelect`](select.md):

```vue
<script setup lang="ts">
import { KoreCheckboxGroup } from '@kore-ui/vue';
import { ref } from 'vue';

const canales = ref(['correo']);
</script>

<template>
    <KoreCheckboxGroup v-model="canales" name="canales" label="Canales" :options="{ correo: 'Correo', sms: 'SMS' }" />
</template>
```

- `variant="card"` pinta tarjetas que se pulsan enteras, e `inline` las pone en línea.
- `class` va al contenedor de las opciones: `class="sm:grid-cols-3"` las reparte en tres columnas.
- `select-all` añade una casilla para marcar o quitar todas, y `max` deshabilita las demás al llegar a ese número. Con `max`, «seleccionar todo» no aparece.
- En lugar de `options` se pueden escribir `<KoreCheckbox :value>` en el slot, que heredan nombre, tamaño y estado del grupo.
- El error de `canales` y el de `canales.1` salen en el grupo.

Con `<Form>` de Inertia y varias casillas sobre la misma lista, usa el grupo: al reiniciar, cada casilla suelta escribiría su propia versión de la lista.

## Props

### KoreCheckbox

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | cualquiera | — | `true` o `false`, lo que digan `trueValue` y `falseValue`, o una lista |
| `value` | cualquiera | — | Con una lista en el `v-model` o dentro de un grupo, el valor que añade o quita |
| `trueValue` | cualquiera | — | Lo que guarda marcada. Sin ella, `true` |
| `falseValue` | cualquiera | — | Lo que guarda sin marcar. Sin ella, `false` |
| `description` | `string` | — | Texto secundario bajo la etiqueta |
| `labelPosition` | `left \| right` | — | Lado de la etiqueta. Sin ella, `right` |
| `indeterminate` | `boolean` | `false` | Tercer estado. Solo se ve |
| `label` | `string` | — | Etiqueta |
| `name` | `string` | — | Nombre con el que se envía y clave con la que se busca su error |
| `id` | `string` | generado | El del control |
| `error` | `string \| string[]` | — | Mensaje de error. Manda sobre el de `provideKoreErrors()` |
| `showError` | `boolean` | `true` | `false` no enseña el error ni marca el campo |
| `size` | `sm \| md \| lg` | — | Tamaño. Sin ella, el de `form.size` |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | Se lee y se envía, pero no se cambia |
| `required` | `boolean` | `false` | Asterisco en la etiqueta y el formulario no se envía vacío |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

### KoreCheckboxGroup

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | lista | — | Los valores marcados |
| `options` | como en `KoreSelect` | — | Las opciones. Sin ellas, van en el slot |
| `optionValue` | `string` | — | Clave del valor en cada opción. Sin ella, `value` |
| `optionLabel` | `string` | — | Clave de la etiqueta. Sin ella, `label` |
| `optionDescription` | `string` | — | Clave de la descripción. Sin ella, `description` |
| `optionDisabled` | `string` | — | Clave que la deshabilita. Sin ella, `disabled` |
| `inline` | `boolean` | `false` | En línea en vez de en columna |
| `variant` | `plain \| card` | — | `card` pinta tarjetas. Sin ella, `plain` |
| `max` | `number` | — | Máximo de casillas marcadas |
| `selectAll` | `boolean` | `false` | Casilla para marcar o quitar todas |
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

## Slots

| Componente | Slot | Datos | Descripción |
|---|---|---|---|
| `KoreCheckbox` | `default` | — | La etiqueta |
| `KoreCheckbox` | `description` | — | El texto secundario |
| `KoreCheckboxGroup` | `default` | — | Las casillas escritas a mano |
| `KoreCheckboxGroup` | `option` | `option`, `label`, `checked` | La etiqueta de cada opción |
| `KoreCheckboxGroup` | `description` | `option`, `checked` | La descripción de cada opción |

## Métodos

Los dos tienen `focus()` por `ref`. `KoreCheckbox` expone además `input`, el elemento.

## Accesibilidad

- Es un `<input type="checkbox">` nativo, unido a su etiqueta con `for` e `id`.
- Con error lleva `aria-invalid="true"` y el mensaje se anuncia.
- La descripción, y el error o la ayuda, se unen con `aria-describedby`.
- El grupo es un `role="group"` que toma su nombre de la etiqueta.
- Con `readonly` lleva `aria-readonly="true"` y pulsarlo no lo cambia.
