# KoreToaster

Avisos breves en una esquina de la pantalla, para decir cómo ha ido una acción. Se mandan desde el código con `useToast()`, y `KoreToaster` los pinta.

## Uso básico

`<KoreToaster />` va una sola vez, en el layout:

```vue
<template>
    <slot />
    <KoreToaster />
</template>
```

Desde cualquier componente:

```vue
<script setup lang="ts">
import { KoreButton, useToast } from '@kore-ui/vue';

const toast = useToast();
</script>

<template>
    <KoreButton label="Guardar" @click="toast.success('Cambios guardados')" />
</template>
```

Fuera de un componente (el router, un cliente HTTP) se usa la instancia: `const kore = createKoreUi()` y `kore.toast.error('Sin conexión')`. Con SSR, `createKoreUi()` se llama una vez por petición.

Para los avisos que manda el servidor al redirigir, ver [Avisos desde el servidor](inertia-flash.md).

## Tipos

| Tipo | Icono | Se cierra solo |
|---|---|---|
| `success` | `circle-check` | A los 5 s |
| `error` | `circle-x` | No |
| `warning` | `triangle-alert` | A los 8 s |
| `info` | `info` | A los 5 s |
| `question` | `circle-question-mark` | No |
| `loading` | `loader-circle`, girando | No |
| `default` | Ninguno | A los 5 s |

Los 5 segundos salen de `toast.timeout`. El tipo `default` es el de `toast.show('Guardado')`.

```ts
toast.success('Guardado', { description: 'Ya se ve en tu perfil.' });
toast.error('No se pudo enviar');
```

## Opciones

Van en el segundo argumento, o en el único de `show()` junto con el título:

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `title` | `string` | obligatoria | El título. Solo en `show()` y `update()` |
| `type` | ver [Tipos](#tipos) | `default` | Solo en `show()` y `update()` |
| `description` | `string` | — | Texto bajo el título |
| `icon` | `Component \| string` | el del tipo | Otro icono |
| `timeout` | `number` | el del tipo | Segundos hasta que se cierra. `0` lo deja fijo |
| `position` | `string` | `toast.position` | `top-left`, `top-center`, `top-right`, `bottom-left`, `bottom-center` o `bottom-right` |
| `dismissible` | `boolean` | `toast.dismissible` | Botón de cerrar, y cerrarlo al deslizar. Con `false` sigue caducando |
| `action` | `{ label, onClick }` | — | Un botón. Ejecuta la función y cierra el aviso |
| `actions` | `{ label, onClick }[]` | — | Varios botones |
| `confirm` | `{ label, onClick }` | — | Botón principal de una pregunta |
| `cancel` | `{ label, onClick? }` | — | Botón secundario de una pregunta |
| `onClose` | `(motivo) => void` | — | Al cerrarse. Ver [Saber cuándo se cierra](#saber-cuándo-se-cierra) |
| `key` | `string` | — | Sustituye al aviso que ya tenga esa clave |
| `sole` | `boolean` | `false` | Quita los demás antes de salir |
| `group` | `boolean` | `true` | `false`: no se agrupa con otro igual |
| `expanded` | `boolean` | `true` | `false`: empieza plegado, con solo el título |
| `component` | `Component` | — | [Contenido propio](#contenido-propio) |
| `props` | `object` | — | Las props de `component` |

## Acciones

```ts
toast.success('Registro borrado', {
    timeout: 8,
    action: { label: 'Deshacer', onClick: restaurar },
});
```

Si `onClick` devuelve una promesa, el botón muestra la carga y el tiempo se para. Al cumplirse, el aviso se cierra. Si falla, sigue abierto con el texto «No se pudo completar la acción» y se puede reintentar. El error va a `console.error`.

## Confirmar y cancelar

```ts
toast.question('¿Descartar los cambios?', {
    confirm: { label: 'Sí, descartar', onClick: descartar },
    cancel: { label: 'No' },
});
```

No obliga a responder. Para una pregunta que sí lo haga, usa [KoreConfirm](confirm.md).

## Deshacer

`undo()` enseña un botón «Deshacer» y ejecuta `onCommit` cuando el aviso se va sin pulsarlo:

```ts
ocultar(registro);

toast.undo('Registro borrado', {
    timeout: 8,
    onUndo: () => mostrar(registro),
    onCommit: () => router.delete(`/registros/${registro.id}`),
});
```

`onCommit` se ejecuta una sola vez, sea cual sea la forma en que se cierre. Tras pulsar «Deshacer» no se ejecuta, tampoco si `onUndo` falla. Lo pendiente se pierde si se recarga o se cierra la página: para borrados importantes, borra ya en el servidor y que `onUndo` restaure.

## Cargando y resultado

`promise()` enseña un aviso de carga y lo convierte en el resultado. Devuelve la misma promesa:

```ts
await toast.promise(importar(), {
    loading: 'Importando…',
    success: (filas) => `${filas} filas importadas`,
    error: (e) => ({ title: 'No se pudo importar', description: (e as Error).message }),
});
```

Cada mensaje es un título o un objeto con las opciones. Para llevarlo a mano, `update()`:

```ts
const id = toast.loading('Importando…');
toast.update(id, { type: 'success', title: 'Importado', description: '40 filas' });
```

Al cambiar de tipo, `timeout` y `dismissible` vuelven a los de ese tipo, salvo que los indiques.

## Sustituir uno que ya está

Con la misma `key`, el segundo ocupa el lugar del primero, reinicia el tiempo y se vuelve a anunciar:

```ts
toast.loading('Subiendo…', { key: 'subida' });
toast.success('Subido', { key: 'subida' });
```

## Varios a la vez

- **Iguales.** Los que coinciden en tipo, título, descripción y posición se juntan en uno con un contador, y el tiempo vuelve a empezar. No se juntan los que llevan acciones, `confirm`, `onClose`, `key` o contenido propio, ni los de tipo `loading`.
- **Muchos.** Cada posición enseña como mucho `maxVisible`. Los demás esperan sin gastar tiempo, y el botón «N más» los muestra todos.
- **Apilados.** Con `<KoreToaster stacked />` el más nuevo queda delante y los anteriores asoman detrás. La pila se abre al pasar el ratón, con el foco dentro o al tocarla.

## Saber cuándo se cierra

`onClose` recibe el motivo: `timeout`, `button` (el de cerrar), `swipe`, `action` (uno de sus botones) o `api` (`dismiss()`). No se llama con `clear()` ni cuando otro lo quita con `sole`.

```ts
toast.info('Hay una versión nueva', {
    onClose: (motivo) => motivo === 'timeout' && recordarLuego(),
});
```

## Plegar y desplegar

Los avisos con descripción o botones salen desplegados. Con `expanded: false` empiezan con solo el título, se despliegan al pasar el ratón o recibir el foco, y se pliegan al salir.

## Tiempo y deslizar

El tiempo se para con el ratón encima, con el foco dentro y con la pestaña del navegador oculta. Después sigue con lo que quedaba.

Se cierran deslizando hacia la derecha en las posiciones de la derecha y hacia la izquierda en las demás. No se deslizan los que llevan `confirm` o `dismissible: false`, ni ninguno con `swipeToDismiss: false` o con movimiento reducido en el sistema.

## Contenido propio

`component` ocupa el lugar del icono, el título y la descripción. Se conservan el botón de cerrar, las acciones y la barra de tiempo:

```ts
toast.show({ title: 'Archivo subido', component: ArchivoSubido, props: { nombre }, timeout: 0 });
```

`title` sigue siendo obligatorio porque es lo que anuncia el lector de pantalla. El componente puede emitir `dismiss` para cerrarlo.

Para cambiar todos, los slots de `KoreToaster`:

```vue
<KoreToaster>
    <template #icon="{ toast }">
        <Avatar :tipo="toast.type" />
    </template>
</KoreToaster>
```

Marca con `data-no-swipe` lo que no deba arrastrar el aviso, como un control deslizante.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `stacked` | `boolean` | `false` | Los apila uno detrás de otro, en lugar de en columna |

## Slots

| Slot | Datos | Descripción |
|---|---|---|
| `toast` | `{ toast, dismiss }` | El interior de cada aviso, con el botón de cerrar incluido. No afecta a los que llevan `component` |
| `icon` | `{ toast }` | Solo el icono |

## Métodos

Los de `useToast()`:

| Método | Devuelve | Descripción |
|---|---|---|
| `show(título \| opciones)` | `number` | Un aviso con todas sus opciones |
| `success(título, opciones?)` | `number` | También `error`, `warning`, `info`, `question` y `loading` |
| `promise(promesa, { loading, success, error })` | la misma promesa | Carga y resultado |
| `undo(título, { onUndo, onCommit?, … })` | `number` | Con botón «Deshacer» |
| `update(id, opciones)` | — | Cambia uno que está en pantalla |
| `dismiss(id)` | — | Cierra uno |
| `clear()` | — | Los quita todos |

El número es el `id` para `update()` y `dismiss()`.

## Configuración

Los valores de toda la aplicación van en `createKoreUi({ toast: { … } })`:

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `position` | `string` | `top-right` | Dónde salen |
| `timeout` | `number` | `5` | Segundos de `success`, `info` y `default` |
| `dismissible` | `boolean` | `true` | Si se pueden cerrar |
| `maxVisible` | `number` | `5` | Cuántos se ven a la vez en cada posición |
| `expandDelay` | `number` | `150` | Milisegundos hasta desplegarse |
| `collapseDelay` | `number` | `300` | Milisegundos hasta plegarse |
| `swipeToDismiss` | `boolean` | `true` | Cerrar al deslizar |
| `hotkey` | `string \| false` | `F8` | La tecla que lleva el foco a los avisos |

## Teclado

F8 lleva el foco a los avisos, también con un modal abierto, y lo devuelve al pulsarla otra vez. Se cambia o se quita con `hotkey`.

## Accesibilidad

- Los avisos se anuncian desde dos regiones que ya están en la página: una con `role="status"` y otra con `role="alert"`, que solo usan los errores.
- Ninguno mueve el foco al salir. Si se cierra con el foco dentro, vuelve a donde estaba.
- Salen por encima de los modales y se pueden usar con uno abierto.
