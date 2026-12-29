# Primeros pasos

Cómo añadir la librería a una aplicación con Vue 3 y Tailwind CSS, con Inertia o sin ella.

## Requisitos

| Qué | Versión |
|---|---|
| Vue | 3.5.19 |
| Tailwind CSS | 4.1. Con la 4.0 faltan clases y no avisa |
| Inertia | 3.3. Solo para `@kore-ui/vue/inertia` |

## Instalación

```bash
npm install https://github.com/koreui/kore-ui-vue/releases/download/v0.1.0/kore-ui-vue-0.1.0.tgz @lucide/vue
```

`@lucide/vue` son los iconos de los ejemplos. Sirve cualquier componente de icono.

En el CSS de tu aplicación:

```css
@import 'tailwindcss';
@import '@kore-ui/vue/theme.css';
```

Esa hoja ya le dice a Tailwind dónde están las clases de la librería: no hace falta ningún `@source`. Entran las de todos los componentes, se usen o no: unos 26 kB comprimidos.

## Aplicación

`createKoreUi()` guarda la configuración, los avisos y las confirmaciones. Con Inertia se crea en `withApp`:

```ts
import { createInertiaApp, Link, usePage } from '@inertiajs/vue3';
import { createKoreUi } from '@kore-ui/vue';
import { Check } from '@lucide/vue';

void createInertiaApp({
    withApp(app, { page }) {
        const actual = usePage();

        app.use(createKoreUi({
            locale: 'es',
            icons: { check: Check },
            link: Link, // Lo que tenga `href` navega sin recargar.
            // Para marcar la página actual en el menú.
            currentUrl: typeof window === 'undefined' ? () => page.url : () => actual.url,
        }));
    },
});
```

Con SSR tiene que crearse una vez por petición, dentro de la función de arranque y no en el módulo: si no, dos visitantes compartirían el estado. `withApp` ya se llama una vez por petición. Si arrancas Inertia con `setup`, `withApp` no se llama: pon `.use(createKoreUi({ … }))` junto a `.use(plugin)`.

Sin Inertia:

```ts
createApp(App).use(createKoreUi({ locale: 'es' })).mount('#app');
```

Todas las opciones, en [Configuración](configuration.md).

## Layout

Los avisos, las confirmaciones y los modales se pintan en estos tres componentes, una sola vez:

```vue
<script setup lang="ts">
import { KoreConfirm, KoreModals, KoreToaster } from '@kore-ui/vue';
import { useKoreFlash } from '@kore-ui/vue/inertia';

useKoreFlash(); // Los avisos que manda el servidor.
</script>

<template>
    <slot />
    <KoreToaster />
    <KoreConfirm />
    <KoreModals /> <!-- solo si abres modales con useModal() -->
</template>
```

## Uso básico

```vue
<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { KoreButton, KoreInput, provideKoreErrors } from '@kore-ui/vue';

const form = useForm({ email: '' });
provideKoreErrors(() => form.errors);
</script>

<template>
    <form @submit.prevent="form.post('/usuarios')">
        <KoreInput v-model="form.email" name="email" label="Correo" />
        <KoreButton type="submit" label="Guardar" :loading="form.processing" />
    </form>
</template>
```

Los colores se adaptan a tu marca con los [tokens de diseño](theme/design-tokens.md), y los textos se cambian como explica [Idiomas](languages.md). Para el modo oscuro, [Tema claro y oscuro](theme/theme.md).

## Errores de validación

```ts
const form = useForm({ email: '' });
provideKoreErrors(() => form.errors);
```

Desde ahí, cada campo con `name` enseña su error. Para uno suelto, `:error="form.errors.email"`; para ocultarlo, `:show-error="false"`.

Un campo de lista recoge también el error de sus elementos: `etiquetas` enseña el de `etiquetas.1`.

`provideKoreErrors` alcanza a los componentes **hijos** del que la llama.

## Esperar a una visita de Inertia

`router.post()` y las demás no devuelven una promesa. `visitAsync()` sí, para que `action`, `onConfirm` y las acciones de los avisos sepan cuándo termina:

```ts
import { visitAsync } from '@kore-ui/vue/inertia';

const borrar = () => visitAsync((callbacks) => router.delete(`/clientes/${id}`, { preserveScroll: true, ...callbacks }));

await confirmar({ title: '¿Borrar el cliente?', type: 'destructive', onConfirm: borrar });
```

Si el servidor devuelve errores de validación, falla con el primero, y el diálogo lo enseña; todos van en `error.errors`, por campo. También falla, sin mensaje, si la visita se cancela o un `before` la impide. La visita tiene que empezar dentro de la función.

Si otra visita la corta, falla con un `AbortError`: puede haberse guardado, así que los avisos, las confirmaciones y la tabla no dicen que ha fallado. `{ async: true }` evita el corte.

Con `usePoll` o cualquier recarga de fondo, la respuesta que salió antes de un cambio puede llegar después y pintar lo de antes hasta la siguiente. Es cosa de Inertia: para el sondeo mientras se guarda algo.

## TypeScript

Con `strictTemplates` en `vueCompilerOptions`, `v-model` sobre un `ref<string>` da error, porque el evento admite `undefined`, y también lo que pasa al elemento de dentro sin ser una prop: `@click` en `KoreButton` o `placeholder` en `KoreTextarea`. Con `strict` normal, no.

## Con una CSP estricta

La librería no usa `eval` ni crea etiquetas `<style>`, pero coloca y mide con atributos `style`. Pintados en el navegador no necesitan permiso. Con SSR llegan escritos en el HTML, y una política sin `unsafe-inline` los descarta: el calendario, los gráficos y las barras de progreso saldrían descolocados. Permite solo los atributos:

```text
style-src 'self'; style-src-attr 'unsafe-inline'
```

El guion de [Sin parpadeo](theme/theme.md#sin-parpadeo) necesita su `nonce` o su hash, y la hoja de estilo que añade Inertia, `createInertiaApp({ nonce })`.

## Varias aplicaciones en una página

Vue numera los `id` por aplicación: con dos, se repiten, y la etiqueta de una enfoca el campo de la otra. Da a cada una su prefijo con `app.config.idPrefix = 'tienda'`.

Dentro de un shadow root no se admite: las listas y las ventanas se abren en `<body>`, y los colores se definen en `:root`.

## Enlazar el paquete en local

Con `"@kore-ui/vue": "file:../kore-ui-vue"`, el paquete trae su propia copia de Vue y la aplicación acaba con dos: los componentes no encuentran la configuración y el SSR falla en silencio. En `vite.config.ts`:

```ts
resolve: { dedupe: ['vue', '@inertiajs/vue3', '@lucide/vue'] },
```

Instalado desde un archivo de versión no hace falta.
