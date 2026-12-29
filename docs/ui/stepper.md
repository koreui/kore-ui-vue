# KoreStepper

Indicador de pasos numerados que enseña el contenido del paso actual. Sirve en asistentes, formularios por etapas y procesos con un orden.

## Uso básico

```vue
<script setup lang="ts">
import { KoreStepper, KoreStepperItem } from '@kore-ui/vue';
import { ref } from 'vue';

const paso = ref('datos');
</script>

<template>
    <KoreStepper v-model="paso">
        <KoreStepperItem id="datos" label="Datos">Formulario de datos personales.</KoreStepperItem>
        <KoreStepperItem id="envio" label="Envío">Formulario de envío.</KoreStepperItem>
    </KoreStepper>
</template>
```

`v-model` es el `id` del paso actual. Sin él, se empieza por el primero. Al pulsar un círculo se pasa a ese paso. Cada `KoreStepperItem` tiene que ir directamente en el slot de `KoreStepper`.

## Variantes

`horizontal` (la de fábrica), `vertical`, con el texto a la derecha de cada círculo, y `compact`, que es la horizontal sin textos.

## Descripciones e iconos

`description` añade una línea bajo el título. `icon` sustituye el número del círculo mientras el paso está activo o pendiente.

## Estados

El paso elegido es el activo; lo que queda atrás está completado y lo de delante, pendiente. `status` lo cambia: `error` marca en rojo, `complete` da el paso por hecho aunque esté delante y `pending` lo deja pendiente aunque quede atrás. Un paso con `disabled` no se puede elegir.

## Navegación con botones

El slot `navigation` se pinta bajo el contenido y recibe con qué moverse:

```vue
<KoreStepper v-model="paso" linear>
    …
    <template #navigation="{ next, previous, isFirst, isLast, busy }">
        <KoreButton label="Atrás" :disabled="isFirst" @click="previous" />
        <KoreButton :label="isLast ? 'Terminar' : 'Siguiente'" :loading="busy" @click="isLast ? terminar() : next()" />
    </template>
</KoreStepper>
```

| Dato | Descripción |
|---|---|
| `next`, `previous`, `select(id)` | Cambian de paso. Prometen `true` si se ha cambiado |
| `isFirst`, `isLast` | Si no queda ningún paso disponible antes o después |
| `current`, `index`, `total` | El `id` actual, su posición desde cero y cuántos hay |
| `busy` | `beforeChange` está decidiendo |

Con `linear`, los círculos solo dejan volver atrás o avanzar al siguiente. «Siguiente» salta los pasos deshabilitados. Al pulsar `next` o `previous`, el foco pasa al contenido del paso nuevo, que queda a la vista desde el principio.

## Validar cada paso

`beforeChange` se llama antes de cambiar, y puede esperar al servidor. Si devuelve `false`, o falla, no se cambia:

```ts
import { type KoreStepChange } from '@kore-ui/vue';
import { visitAsync } from '@kore-ui/vue/inertia';

async function validar({ from, forward }: KoreStepChange) {
    if (!forward) return true;
    try {
        await visitAsync((opciones) => formulario.post(`/pedido/${from}`, { ...opciones, preserveState: true }));
    } catch {
        return false;
    }
}
```

```vue
<KoreStepper v-model="paso" :before-change="validar">…</KoreStepper>
```

`beforeChange` puede añadir o quitar pasos: `next` va al que quede detrás. Si mientras decide cambias tú el `v-model`, manda el tuyo.

## Silueta de carga

```vue
<KoreStepper :skeleton="4" />
```

Un número dice cuántos pasos dibuja; con `true` son tres.

## Contenido perezoso

Con `lazy`, el contenido de un paso se pinta al abrirlo por primera vez y se conserva; con `lazy="unmount"`, se desmonta al salir. Si al enviar un formulario falta un campo obligatorio de un paso cerrado, se abre y el campo recibe el foco; lo que no se ha pintado no se valida.

## Props

### KoreStepper

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `string \| number \| null` | — | El `id` del paso actual |
| `variant` | `horizontal \| vertical \| compact` | — | Sin ella, `ui.stepper.variant` (`horizontal`) |
| `linear` | `boolean` | — | No deja saltarse pasos. Sin ella, `ui.stepper.linear` (`false`) |
| `beforeChange` | `({ to, from, forward }) => unknown` | — | Decide si se cambia de paso |
| `skeleton` | `boolean \| number` | `false` | La silueta en lugar de los pasos |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

### KoreStepperItem

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `id` | `string \| number` | — | Identifica el paso. Ponlo siempre |
| `label` | `string` | — | Título. En `compact` no se ve, pero sigue siendo el nombre del círculo |
| `description` | `string` | — | Línea bajo el título |
| `icon` | `Component \| string` | — | Sustituye al número |
| `status` | `pending \| complete \| error` | — | Sin él, se deduce de la posición |
| `disabled` | `boolean` | `false` | No se puede elegir |
| `lazy` | `boolean \| 'unmount'` | `false` | Cuándo se pinta el contenido |

## Slots

| Slot | Descripción |
|---|---|
| `default` | En `KoreStepper`, los pasos; en `KoreStepperItem`, su contenido |
| `navigation` | De `KoreStepper`, bajo el contenido. Recibe los datos de [Navegación con botones](#navegación-con-botones) |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `update:modelValue` | `string \| number` | Se ha cambiado de paso |

## Métodos

Con una `ref` a `KoreStepper`:

| Método | Descripción |
|---|---|
| `next()` | Al siguiente paso disponible |
| `previous()` | Al anterior disponible |
| `select(id)` | A ese paso. Respeta `disabled` y `linear` |

## Configuración

```ts
createKoreUi({
    ui: { stepper: { variant: 'horizontal', linear: false } },
});
```

## Accesibilidad

- Los pasos forman una lista, así que un lector de pantalla anuncia cuántos hay.
- El actual lleva `aria-current="step"`.
- Cada círculo es un botón con el `label` del paso, o «Paso» y su número, seguido de «completado» o «con errores».
