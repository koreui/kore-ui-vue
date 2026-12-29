# KoreConfirm

Diálogo que pregunta antes de hacer algo y espera la respuesta. Se abre con `useConfirm()`, que devuelve una promesa con `true` o `false`.

## Uso básico

`<KoreConfirm />` va una sola vez, en el layout:

```vue
<template>
    <slot />
    <KoreConfirm />
</template>
```

Desde cualquier componente:

```vue
<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { KoreButton, useConfirm } from '@kore-ui/vue';

const props = defineProps<{ id: number }>();
const confirmar = useConfirm();

async function borrar() {
    if (await confirmar({ title: '¿Borrar el cliente?', type: 'destructive' })) {
        router.delete(`/clientes/${props.id}`);
    }
}
</script>

<template>
    <KoreButton label="Borrar" color="destructive" @click="borrar" />
</template>
```

Con solo el título basta un texto: `await confirmar('¿Seguir?')`. Fuera de un componente se usa la instancia: `const kore = createKoreUi()` y `kore.confirm.ask(…)`.

La promesa se resuelve siempre: `true` al confirmar, y `false` al cancelar, con Escape, al cambiar de página o si se desmonta `<KoreConfirm />`. Si no hay ninguno montado también responde `false`, con un error en la consola.

Dos preguntas seguidas salen una después de otra.

## Tipos

| Tipo | Icono | Botón de confirmar | Foco inicial |
|---|---|---|---|
| `question` | `circle-question-mark` | Color primario | Confirmar |
| `info` | `info` | Color primario | Confirmar |
| `success` | `circle-check` | Color primario | Confirmar |
| `warning` | `triangle-alert` | Rojo | Cancelar |
| `destructive` | `circle-x` | Rojo | Cancelar |

## Opciones

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `title` | `string` | obligatoria | La pregunta |
| `description` | `string` | — | Texto bajo el título |
| `type` | `string` | `question` | Uno de los cinco tipos: icono, color y foco inicial |
| `icon` | `Component \| string` | el del tipo | Otro icono |
| `confirmText` | `string` | «Confirmar» | Texto del botón de confirmar |
| `cancelText` | `string` | «Cancelar» | Texto del botón de cancelar |
| `size` | `sm \| md \| lg` | `md` | Ancho del diálogo |
| `persistent` | `boolean` | `false` | Solo se cierra con los botones |
| `onConfirm` | `() => unknown` | — | [Lo que se hace al confirmar](#esperar-a-la-acción), con el diálogo abierto |
| `requireText` | `string` | — | [Texto que hay que escribir](#acciones-graves) para poder confirmar |
| `data` | `unknown` | — | Datos para el [contenido propio](#contenido-propio) |

## Esperar a la acción

Con `onConfirm`, el diálogo sigue abierto hasta que termina la acción:

```ts
await confirmar({
    title: '¿Borrar el cliente?',
    type: 'destructive',
    onConfirm: () => api.delete(`/clientes/${id}`),
});
```

El botón muestra la carga y el diálogo no se puede cerrar. Si la promesa falla, enseña el mensaje del error y se puede reintentar. El mensaje se ve tal cual, así que tiene que entenderlo el usuario; si el error no trae ninguno, dice «No se pudo completar la acción».

`onConfirm` debe devolver una promesa. Con Inertia, [`visitAsync()`](../getting-started.md#esperar-a-una-visita-de-inertia) convierte la visita en una:

```ts
await confirmar({
    title: '¿Borrar el cliente?',
    type: 'destructive',
    onConfirm: () => visitAsync((callbacks) => router.delete(`/clientes/${id}`, callbacks)),
});
```

Si se cambia de página a medias, la respuesta espera a que `onConfirm` termine: `true` si acaba bien y `false` si falla.

## Acciones graves

Con `requireText` hay que escribir el texto exacto para poder confirmar:

```ts
await confirmar({
    title: 'Borrar el proyecto',
    type: 'destructive',
    requireText: proyecto.nombre,
});
```

## Contenido propio

El slot sustituye a la descripción en todas las preguntas. `data` lleva lo que necesite:

```vue
<KoreConfirm v-slot="{ options }">
    {{ options.description }}
    <ListaDeFacturas v-if="options.data" :facturas="options.data" />
</KoreConfirm>
```

## Slots

| Slot | Datos | Descripción |
|---|---|---|
| `default` | `{ options, loading, error, confirm, cancel }` | En el lugar de la descripción |

`KoreConfirm` no tiene props ni eventos.

## Configuración

Los valores de toda la aplicación van en `createKoreUi({ confirm: { … } })`:

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `size` | `sm \| md \| lg` | `md` | Ancho del diálogo |
| `closeOnEscape` | `boolean` | `true` | Escape cancela |
| `closeOnClickAway` | `boolean` | `false` | Pulsar fuera cancela |

Los textos de los botones se cambian en `messages.confirm`.

## Accesibilidad

El diálogo lleva `role="alertdialog"`, con el título como nombre y la descripción unida con `aria-describedby`. El error de `onConfirm` se anuncia con `role="alert"`.
