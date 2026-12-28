# Flash desde el servidor (Inertia)

```vue
<script setup lang="ts">
import { KoreToaster } from '@kore-ui/vue';
import { useKoreFlash } from '@kore-ui/vue/inertia';

useKoreFlash(); // una vez, en el setup del layout
</script>

<template>
    <slot />
    <KoreToaster />
</template>
```

```rust
inertia::flash("toast", json!({ "type": "success", "title": "Guardado" }))?;
```

## `useKoreFlash(options?)`

| Opción | Tipo | De fábrica |
|---|---|---|
| `key` | `string` | `'toast'` |

`page.flash[key]` admite:

- una cadena: `"Guardado"`;
- un objeto `{ type, title, description, timeout }` (`title` obligatorio, `timeout` en segundos);
- una lista de lo anterior.

Lo que no tenga esa forma se ignora, con un aviso en desarrollo.

## Cuándo se muestra

- El flash de la primera carga.
- Cada respuesta que traiga flash, aunque repita el texto. Dos iguales seguidos se agrupan en un toast con «(2)».
- `router.flash('toast', …)` desde el cliente. Con otra clave no repite el último aviso.

No se repite con recargas parciales, props diferidas ni al volver atrás (tampoco hasta una página cargada entera), ni si el componente que llama a `useKoreFlash` se monta después (tras un `v-if`). En SSR no hace nada.

## Novedades frente a kore-ui

- `key` para leer otra entrada del flash.
- Una lista muestra varios toasts en una sola respuesta.

## Diferencias con el original

- El original envía el toast con `Toast::...->send()` (evento Livewire o flash de sesión); aquí viaja en el flash de Inertia.
- No hay acciones desde el servidor, ni `position`, `sole` u otras opciones: solo los cuatro campos.
- No hay resolución de `loading` desde el servidor (`kore:toast-resolve`).
