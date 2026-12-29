# KorePageLoading

Indicador de carga que cubre toda la pantalla. Se pone una vez en el layout y se abre y se cierra con `usePageLoading()`. Para cubrir solo una zona, usa [KoreLoading](loading.md).

## Uso básico

En el layout principal, una sola vez:

```vue
<script setup lang="ts">
import { KorePageLoading } from '@kore-ui/vue';
</script>

<template>
    <slot />
    <KorePageLoading />
</template>
```

Desde cualquier componente:

```ts
import { usePageLoading } from '@kore-ui/vue';

const carga = usePageLoading();

await carga.during(() => generarInforme(), 'Generando el informe');
```

`during` lo enseña mientras dure la promesa, lo quita al terminar, también si falla, y devuelve lo que ella devuelva.

## Con una visita de Inertia

`router.post()` no devuelve una promesa; `visitAsync()` sí:

```ts
import { visitAsync } from '@kore-ui/vue/inertia';
import { router } from '@inertiajs/vue3';

await carga.during(() => visitAsync((callbacks) => router.post('/informes', {}, callbacks)), 'Generando el informe');
```

## Abrirlo y cerrarlo a mano

```ts
carga.open('Procesando...');
// …
carga.close();
```

`close()` cierra solo lo que abrió `open()`: un `during` que siga en marcha lo mantiene a la vista. Si hay varios a la vez, manda el texto del último.

Sin el composable, se abre con la prop `open`:

```vue
<KorePageLoading :open="guardando" text="Guardando" />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `open` | `boolean` | `false` | Lo enseña sin `usePageLoading()` |
| `type` | `spinner \| dots \| pulse` | — | Tipo de indicador. Sin ella, `ui.pageLoading.type` (`spinner`) |
| `blur` | `boolean` | — | Desenfoca la página. Sin ella, `ui.pageLoading.blur` (`true`) |
| `text` | `string` | — | Texto cuando quien lo abre no da uno. Sin ella, `ui.pageLoading.text` (ninguno) |

## Métodos

Los de `usePageLoading()`, que necesita `app.use(createKoreUi())`. Desde fuera de un componente, los mismos están en `pageLoading`, en lo que devuelve `createKoreUi()`.

| Método | Descripción |
|---|---|
| `open(texto?)` | Lo enseña hasta que se llame a `close()` |
| `close()` | Cierra lo que abrió `open()` |
| `during(trabajo, texto?)` | Lo enseña mientras dure la promesa, o la función que la devuelve, y devuelve su resultado |

## Configuración

```ts
createKoreUi({
    ui: { pageLoading: { type: 'spinner', blur: true, text: null } },
});
```

## Accesibilidad

- Una región `role="status"` con `aria-live="assertive"` anuncia el texto al aparecer, o «Cargando» si no hay ninguno.
- Mientras se ve, la página de debajo no responde al teclado ni al ratón, y Escape no cierra lo que haya debajo.
- Al quitarse, el foco vuelve a donde estaba.
