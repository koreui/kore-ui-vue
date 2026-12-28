# Confirm

## Preparación

Una vez, en el layout:

```vue
<KoreConfirm />
```

## Uso básico

```ts
const confirmar = useConfirm(); // dentro de setup

if (await confirmar({ title: '¿Borrar el cliente?', type: 'destructive' })) {
    router.delete(`/clientes/${id}`);
}
```

También admite solo el título: `await confirmar('¿Seguir?')`. Fuera de un componente: `kore.confirm.ask(…)`.

La promesa se resuelve siempre: `true` al confirmar y `false` al cancelar, con Escape, con el clic fuera, si se cambia de página o si se desmonta el anfitrión. Sin `<KoreConfirm />` montado responde `false` y deja un error en consola. `useConfirm()` sin plugin lanza un error.

Dos preguntas seguidas se encolan. La que se hace desde `onConfirm` sale encima y se responde primero.

## Opciones

| Opción | Tipo | Default |
|---|---|---|
| `title` | `string` | |
| `description` | `string` | |
| `type` | ver tabla | `question` |
| `icon` | componente o nombre registrado | el del tipo |
| `confirmText` / `cancelText` | `string` | «Confirmar» / «Cancelar» |
| `size` | `sm`, `md`, `lg` | `confirm.size` |
| `persistent` | `boolean` | `false`. Solo se cierra con los botones |
| `onConfirm` | `() => Promise` | |
| `requireText` | `string` | |
| `data` | cualquiera | Para el slot |

| Tipo | Icono (Lucide) | Botón | Foco inicial |
|---|---|---|---|
| `question` | `circle-question-mark` | Primario | Confirmar |
| `info` | `info` | Primario | Confirmar |
| `success` | `circle-check` | Primario | Confirmar |
| `warning` | `triangle-alert` | Destructivo | Cancelar |
| `destructive` | `circle-x` | Destructivo | Cancelar |

## Esperar a la acción

```ts
await confirmar({
    title: '¿Borrar el cliente?',
    type: 'destructive',
    onConfirm: () => api.delete(`/clientes/${id}`),
});
```

El botón carga y el diálogo no se puede cerrar hasta que termina. Si falla, sigue abierto con el mensaje del error (o «No se pudo completar la acción» si no trae) y se puede reintentar. El mensaje se enseña tal cual: lanza uno que entienda el usuario.

`onConfirm` debe devolver una promesa. Con Inertia, usa [`visitAsync()`](../getting-started.md#esperar-a-una-visita-de-inertia): `onConfirm: () => visitAsync((c) => router.delete(url, c))`.

Si se cambia de página a medias, espera a que `onConfirm` termine: `true` si acaba bien y `false` si falla. Si el anfitrión se desmonta a medias, la respuesta es `false` aunque la acción siga su curso.

## Acciones graves

```ts
await confirmar({ title: 'Borrar el proyecto', type: 'destructive', requireText: proyecto.nombre });
```

Hay que escribir el texto exacto para poder confirmar.

## Contenido propio

El slot sustituye a la descripción en todas las preguntas:

```vue
<KoreConfirm v-slot="{ options }">
    {{ options.description }}
    <ListaDeFacturas v-if="options.data" :facturas="options.data" />
</KoreConfirm>
```

Datos: `options`, `loading`, `error`, `confirm` y `cancel`.

## Configuración

```ts
createKoreUi({ confirm: { size: 'md', closeOnEscape: true, closeOnClickAway: false } });
```

## Accesibilidad

`role="alertdialog"`, con el título como nombre y la descripción, si la hay, como descripción. El error se anuncia con `role="alert"`.

## Novedades frente a kore-ui

- Devuelve una promesa.
- `onConfirm` asíncrono, con carga y error.
- `requireText`, slot, `icon`, `size` por pregunta y tipo `success`.
- Cola de preguntas.

## Diferencias con el original

- El tipo `error` se llama `destructive`.
- No hay `onCancel`: la promesa responde `false`.
- En `warning` y `destructive` el foco empieza en Cancelar. En el original, siempre en Confirmar.
