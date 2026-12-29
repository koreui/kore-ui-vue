# KoreToggle

Interruptor para activar o desactivar un ajuste, con etiqueta, descripción y textos dentro de la pista. Puede esperar a que el servidor confirme antes de cambiar.

## Uso básico

```vue
<script setup lang="ts">
import { KoreToggle } from '@kore-ui/vue';
import { ref } from 'vue';

const avisos = ref(false);
</script>

<template>
    <KoreToggle v-model="avisos" name="avisos" label="Avisos" description="Un resumen semanal" />
</template>
```

## Textos e iconos

`onLabel` y `offLabel` escriben un texto corto dentro de la pista; caben mejor en `lg`. `onIcon` y `offIcon` ponen un icono en el botón.

```vue
<KoreToggle v-model="mantenimiento" label="Mantenimiento" size="lg" on-label="ON" off-label="OFF" />
<KoreToggle v-model="oscuro" label="Modo oscuro" :on-icon="Moon" :off-icon="Sun" />
```

## Posición de la etiqueta

```vue
<KoreToggle v-model="activo" label="Activo" label-position="left" />
```

## Otros valores

De fábrica el `v-model` es `true` o `false`. `trueValue` y `falseValue` lo cambian:

```vue
<KoreToggle v-model="estado" label="Publicado" true-value="publicado" false-value="borrador" />
```

## Guardar al momento

`beforeChange` se llama antes de cambiar. Mientras dura, el interruptor enseña un giro y conserva el foco; si devuelve `false` o falla, se queda como estaba, y el fallo llega en `changeError`.

```vue
<KoreToggle
    v-model="activo"
    label="Publicado"
    :before-change="(valor) => visitAsync((callbacks) => router.patch(`/articulos/${id}`, { activo: valor }, { async: true, preserveScroll: true, ...callbacks }))"
    @change-error="toast.error('No se pudo guardar')"
/>
```

`async` evita que otra visita la corte a mitad: el servidor podría haberlo guardado y el interruptor no enterarse.

## Estados

```vue
<KoreToggle v-model="activo" label="Activo" disabled />
<KoreToggle v-model="activo" label="Activo" readonly />
<KoreToggle v-model="activo" label="Activo" loading />
<KoreToggle v-model="activo" label="Activo" error="Debes activar esta opción." />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `boolean`, o el de `trueValue` | — | El estado |
| `label` | `string` | — | Etiqueta |
| `description` | `string` | — | Texto secundario bajo la etiqueta |
| `labelPosition` | `left \| right` | `right` | Lado de la etiqueta |
| `onLabel` | `string` | — | Texto en la pista, encendido |
| `offLabel` | `string` | — | Texto en la pista, apagado |
| `onIcon` | `Component \| string` | — | Icono del botón, encendido |
| `offIcon` | `Component \| string` | — | Icono del botón, apagado |
| `trueValue` | cualquiera | `true` | Lo que guarda encendido |
| `falseValue` | cualquiera | `false` | Lo que guarda apagado |
| `loading` | `boolean` | `false` | Giro en el botón; no admite clics |
| `beforeChange` | `(valor) => unknown` | — | Se espera antes de cambiar |
| `name` | `string` | — | Nombre con el que se envía y clave del error |
| `id` | `string` | generado | El del `<input>` |
| `error` | `string \| string[]` | — | Mensaje de error. Manda sobre el de `provideKoreErrors()` |
| `showError` | `boolean` | `true` | `false` no enseña el error ni marca el campo |
| `size` | `sm \| md \| lg` | `md` | Tamaño |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | Se envía, pero no se cambia |
| `required` | `boolean` | `false` | El navegador exige que esté encendido |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

Cualquier otro atributo va al `<input>`.

## Slots

| Slot | Descripción |
|---|---|
| `default` | La etiqueta, si lleva algo más que texto |
| `description` | La descripción |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `changeError` | `(error)` | `beforeChange` ha fallado. Si nadie lo escucha, el error sale en la consola |

## Métodos

Con una `ref` al componente:

| Método | Descripción |
|---|---|
| `focus()` | Enfoca el interruptor |
| `input` | El elemento `<input>` |

## Teclado

`Tab` llega al interruptor y `Espacio` lo cambia.

## Accesibilidad

- Es una casilla nativa con `role="switch"`. Necesita `label` o `aria-label`.
- Los textos de la pista son decorativos: no entran en su nombre.
- La descripción y el error se unen con `aria-describedby`. Pulsar la descripción también lo cambia, menos en sus enlaces.
