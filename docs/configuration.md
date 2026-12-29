# Configuración

Los valores por defecto de toda la librería se pasan una vez, a `createKoreUi()`: los tamaños, el aspecto, los textos y lo que hace cada componente si no se le dice otra cosa.

## Uso básico

Todas las claves son opcionales. Escribe solo las que quieras cambiar: las demás conservan su valor de fábrica, también dentro de un mismo grupo.

```ts
import { createKoreUi } from '@kore-ui/vue';

app.use(createKoreUi({
    locale: 'es',
    ui: { size: 'sm', button: { variant: 'outline' } },
    form: { number: { currency: 'EUR' } },
    toast: { position: 'bottom-right' },
}));
```

Con `overlay: { backdropBlur: true }` solo cambia el desenfoque; el tamaño y las maneras de cerrar siguen igual. Una prop escrita en la etiqueta manda siempre sobre estos valores.

El objeto es del tipo `KoreOptions`, así que el editor completa las claves y avisa de una mal escrita. Dentro de un componente, `useKoreConfig()` devuelve la configuración ya completa.

La configuración se lee al crear la aplicación y no cambia después. Dónde se crea con Inertia y con SSR está en [Primeros pasos](getting-started.md#aplicación).

## Estructura

Unas claves sueltas, para la aplicación entera, y un grupo por módulo:

```ts
createKoreUi({
    locale: 'es',         // idioma de los textos
    messages: {},         // textos sueltos
    icons: {},            // iconos que se piden por nombre
    link: 'a',            // con qué se pintan los enlaces
    currentUrl: () => '', // la dirección de la página
    cookies: null,        // las que leyó el servidor, con SSR
    motion: true,         // movimiento
    overlay: {},          // modales, cajones y hojas inferiores
    toast: {},            // avisos
    confirm: {},          // diálogos de confirmación
    form: {},             // campos de formulario
    ui: {},               // aspecto y componentes de interfaz
    breadcrumbs: {},      // migas de pan
    datatable: {},        // tablas de datos
    spotlight: {},        // búsqueda rápida (⌘K o Ctrl+K)
    theme: {},            // tema claro y oscuro
    chart: {},            // gráficos
    shell: {},            // barra lateral y cabecera
});
```

Las tablas de abajo llevan la ruta entera de cada clave: `form.select.debounce` es `createKoreUi({ form: { select: { debounce: 500 } } })`.

## Aplicación

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `link` | `Component \| string` | `a` | Con qué se pinta lo que tiene `href`. Con el `Link` de Inertia, navega sin recargar. En un componente propio, `useLinkTag()` da la etiqueta de cada dirección |
| `currentUrl` | `() => string` | `null` | La dirección de la página, para marcar la actual en el menú. Con SSR, el servidor no la conoce de otra manera |
| `cookies` | `{ kore_sidebar?, kore_theme? }` | — | Las que leyó el servidor. Con ellas, la barra lateral y el selector de tema llegan ya pintados en el HTML: [KoreShell, con SSR](shell/shell.md#con-ssr) |
| `icons` | `Record<string, Component>` | `{}` | Iconos que se podrán pedir por nombre: con `{ mail: Mail }`, `icon="mail"` |
| `motion` | `boolean` | `true` | `false` apaga el [movimiento](theme/motion.md) en toda la aplicación |

## Idioma

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `locale` | `'es' \| 'en' \| KoreMessages` | `es` | Los textos de la librería: los que trae, en español o en inglés, u otro paquete completo |

`locale` decide también en qué idioma se escriben números, fechas y gráficos, si no se dice en `form.number.locale`. Todo lo demás, en [Idiomas](languages.md).

## Overlay

Los valores por defecto de `KoreModal` y de lo que se abre con `useModal()`. Cada uno los cambia con sus props.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `overlay.size` | `sm \| md \| lg \| xl \| 2xl … 7xl \| full` | `2xl` | El ancho. En un cajón de arriba o de abajo, `full` |
| `overlay.closeOnClickAway` | `boolean` | `true` | Cerrar al pulsar fuera del panel |
| `overlay.closeOnEscape` | `boolean` | `true` | Cerrar con Escape. Con varios abiertos, solo el de encima |
| `overlay.backdropBlur` | `boolean` | `false` | Desenfocar la página que queda detrás |

## Feedback

Los avisos (`useToast()`) y los diálogos de confirmación (`useConfirm()`).

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `toast.position` | `top-left \| top-center \| top-right \| bottom-left \| bottom-center \| bottom-right` | `top-right` | Dónde salen |
| `toast.timeout` | `number` | `5` | Segundos que duran; `0` los deja fijos. Los de `warning` duran 8, y los de `error`, `question` y `loading` no se cierran solos |
| `toast.dismissible` | `boolean` | `true` | Se pueden cerrar con el botón o deslizando |
| `toast.maxVisible` | `number` | `5` | Cuántos se ven a la vez en cada posición; los demás, detrás de «N más» |
| `toast.expandDelay` | `number` | `150` | Milisegundos con el puntero encima antes de desplegar uno |
| `toast.collapseDelay` | `number` | `300` | Milisegundos antes de plegarlo al salir |
| `toast.swipeToDismiss` | `boolean` | `true` | Cerrar uno deslizándolo |
| `toast.hotkey` | `string \| false` | `F8` | La tecla que lleva el foco a los avisos, y otra vez de vuelta. `false`, ninguna |
| `confirm.size` | `sm \| md \| lg` | `md` | El ancho del diálogo |
| `confirm.closeOnEscape` | `boolean` | `true` | Cerrar con Escape, que cuenta como cancelar |
| `confirm.closeOnClickAway` | `boolean` | `false` | Cerrar al pulsar fuera |

Los textos de los botones, en `messages.confirm`.

## Formularios

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `form.size` | `sm \| md \| lg` | `md` | El tamaño de todos los campos |
| `form.select.debounce` | `number` | `300` | Milisegundos sin escribir antes de buscar en el servidor |
| `form.select.minSearch` | `number` | `2` | Cuántos caracteres hacen falta para esa búsqueda |
| `form.textarea.rows` | `number` | `4` | Líneas |
| `form.password.toggleable` | `boolean` | `true` | El botón de ver la contraseña |
| `form.password.strength` | `boolean` | `false` | El medidor de seguridad |
| `form.password.minLength` | `number` | `8` | La longitud que pide el medidor |
| `form.number.currency` | `string` | `USD` | La moneda, con su código ISO 4217. Los gráficos la usan también |
| `form.number.locale` | `string` | `es` | Cómo se escriben los números: `es-MX`, `de-DE`. Con `locale: 'en'`, `en`. De aquí salen el idioma de las fechas y el de los gráficos |
| `form.number.precision` | `number \| null` | `null` | Decimales. `null` los deduce de la moneda o del `step` |
| `form.datepicker.locale` | `string` | `es` | El idioma de las fechas. De fábrica, el de `form.number.locale` |
| `form.datepicker.startOfWeek` | `number` | `1` | El primer día de la semana: `0` es domingo y `1`, lunes |
| `form.datepicker.timeFormat` | `'24' \| '12'` | `24` | El formato de la hora, también en `KoreTimePicker` |
| `form.maskable.slotChar` | `string` | `_` | Lo que ocupa cada hueco del marcador de posición |
| `form.maskable.autoClear` | `boolean` | `false` | Vaciar al salir un campo a medias |
| `form.maskable.emitFormatted` | `boolean` | `false` | El `v-model` lleva los caracteres fijos de la máscara |
| `form.colorPicker.columns` | `number` | `8` | Columnas de la paleta |
| `form.colorPicker.allowCustom` | `boolean` | `true` | Admitir un color que no esté en ella |
| `form.editor.toolbar` | `KoreEditorTool[]` | los de abajo | Los botones y su orden; `'\|'` separa |
| `form.editor.minHeight` | `string` | `12rem` | La altura del editor vacío |
| `form.editor.maxHeight` | `string \| null` | `null` | Desde ahí, el contenido se desplaza. `null` crece sin límite |
| `form.editor.debounce` | `number` | `0` | Milisegundos sin escribir antes de cambiar el `v-model` |
| `form.rating.stars` | `number` | `5` | Estrellas |
| `form.rating.clearable` | `boolean` | `true` | Pulsar otra vez la misma estrella la quita |
| `form.keyValue.addable` | `boolean` | `true` | Añadir filas |
| `form.keyValue.deletable` | `boolean` | `true` | Quitarlas |
| `form.keyValue.reorderable` | `boolean` | `false` | Cambiarlas de orden |
| `form.keyValue.max` | `number \| null` | `null` | Filas como mucho |
| `form.repeater.min` | `number` | `0` | Filas mínimas |
| `form.repeater.max` | `number \| null` | `null` | Filas como mucho |
| `form.upload.maxSize` | `number \| null` | `null` | Megas por archivo. `null`: el navegador no lo limita |
| `form.upload.autoUpload` | `boolean` | `true` | Subir al elegir, sin pulsar un botón |
| `form.upload.parallel` | `number` | `3` | Cuántos se suben a la vez |
| `form.upload.retryable` | `boolean` | `false` | Reintentar solo los que fallan |
| `form.upload.maxRetries` | `number` | `3` | Cuántas veces |
| `form.upload.retryDelay` | `number` | `2000` | Milisegundos entre intentos |

La barra del editor, de fábrica:

```ts
createKoreUi({
    form: {
        editor: {
            toolbar: [
                'bold', 'italic', 'underline', 'strike', '|', 'h2', 'h3', '|', 'ul', 'ol', 'quote', 'pre', '|',
                'left', 'center', 'right', '|', 'link', 'unlink', 'image', '|', 'clear', 'undo', 'redo', 'fullscreen',
            ],
        },
    },
});
```

## UI

`ui.look` quita o pone el borde, la sombra, el relleno y la densidad de todas las superficies a la vez, y `ui.card`, `ui.stats`, `ui.table` y `ui.descriptions`, los de un solo componente. `null` es «sin opinión»: decide el siguiente. El orden es la prop, `ui.<componente>`, `ui.look` y lo que haga el componente. Ver [Aspecto común](ui/look.md).

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `ui.size` | `sm \| md \| lg` | `md` | El tamaño de los botones y de los iconos |
| `ui.look.bordered` | `boolean \| null` | `null` | El borde de todas las superficies |
| `ui.look.shadow` | `boolean \| null` | `null` | Su sombra |
| `ui.look.padding` | `boolean \| null` | `null` | Su relleno |
| `ui.look.compact` | `boolean \| null` | `null` | Las filas de las tablas, más bajas |

Y los valores por defecto de cada componente:

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `ui.accordion.variant` | `bordered \| flush \| separated` | `bordered` | El aspecto de `KoreAccordion` |
| `ui.alert.variant` | `soft \| solid \| outline` | `soft` | El de `KoreAlert` |
| `ui.avatar.shape` | `circle \| square` | `circle` | La forma del avatar |
| `ui.badge.variant` | `soft \| solid \| outline` | `soft` | El aspecto de `KoreBadge` |
| `ui.boolean.trueIcon` | `Component \| string \| null` | `null` | El icono del sí. `null`, el de fábrica |
| `ui.boolean.falseIcon` | `Component \| string \| null` | `null` | El del no |
| `ui.boolean.trueColor` | `KoreTone` | `success` | El color del sí |
| `ui.boolean.falseColor` | `KoreTone` | `destructive` | El del no |
| `ui.button.variant` | `solid \| outline \| ghost \| soft \| link` | `solid` | El aspecto de los botones |
| `ui.button.color` | `primary \| secondary \| success \| warning \| destructive \| info` | `primary` | Su color |
| `ui.card.bordered` | `boolean \| null` | `null` | El borde de las tarjetas |
| `ui.card.shadow` | `boolean \| null` | `null` | Su sombra |
| `ui.card.padding` | `boolean \| null` | `null` | Su relleno |
| `ui.carousel.autoplay` | `boolean` | `false` | Pasar solo |
| `ui.carousel.interval` | `number` | `5000` | Milisegundos entre un paso y otro |
| `ui.carousel.loop` | `boolean` | `true` | Volver al principio al llegar al final |
| `ui.carousel.pauseOnHover` | `boolean` | `true` | Pararse con el puntero encima |
| `ui.carousel.showIndicators` | `boolean` | `true` | Los puntos |
| `ui.carousel.showNavigation` | `boolean` | `true` | Las flechas |
| `ui.carousel.numVisible` | `number \| { base?, sm?, md?, lg?, xl? }` | `1` | Cuántas diapositivas se ven a la vez |
| `ui.carousel.gap` | `number` | `16` | Píxeles entre ellas |
| `ui.chip.variant` | `soft \| solid \| outline` | `soft` | El aspecto de `KoreChip` |
| `ui.clipboard.variant` | `input \| inline \| icon` | `input` | El de `KoreClipboard` |
| `ui.descriptions.size` | `sm \| md \| lg` | `md` | El tamaño de `KoreDescriptions` |
| `ui.descriptions.columns` | `1 \| 2 \| 3` | `1` | Sus columnas |
| `ui.descriptions.layout` | `horizontal \| vertical` | `horizontal` | El nombre, al lado o encima |
| `ui.descriptions.bordered` | `boolean \| null` | `null` | Su borde |
| `ui.divider.type` | `solid \| dashed \| dotted` | `solid` | El trazo |
| `ui.dropdown.position` | `KorePlacement` | `bottom-start` | Dónde se abre |
| `ui.dropdown.width` | `auto \| sm \| md \| lg \| number` | `auto` | El ancho del menú; un número son píxeles |
| `ui.icon.size` | `sm \| md \| lg \| null` | `null` | El de `KoreIcon`. `null`, el de `ui.size` |
| `ui.kbd.size` | `sm \| md \| lg` | `md` | El tamaño de `KoreKbd` |
| `ui.kbd.variant` | `raised \| flat` | `raised` | Su aspecto |
| `ui.loading.type` | `spinner \| dots \| pulse` | `spinner` | El dibujo de `KoreLoading` |
| `ui.pageLoading.type` | `spinner \| dots \| pulse` | `spinner` | El de `KorePageLoading` |
| `ui.pageLoading.blur` | `boolean` | `true` | Desenfocar la página |
| `ui.pageLoading.text` | `string \| null` | `null` | El texto, si no se da otro |
| `ui.progress.size` | `sm \| md \| lg` | `md` | El tamaño de `KoreProgress` y `KoreProgressCircle` |
| `ui.progress.color` | `KoreTone \| auto` | `primary` | Su color. `auto` va de rojo a verde según avanza |
| `ui.prose.size` | `sm \| md \| lg` | `md` | El tamaño del texto de `KoreProse` |
| `ui.result.status` | `KoreResultStatus` | `info` | El de `KoreResult` |
| `ui.skeleton.animation` | `shimmer \| pulse \| none` | `shimmer` | La animación de las siluetas |
| `ui.sortable.handle` | `boolean` | `false` | Arrastrar solo desde el asa |
| `ui.speedDial.icon` | `Component \| string \| null` | `null` | El del botón. `null`, un más |
| `ui.speedDial.direction` | `up \| down \| left \| right` | `up` | Hacia dónde se abre |
| `ui.speedDial.size` | `sm \| md \| lg` | `sm` | Su tamaño |
| `ui.splitter.orientation` | `horizontal \| vertical` | `horizontal` | Los paneles, uno al lado del otro o apilados |
| `ui.splitter.gutterSize` | `number` | `8` | Píxeles del separador |
| `ui.stats.variant` | `default \| compact` | `default` | El aspecto de `KoreStats` |
| `ui.stats.animated` | `boolean` | `true` | Contar hasta la cifra al aparecer |
| `ui.stats.bordered` | `boolean \| null` | `null` | Su borde |
| `ui.stats.shadow` | `boolean \| null` | `null` | Su sombra |
| `ui.stats.padding` | `boolean \| null` | `null` | Su relleno |
| `ui.stepper.variant` | `horizontal \| vertical \| compact` | `horizontal` | El aspecto de `KoreStepper` |
| `ui.stepper.linear` | `boolean` | `false` | No dejar saltarse pasos |
| `ui.tab.variant` | `line \| pill \| enclosed` | `line` | El aspecto de las pestañas |
| `ui.table.density` | `compact \| normal \| relaxed` | `normal` | La altura de las filas de `KoreTable` |
| `ui.table.bordered` | `boolean \| null` | `null` | Su borde |
| `ui.table.shadow` | `boolean \| null` | `null` | Su sombra |
| `ui.table.compact` | `boolean \| null` | `null` | Lo mismo que `density: 'compact'` |
| `ui.timeline.variant` | `left \| right \| alternate` | `left` | De qué lado va el contenido |
| `ui.toolbar.variant` | `default \| bordered` | `default` | El aspecto de `KoreToolbar` |
| `ui.tooltip.position` | `KorePlacement` | `top` | Dónde sale |
| `ui.tooltip.delay` | `number` | `200` | Milisegundos antes de salir |
| `ui.transfer.searchable` | `boolean` | `true` | El buscador de cada lista |

`KorePlacement` son los cuatro lados, solos o con `-start` y `-end`: `top`, `bottom-start`, `left-end`… `KoreTone`, los colores de un botón y `muted`.

## Breadcrumbs

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `breadcrumbs.separator` | `string \| Component` | `ChevronRight` | Lo que va entre un paso y otro: un texto o un icono |
| `breadcrumbs.size` | `xs \| sm \| md \| lg` | `md` | El tamaño |
| `breadcrumbs.jsonLd` | `boolean \| string` | `false` | Añadir los datos estructurados que leen los buscadores. Un texto es el dominio con el que se completan las direcciones |

## DataTable

El grupo `datatable`, para todas las tablas de datos: filas por página, buscador, filtros y qué pasa en una pantalla estrecha.

```ts
createKoreUi({
    datatable: { perPage: 50, density: 'compact', responsive: 'card' },
});
```

Sus claves están en [KoreDataTable, Configuración](data/datatable.md#configuración).

## Spotlight

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `spotlight.shortcut` | `string \| false` | `k` | La tecla que la abre, con Ctrl o ⌘. `false`, ninguna |
| `spotlight.placeholder` | `string \| null` | `null` | El texto del campo. `null`, el del idioma |
| `spotlight.search` | `string \| (texto, signal) => Promise` | — | Dónde buscar además en el servidor, si no lo dice el componente |
| `spotlight.showResultsWithoutInput` | `boolean` | `true` | Enseñar las entradas antes de escribir |
| `spotlight.showRecent` | `boolean` | `true` | Enseñar las recientes |
| `spotlight.recentCount` | `number` | `5` | Cuántas recientes se enseñan |
| `spotlight.maxHistory` | `number` | `10` | Cuántas se recuerdan, en este navegador |
| `spotlight.maxResults` | `number` | `50` | Resultados como mucho |
| `spotlight.debounce` | `number` | `300` | Milisegundos sin escribir antes de preguntar al servidor |

## Tema

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `theme.default` | `light \| dark \| system` | `system` | El de la primera visita. Después manda lo que eligió el usuario |

El guion que evita el parpadeo lleva el suyo aparte: ver [Tema claro y oscuro](theme/theme.md#sin-parpadeo). Los colores no se cambian aquí, sino [en el CSS](theme/design-tokens.md).

## Chart

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `chart.height` | `string` | `16rem` | La altura, en cualquier medida de CSS |
| `chart.ticks` | `number` | `5` | Cuántas marcas buscar en el eje del dato. Es una pista: salen números redondos |
| `chart.xTicks` | `number` | `6` | Lo mismo en un eje X de fechas o de números |
| `chart.maxXLabels` | `number` | `12` | Etiquetas como mucho en un eje de categorías |
| `chart.barPadding` | `number` | `0.2` | De 0 a 1, lo que queda libre entre barras |
| `chart.tableMaxRows` | `number` | `500` | Hasta cuántas filas lleva la tabla que leen los lectores de pantalla |
| `chart.timezone` | `string` | `UTC` | La zona de las fechas con hora. Es fija y no la del navegador, porque el servidor no la conoce |
| `chart.locale` | `string` | `es` | El idioma de números y fechas. De fábrica, el de `form.number.locale` |
| `chart.currency` | `string` | `USD` | La moneda. De fábrica, la de `form.number.currency` |
| `chart.highlight` | `boolean` | `true` | Atenuar las demás porciones de un donut, o etapas de un embudo, al pasar por una |
| `chart.emptyIcon` | `Component \| string` | `ChartLine` | El icono del gráfico sin datos |

## Shell

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `shell.sidebar.collapsible` | `boolean` | `true` | La barra se puede reducir a iconos |
| `shell.sidebar.collapsed` | `boolean` | `false` | Reducida en la primera visita |
| `shell.sidebar.width` | `string` | `16rem` | El ancho |
| `shell.sidebar.collapsedWidth` | `string` | `4rem` | El ancho reducida |
| `shell.sidebar.breakpoint` | `sm \| md \| lg \| xl` | `lg` | Por debajo de ese ancho de ventana es un cajón |
| `shell.sidebar.persist` | `boolean` | `true` | Recordar si está reducida, en la cookie `kore_sidebar` |
| `shell.sidebar.smart` | `boolean` | `true` | Marcar sola la página actual |
| `shell.sidebar.overlay` | `boolean` | `true` | El velo del cajón. Sin él, la página se puede seguir usando |
| `shell.sidebar.rail` | `boolean` | `false` | Siempre en iconos; al pasar el ratón se ensancha por encima |
| `shell.sidebar.expandOnHover` | `boolean` | `false` | Lo mismo, solo cuando está reducida |
| `shell.sidebar.badgeMax` | `number` | `99` | Por encima, el contador de una entrada pone «99+» |
| `shell.sidebar.placement` | `left \| right` | `left` | De qué lado va |
| `shell.navbar.sticky` | `boolean` | `true` | La cabecera se queda arriba al desplazarse |
| `shell.navbar.bordered` | `boolean \| null` | `null` | Su borde de abajo. `null`, el de `ui.look.bordered` |

## Kanban

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `ui.kanban.columnWidth` | `string` | `18rem` | El ancho de cada columna de `KoreKanban` |

## Textos

Los textos sueltos se cambian en `messages`, y los demás siguen siendo los del idioma. Van en cinco grupos:

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `messages` | `{ form?, ui?, confirm?, datatable?, vue? }` | — | `form`, los campos; `ui`, los componentes de interfaz; `confirm`, los botones del diálogo; `datatable`, las tablas, y `vue`, los demás: deshacer y reintentar, los gráficos o lo que oye un lector de pantalla |

```ts
createKoreUi({
    messages: {
        form: { clear: 'Vaciar' },
        confirm: { confirm: 'Aceptar' },
    },
});
```

El editor completa los nombres. Los que llevan `:count`, `:max` u otra palabra con dos puntos la sustituyen por su valor: déjala en tu texto.
