# Avisos desde el servidor

Con Inertia, el servidor puede dejar un aviso al redirigir y la página siguiente lo enseña. Lo recoge `useKoreFlash()`, de `@kore-ui/vue/inertia`, y lo pinta [KoreToaster](toast.md).

## Uso básico

Una vez, en el layout:

```vue
<script setup lang="ts">
import { KoreToaster } from '@kore-ui/vue';
import { useKoreFlash } from '@kore-ui/vue/inertia';

useKoreFlash();
</script>

<template>
    <slot />
    <KoreToaster />
</template>
```

Y en el servidor, antes de redirigir:

```rust
inertia::flash("toast", json!({ "type": "success", "title": "Guardado" }))?;

Ok(Redirect::back())
```

## Qué se puede enviar

- Un texto: `"Guardado"`.
- Un objeto con `title`, que es obligatorio, y `type`, `description` y `timeout`, en segundos.
- Una lista de lo anterior, para enseñar varios.

Lo que no tenga esa forma se ignora, con un aviso en la consola durante el desarrollo. Las acciones, la posición y las demás opciones solo se pueden usar desde el navegador, con `useToast()`.

## Cuándo se muestra

- En la primera carga de la página, si trae un aviso.
- Con cada respuesta que lo traiga, aunque repita el texto. Dos iguales seguidos se juntan en uno con «(2)».
- Con `router.flash('toast', …)`, desde el navegador.

No se repite con recargas parciales ni props diferidas, ni al volver atrás. Con SSR, el servidor no hace nada.

## Opciones

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `key` | `string` | `toast` | La clave del flash que se lee: `useKoreFlash({ key: 'aviso' })` |
