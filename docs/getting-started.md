# Primeros pasos

Requisitos: Vue 3.5.19, Tailwind CSS 4.1 y, si usas Inertia, la 3.3. Con Tailwind 4.0 faltan clases sin avisar.

¿Vienes de kore-ui con Livewire? Lo que cambia está en [Venir de Livewire](venir-de-livewire.md).

```bash
npm install https://github.com/koreui/kore-ui-vue/releases/download/v0.1.0/kore-ui-vue-0.1.0.tgz @lucide/vue
```

`@lucide/vue` son los iconos de los ejemplos; sirve cualquier componente.

## 1. Estilos

```css
@import 'tailwindcss';
@import '@kore-ui/vue/theme.css';
```

Esa hoja ya le dice a Tailwind dónde están las clases de la librería: no hace falta ningún `@source`. Entran las de todos los componentes, se usen o no: unos 26 kB comprimidos.

## 2. Aplicación

`createKoreUi()` guarda la configuración, los toasts y las confirmaciones. Con SSR tiene que crearse **una vez por petición**, dentro de la función de arranque y no en el módulo: si no, dos visitantes compartirían estado. Con Inertia, ese sitio es `withApp`:

```ts
import { createInertiaApp, Link, usePage } from '@inertiajs/vue3';
import { createKoreUi } from '@kore-ui/vue';
import { Check } from '@lucide/vue';

void createInertiaApp({
    // Una vez por aplicación creada: con SSR, una por petición.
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

Para cambiar de idioma hay que recargar la página (`window.location.reload()`): los textos se leen al crear la aplicación.

Si arrancas Inertia con `setup`, `withApp` no se llama: pon `.use(createKoreUi({ … }))` junto a `.use(plugin)`.

Sin Inertia, `createApp(App).use(createKoreUi({ locale: 'es' }))`.

## 3. Layout

```vue
<script setup lang="ts">
import { KoreConfirm, KoreModals, KoreToaster } from '@kore-ui/vue';
import { useKoreFlash } from '@kore-ui/vue/inertia';

useKoreFlash();
</script>

<template>
    <slot />
    <KoreToaster />
    <KoreConfirm />
    <KoreModals /> <!-- solo si abres modales con useModal() -->
</template>
```

## Configuración

Los ajustes de `config/kore-ui.php`, con los mismos valores de fábrica salvo `form.editor.debounce`, que aquí es `0`. Esta tabla lleva los más usados; los demás están en la página de cada componente y en el tipo `KoreUiOptions`.

No están `form.show_errors` (usa `:show-error="false"`), `form.select.search_threshold` (usa `searchable`), `form.repeater.reorderable` y `ui.order-list.reorderable` (son props) ni `datatable.export.enabled` y `formats` (se exporta con `exporter` y `export-formats`). `chart.donut_highlight` y `chart.funnel_highlight` son un solo `chart.highlight`.

| Clave | De fábrica | Qué hace |
|---|---|---|
| `locale` | `'es'` | `'es'`, `'en'` o un objeto `KoreMessages` propio. Con uno propio, di también en qué idioma van números, fechas y gráficos: `form.number.locale` |
| `messages` | — | Textos sueltos: `{ form: { clear: 'Vaciar' } }` |
| `icons` | `{}` | Iconos que se podrán pedir por nombre |
| `motion` | `true` | `false` apaga el movimiento en toda la aplicación |
| `ui.size`, `form.size` | `'md'` | Tamaño por defecto |
| `ui.button` | `{ variant: 'solid', color: 'primary' }` | Aspecto por defecto del botón |
| `link` | `'a'` | Con qué se pinta lo que tiene `href`. Con el `Link` de Inertia, navega sin recargar. En un componente propio, `useLinkTag()` da la etiqueta que toca para cada dirección |
| `currentUrl`, `cookies` | — | Con SSR, para que la barra y el tema lleguen pintados: [KoreShell](shell/shell.md#con-ssr) |
| `datatable` | `{ perPage: 25, responsive: 'scroll', … }` | [Tabla de datos](data/datatable.md) |
| `chart` | `{ height: '16rem', timezone: 'UTC', … }` | [Gráficos](chart/chart.md) |
| `theme` | `{ default: 'system' }` | [Tema](theme/theme.md) de la primera visita |
| `shell.sidebar`, `shell.navbar` | — | [Barra lateral y cabecera](shell/shell.md) |
| `spotlight` | `{ shortcut: 'k', debounce: 300, … }` | [Búsqueda rápida](shell/spotlight.md) |
| `breadcrumbs` | `{ size: 'md', jsonLd: false, … }` | [Migas](ui/breadcrumbs.md) |
| `ui.look` | `{ bordered, shadow, padding, compact }` | [Aspecto común](ui/look.md). `ui.<componente>` cambia uno solo |
| `form.select` | `{ debounce: 300, minSearch: 2 }` | Búsqueda remota |
| `form.number` | `{ currency: 'USD', locale: 'es', precision: null }` | Moneda y manera de escribir los números. `precision` solo cuenta en un campo con `step` decimal. `locale` sigue al idioma: con `en`, `'en'` |
| `form.datepicker` | `{ locale: 'es', startOfWeek: 1, timeFormat: '24' }` | Fecha y hora. `locale` sigue al de los números |
| `form.maskable` | `{ slotChar: '_', autoClear: false, emitFormatted: false }` | Máscaras |
| `form.colorPicker` | `{ columns: 8, allowCustom: true }` | |
| `form.repeater` | `{ min: 0, max: null }` | Filas de `KoreRepeater` |
| `form.editor` | `{ toolbar: […], minHeight: '12rem', maxHeight: null, debounce: 0 }` | [Editor](form/editor.md) |
| `form.upload` | `{ maxSize: null, autoUpload: true, parallel: 3, retryable: false, maxRetries: 3, retryDelay: 2000 }` | Archivos. `maxSize` en MB |
| `form.password` | `{ toggleable: true, strength: false, minLength: 8 }` | Botón de ver y medidor |
| `form.textarea` | `{ rows: 4 }` | |
| `form.rating` | `{ stars: 5, clearable: true }` | [Estrellas](form/rating.md) |
| `form.keyValue` | — | [Pares de clave y valor](form/key-value.md) |
| `overlay` | `{ size: '2xl', closeOnClickAway: true, closeOnEscape: true, backdropBlur: false }` | Modales |
| `toast` | `{ position: 'top-right', timeout: 5, maxVisible: 5, … }` | Toasts |
| `confirm` | `{ size: 'md', closeOnEscape: true, closeOnClickAway: false }` | Confirmaciones |

## TypeScript

Con `strictTemplates` en `vueCompilerOptions`, `v-model` sobre un `ref<string>` da error, porque el evento admite `undefined`, y también lo que pasa al elemento de dentro sin ser una prop: `@click` en `KoreButton` o `placeholder` en `KoreTextarea`. Con `strict` normal, no.

## Con una CSP estricta

La librería no usa `eval` ni crea etiquetas `<style>`, pero coloca y mide con atributos `style`. Pintados en el navegador no necesitan permiso. Con SSR llegan escritos en el HTML, y una política sin `unsafe-inline` los descarta: el calendario, los gráficos y las barras de progreso saldrían descolocados. Permite solo los atributos:

```
style-src 'self'; style-src-attr 'unsafe-inline'
```

El guion de [Sin parpadeo](theme/theme.md#sin-parpadeo) necesita su `nonce` o su hash, y la hoja de estilo que añade Inertia, `createInertiaApp({ nonce })`.

## Varias aplicaciones en una página

Vue numera los `id` por aplicación: con dos, se repiten, y la etiqueta de una enfoca el campo de la otra. Da a cada una su prefijo con `app.config.idPrefix = 'tienda'`.

Dentro de un shadow root no se admite: las listas y las ventanas se abren en `<body>`, y los colores se definen en `:root`.

## Errores de validación

```ts
const form = useForm({ email: '' });
provideKoreErrors(() => form.errors);
```

Desde ahí, cada campo con `name` muestra su error. Para uno suelto, `:error="form.errors.email"`; para ocultarlo, `:show-error="false"`.

Un campo de lista recoge también el error de sus elementos: `etiquetas` muestra el de `etiquetas.1`.

`provideKoreErrors` alcanza a los componentes **hijos** del que la llama.

## Esperar a una visita de Inertia

`router.post()` y compañía no devuelven una promesa. `visitAsync()` sí, para que `action`, `onConfirm` y las acciones de los toasts sepan cuándo termina:

```ts
import { visitAsync } from '@kore-ui/vue/inertia';

const borrar = () => visitAsync((callbacks) => router.delete(`/clientes/${id}`, { preserveScroll: true, ...callbacks }));

await confirmar({ title: '¿Borrar el cliente?', type: 'destructive', onConfirm: borrar });
```

Falla con el primer error de validación, y con todos en `error.errors`. Si otra visita la corta, falla con un `AbortError`: puede haberse guardado, así que los avisos, las confirmaciones y la tabla no dicen que ha fallado. `{ async: true }` evita el corte.

Con `usePoll` o cualquier recarga de fondo, la respuesta que salió antes de un cambio puede llegar después y pintar lo de antes hasta la siguiente. Es cosa de Inertia: para el sondeo mientras se guarda algo.

Si el servidor devuelve errores de validación, falla con el primero, y el diálogo lo muestra; todos van en `error.errors`, por campo. También falla, sin mensaje, si la visita se cancela o un `before` la impide. La visita tiene que empezar dentro de la función.

## Tema oscuro

Clase `dark` o `data-theme="dark"` en `<html>`, como en kore-ui. `KoreThemeSwitch` y `useTheme()` la ponen y lo recuerdan: [Tema](theme/theme.md). Los colores se cambian redefiniendo los tokens `--kore-*`.

## Movimiento

Tres maneras de apagarlo: `createKoreUi({ motion: false })`, `data-kore-motion="off"` en un contenedor, o `:animated="false"` en un componente. Además se respeta `prefers-reduced-motion`. El giro de carga no se apaga nunca.

## Enlazar el paquete en local

Con `"@kore-ui/vue": "file:../kore-ui-vue"`, el paquete trae su propia copia de Vue y la aplicación acaba con dos: los componentes no encuentran la configuración y el SSR falla en silencio. En `vite.config.ts`:

```ts
resolve: { dedupe: ['vue', '@inertiajs/vue3', '@lucide/vue'] },
```

Instalado desde npm no hace falta.
