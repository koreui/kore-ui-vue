# Primeros pasos

Requisitos: Vue 3.5, Tailwind CSS 4 y, para el flash del servidor, Inertia 3.

## 1. Estilos

```css
@import 'tailwindcss';
@import '@kore-ui/vue/theme.css';
```

Esa hoja ya le dice a Tailwind dónde están las clases de la librería: no hace falta ningún `@source`.

## 2. Aplicación

`createKoreUi()` guarda la configuración, los toasts y las confirmaciones. Con SSR tiene que crearse **una vez por petición**, dentro de la función de arranque y no en el módulo: si no, dos visitantes compartirían estado. En `demo-vue-rust/resources/js/app.ts` está el arranque completo con Inertia y SSR.

```ts
app.use(createKoreUi({
    locale: 'es',
    icons: { check: Check },
    link: Link, // El de Inertia: lo que tenga `href` navega sin recargar.
}));
```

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

Los mismos ajustes que `config/kore-ui.php`, con los mismos valores de fábrica.

| Clave | De fábrica | Qué hace |
|---|---|---|
| `locale` | `'es'` | `'es'`, `'en'` o un objeto `KoreMessages` propio |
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
| `form.number` | `{ currency: 'USD', locale: 'es', precision: null }` | Moneda y manera de escribir los números. `locale` sigue al idioma: con `en`, `'en'` |
| `form.datepicker` | `{ locale: 'es', startOfWeek: 1, timeFormat: '24' }` | Fecha y hora. `locale` sigue al de los números |
| `form.maskable` | `{ slotChar: '_', autoClear: false, emitFormatted: false }` | Máscaras |
| `form.colorPicker` | `{ columns: 8, allowCustom: true }` | |
| `form.repeater` | `{ min: 0, max: null }` | Filas de `KoreRepeater` |
| `form.editor` | `{ toolbar: […], minHeight: '12rem', maxHeight: null, debounce: 0 }` | [Editor](form/editor.md) |
| `form.upload` | `{ maxSize: null, autoUpload: true, parallel: 3, retryable: false, maxRetries: 3, retryDelay: 2000 }` | Archivos. `maxSize` en MB |
| `form.password` | `{ toggleable: true, strength: false, minLength: 8 }` | Botón de ver y medidor |
| `form.textarea` | `{ rows: 4 }` | |
| `overlay` | `{ closeOnClickAway: true, closeOnEscape: true, backdropBlur: false }` | Modales |
| `toast` | `{ position: 'top-right', timeout: 5, maxVisible: 5, … }` | Toasts |
| `confirm` | `{ size: 'md', closeOnEscape: true, closeOnClickAway: false }` | Confirmaciones |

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
