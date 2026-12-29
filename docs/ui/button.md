# KoreButton

```vue
<KoreButton label="Guardar" />
<KoreButton label="Borrar" color="destructive" variant="soft" :icon="Trash2" @click="borrar" />
<KoreButton type="submit" label="Enviar" :loading="form.processing" />
<KoreButton :as="Link" href="/usuarios" label="Usuarios" />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | — | Texto. También vale el slot por defecto |
| `icon`, `iconRight` | componente o `string` | — | Ver [KoreIcon](icon.md) |
| `variant` | `solid \| outline \| ghost \| soft \| link` | `solid` | |
| `color` | `primary \| secondary \| success \| warning \| destructive \| info` | `primary` | |
| `size` | `sm \| md \| lg` | `md` | |
| `href`, `target` | `string` | — | Con `href` se pinta como `<a>` |
| `as` | componente o etiqueta | — | Por ejemplo, el `Link` de Inertia |
| `type` | `button \| submit \| reset` | `button` | |
| `loading` | `boolean` | `false` | Muestra el giro y no se puede pulsar. Conserva el foco |
| `disabled`, `block` | `boolean` | `false` | |
| `action` | `(event) => unknown` | — | Si devuelve una promesa, carga automática y sin doble pulsación |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

Slots: `default`, `icon`, `iconRight`. Evento: `actionError`, con el error de una `action` rechazada. Si nadie lo escucha, el error llega al `errorHandler` de Vue.

Un botón que solo lleva icono es cuadrado y necesita `aria-label`.

## Novedades frente a kore-ui

```vue
<KoreButton label="Sincronizar" :action="() => sincronizar()" @action-error="avisar" />
```

- `action`: mientras la promesa no termina, el botón muestra el giro y no se puede pulsar. No hace falta una variable `cargando`.
  Con Inertia: `:action="() => visitAsync((c) => router.post(url, datos, c))"`.
- `as`, para pintarlo con cualquier componente.
- Iconos por slot.

## Diferencias con el original

- En lugar de `wire:navigate` se usa `:as="Link"`.
- Un enlace deshabilitado o en carga no navega con el teclado ni al repetir Intro, tampoco con `:as="Link"`.
- La variante `link` tiene los seis colores; en Blade, `success`, `warning` e `info` se pintan como `primary`.
