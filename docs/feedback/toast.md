# Toast

## Preparación

```ts
createApp(App).use(createKoreUi()).mount('#app');
```

```vue
<!-- En el layout, UNA sola vez -->
<KoreToaster />
```

```ts
const toast = useToast(); // dentro de setup
toast.success('Guardado');
```

Fuera de un componente (eventos del router, cliente HTTP) usa la instancia: `const kore = createKoreUi(); kore.toast.error('Sin conexión')`. `useToast()` sin plugin, o fuera de `setup`, lanza un error. Con SSR, `createKoreUi()` se llama una vez por petición.

## Tipos

| Tipo | Icono (Lucide) | Color | Se cierra solo |
|------|------|-------|-------------|
| `default` | ninguno | `kore-fg` | `toast.timeout` (5 s) |
| `success` | `circle-check` | `kore-success` | `toast.timeout` (5 s) |
| `error` | `circle-x` | `kore-destructive` | No |
| `warning` | `triangle-alert` | `kore-warning` | 8 s |
| `info` | `info` | `kore-info` | `toast.timeout` (5 s) |
| `question` | `circle-question-mark` | `kore-primary` | No |
| `loading` | `loader-circle` (gira) | `kore-muted` | No |

## Métodos

| Método | Devuelve |
|---|---|
| `show(opciones \| título)` | `id` |
| `success/error/warning/info/question/loading(título, opciones?)` | `id` |
| `promise(promesa, { loading, success, error })` | la misma promesa |
| `undo(título, { onUndo, onCommit?, timeout?, … })` | `id` |
| `update(id, opciones)` | |
| `dismiss(id)` / `clear()` | |

## Opciones

| Opción | Tipo | Notas |
|---|---|---|
| `title` | `string` | |
| `description` | `string` | Cuerpo del toast |
| `type` | ver tabla | |
| `icon` | componente o nombre registrado | Sustituye al del tipo |
| `timeout` | segundos | `0` lo deja fijo |
| `position` | `top-left`, `top-center`, `top-right`, `bottom-left`, `bottom-center`, `bottom-right` | |
| `dismissible` | `boolean` | Botón de cerrar y deslizar |
| `action` / `actions` | `{ label, onClick }` | Ejecuta y cierra; admite promesas |
| `key` | `string` | Sustituye al que tenga la misma clave |
| `component` / `props` | componente y sus props | Contenido propio |
| `confirm` | `{ label, onClick }` | Botón principal |
| `cancel` | `{ label, onClick? }` | |
| `onClose` | `(motivo) => void` | Al cerrarse (no con `clear()` ni `sole`). Motivos: `timeout`, `button`, `swipe`, `action` y `api` |
| `group` | `boolean` | `false`: nunca se agrupa |
| `sole` | `boolean` | Quita los demás |
| `expanded` | `boolean` | `false`: nace plegado |

```ts
toast.success('Registro borrado', { timeout: 8, action: { label: 'Deshacer', onClick: restaurar } });

toast.question('¿Descartar los cambios?', {
    confirm: { label: 'Sí, descartar', onClick: descartar },
    cancel: { label: 'No' },
});
```

## Cargando y resultado

```ts
const id = toast.loading('Importando…');
toast.update(id, { type: 'success', title: 'Importado', description: '40 filas' });

await toast.promise(importar(), {
    loading: 'Importando…',
    success: (filas) => `${filas} filas importadas`,
    error: (e) => ({ title: 'No se pudo importar', description: (e as Error).message }),
});
```

Cada mensaje es un título o un objeto de opciones. Al cambiar de tipo, `timeout` y `dismissible` vuelven a los de fábrica de ese tipo salvo que los indiques.

## Agrupado, apilado y plegado

Los toasts idénticos (tipo, título, descripción y posición) se funden en uno con contador y reinician su tiempo. No se agrupan los que llevan acciones, `confirm` u `onClose`, ni los `loading`.

Cada posición tiene su pila. Se ven como mucho `maxVisible`; el resto espera sin gastar tiempo, y el botón «N más» los muestra todos (con desplazamiento si no caben) hasta que vuelvan a caber.

Los toasts con contenido nacen desplegados. Con `expanded: false` se despliegan al pasar el ratón o recibir el foco (`expandDelay`) y se pliegan al salir (`collapseDelay`).

## Tiempo y deslizar

El tiempo se para con el ratón encima, con el foco dentro y con la pestaña oculta, y continúa con lo que quedaba. Deslizar hacia el borde más cercano (izquierda en las posiciones centradas) cierra el toast, salvo con `dismissible: false`, con `confirm`, con `swipeToDismiss: false` o con movimiento reducido.

## Configuración

```ts
createKoreUi({
    toast: {
        position: 'top-right',
        timeout: 5,
        dismissible: true,
        maxVisible: 5,
        expandDelay: 150,
        collapseDelay: 300,
        swipeToDismiss: true,
        hotkey: 'F8',
    },
});
```

## Accesibilidad

- Una región `role="region"` («Notificaciones») teleportada a `body`, con dos regiones vivas presentes antes del primer toast: `role="status"` (`polite`) y `role="alert"` (`assertive`, solo errores). Los toasts visibles no son regiones vivas, para no anunciarlos dos veces.
- El botón de cerrar tiene nombre («Cerrar notificación»).
- Ningún toast mueve el foco al salir. Si se cierra con el foco dentro, vuelve a donde estaba.
- F8 (`hotkey`) lleva el foco a los toasts, también con un modal abierto, y lo devuelve al pulsarla otra vez. `false` la quita.
- Van en `z-index: 60`, sobre los modales, y marcados con `data-kore-layer`.

## Novedades frente a kore-ui

### Pila plegada

```vue
<KoreToaster stacked />
```

De fábrica apagada. El más nuevo queda delante y los anteriores asoman detrás, escalados. La pila se despliega al pasar el ratón, con el foco dentro o al tocarla (`expandDelay`), y se pliega al salir o tocar fuera (`collapseDelay`). Desplegada, el tiempo de todos se para. En pila, los que no caben son los más antiguos. Sin movimiento no hay animación.

### Deshacer

```ts
ocultar(registro);
toast.undo('Registro borrado', {
    onUndo: () => mostrar(registro),
    onCommit: () => router.delete(`/registros/${registro.id}`),
    timeout: 8,
});
```

`onCommit` se ejecuta una sola vez cuando el toast se va sin deshacer: caduca, se cierra, `clear()`, `sole` o lo sustituye otro con su `key`. Después de pulsar «Deshacer» no se ejecuta nunca, tampoco si `onUndo` falla. El tiempo solo corre con un `<KoreToaster>` montado, y lo pendiente se pierde si se recarga o cierra la página.

> Para borrados importantes, borra ya en el servidor y que `onUndo` restaure. Así, cerrar la pestaña no deja el registro sin borrar.

### Acciones asíncronas

Si `onClick` (de `action`, `confirm` o `cancel`) devuelve una promesa, el botón muestra la carga, los botones del toast no admiten más clics y el tiempo se para. Al cumplirse, el toast se cierra. Si falla (o lanza de forma síncrona) sigue abierto y sin caducar, muestra «No se pudo completar la acción», deja reintentar y el error va a `console.error`.

### Clave

```ts
toast.loading('Subiendo…', { key: 'subida' });
toast.success('Subido', { key: 'subida' });
```

El segundo sustituye todo el contenido del primero, reinicia su tiempo y se vuelve a anunciar. Para cambiar solo algunos campos usa `update(id, …)`.

### Contenido propio

```ts
toast.show({ title: 'Archivo subido', component: ArchivoSubido, props: { nombre }, timeout: 0 });
```

El componente ocupa el lugar del icono, el título y la descripción; el botón de cerrar, las acciones y la barra siguen. `title` es obligatorio porque es lo que anuncia el lector de pantalla. El componente puede emitir `dismiss`. No se agrupa. Las props no se vuelven reactivas en profundidad.

Para cambiar todos los toasts, slots:

```vue
<KoreToaster>
    <template #toast="{ toast, dismiss }">
        <MiToast :toast="toast" @cerrar="dismiss" />
    </template>
</KoreToaster>

<KoreToaster>
    <template #icon="{ toast }"><Avatar :tipo="toast.type" /></template>
</KoreToaster>
```

`#toast` sustituye el interior de la tarjeta, botón de cerrar incluido (se conservan la barra, el tiempo y el deslizar); no afecta a los que traen `component`. Dentro de contenido propio, marca con `data-no-swipe` lo que no deba arrastrar el toast.

### Promesas y tiempo

- `promise()` y el tipo `default`.
- El tiempo se para también con el foco dentro y con la pestaña oculta, y no se reinicia si el `<KoreToaster>` se vuelve a montar (un layout no persistente).

## Diferencias con el original

- Las acciones son funciones, no nombres de método Livewire. `hooks.close` es `onClose`.
- El tiempo lo lleva un temporizador y no la animación de la barra: con movimiento reducido el toast ya no se cierra al instante.
- `dismissible: false` con `timeout` sí caduca (en el original se quedaba fijo).
- No hay `spacing` ni `z_index`: la separación es de 12 px, y los toasts salen siempre por encima de los modales.
- El título ocupa hasta dos líneas en lugar de una.
- Se desliza agarrando cualquier punto que no sea un control.
- El agrupado tiene en cuenta la posición.
- `success`, `info` y `default` usan `toast.timeout`.
- Los anuncios salen de regiones vivas aparte.
- El cuerpo se pliega con una transición de `grid-template-rows` en lugar de `x-collapse`.
