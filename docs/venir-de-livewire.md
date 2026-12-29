# Venir de Livewire

Qué cambia, componente a componente, si ya usas kore-ui o kore-ui/calendar con Livewire. Si empiezas con Vue, no te hace falta.

## En general

- `wire:model` es `v-model`. Las props se escriben igual: `icon-right` o `iconRight`.
- Un icono es un componente (`:icon="Mail"`) o el nombre con el que lo registres en `createKoreUi({ icons })`, no cualquier nombre de Lucide.
- `config/kore-ui.php` es `createKoreUi({ … })`: ver [Configuración](#configuración).
- Los errores no salen de `$errors`: se pasan una vez con `provideKoreErrors()`. Ver [Errores de validación](getting-started.md#errores-de-validación).

## Configuración

Documentos: [Configuración](configuration.md) e [Idiomas](languages.md).

Las claves van en camelCase y las secciones se combinan clave a clave: escribir una no sustituye a las demás de su grupo.

| Con Livewire | Con Vue |
|---|---|
| `'locale' => 'auto'` | No hay: pasa tú el idioma del usuario a `locale` |
| Las tres secciones `translations` y los textos sueltos | `messages`, con los grupos `form`, `ui`, `confirm`, `datatable` y `vue` |
| `lang/vendor/kore-ui/fr/kore-ui.php` | Un objeto `KoreMessages` en `locale` |
| `ui.motion` | `motion` |
| `overlay.defaults` | `overlay` |
| `feedback.toast`, `feedback.confirm` | `toast`, `confirm` |
| `kanban.column_width` | `ui.kanban.columnWidth` |
| `chart.donut_highlight`, `chart.funnel_highlight` | `chart.highlight`, para los dos |
| `form.show_errors` | `:show-error="false"` en el campo |
| `form.select.search_threshold` | La prop `searchable` |
| `form.repeater.reorderable`, `ui.order-list.reorderable` | Las props `reorderable` |
| `datatable.export.enabled` y `formats` | Las props `exporter` y `export-formats` |
| `form.editor.debounce` de 400 | De 0: no hay petición en cada tecla |

## Tema

Documentos: [Tema claro y oscuro](theme/theme.md), [Movimiento](theme/motion.md) y [Tokens de diseño](theme/design-tokens.md). Los tokens son los mismos, y tu CSS vale.

| Con Livewire | Con Vue |
|---|---|
| `@koreThemeScript` | El guion de [Sin parpadeo](theme/theme.md#sin-parpadeo), con su `nonce` |
| `$store.koreTheme` | `useTheme()`, con `mode`, `resolved`, `isDark` y `setMode()` |
| `isLight`, `isSystem` | `!tema.isDark`, `tema.mode === 'system'` |
| `theme.default`, que no se lee | Sí se lee |
| `x-show` con `kore-pop`, `kore-fade`… | `v-show` |

El tema se recuerda en la misma clave, `kore-theme`, y además en la cookie `kore_theme`.

## KoreInput

Documento: [KoreInput](form/input.md).

| Con Livewire | Con Vue |
|---|---|
| `wire:model.live.debounce.300ms` | `:debounce="300"`. Con Intro y al salir del campo no espera |
| `wire:loading` junto al campo | `:loading="buscando"` |
| El `id` sale del `name` | Se genera siempre, así que dos formularios pueden repetir nombres de campo. Para uno fijo, `id` |
| `clearable` también en un campo de solo lectura | En solo lectura no sale |
| Prefijo y sufijo, solo texto | También los slots `prefix`, `suffix`, `end` y `below` |

Además, `counter` enseña un contador, pulsar el prefijo o el sufijo enfoca el campo, y en táctil el texto mide 16 px para que Safari no amplíe la página.

## KoreTable

Documento: [KoreTable y KorePagination](ui/table.md).

| Con Livewire | Con Vue |
|---|---|
| `:rows="$clientes->items()" :paginator="$clientes"` | `:paginator="clientes"`: las filas salen de él |
| `<x-slot:cell-user-name>`, igual en todas las filas | `#cell-user.name="{ row, value }"`, con la fila |
| `table.header`, `table.row`, `table.cell` y `table.empty` sueltos | Los slots `cell-<key>`, `header-<key>` y `empty`. No hay subcomponentes |
| `table.pagination` | `KorePagination` |
| `:responsive="false"` | No existe: el desplazamiento a los lados está siempre |
| `datatable.density`, para las dos tablas | `ui.table.density` para esta y `datatable.density` para `KoreDataTable` |

Además, las cabeceras ordenan con `v-model:sort`, las columnas tienen `format`, `width`, `wrap` y `class`, y la cabecera se queda fija con `sticky-header`.

## KoreDataTable

Documento: [KoreDataTable](data/datatable.md).

No hay una clase PHP que haga las consultas. Las hace tu servidor con los parámetros de la dirección, y las columnas y los filtros se escriben en TypeScript.

| Con Livewire | Con Vue |
|---|---|
| `Column::make('Nombre', 'name')->sortable()` | `{ key: 'name', label: 'Nombre', sortable: true }` |
| `sortableAs('campo')` | `sortKey: 'campo'` |
| `BooleanColumn`, `BadgeColumn`… | `type: 'boolean'`, `type: 'badge'`… |
| `NumberColumn::make(…)->money('USD', 'en_US')` | `type: 'number', currency: 'USD', locale: 'en-US'` |
| `->sum('Total')` | `aggregate: 'sum', aggregateLabel: 'Total'`. Con el servidor, `:aggregates` |
| `->editableRules([…])` | `editable: { validate }` y la validación de tu servidor |
| `html()` y vistas inyectadas | Los slots `cell-<key>` y los de la barra |
| `FilterPreset::make(…)` | `presets` |
| `BulkAction` y su método | `bulkActions`, con `run` |
| `query_string` en la configuración | `useTableVisit()`: el estado va siempre en la dirección |
| `$tableName` | `useTableVisit({ name })` |
| `pagination_type` | El paginador que mandes: `paginate`, `simple_paginate` o `cursor_paginate` |
| `responsive_mode`, `responsive_breakpoint` | `responsive`, `breakpoint` |
| `export.max_rows` | `exportMaxRows`, para el CSV del navegador |

Los parámetros cambian de forma: `?sort[name]=asc` es `?sort=name`, y `?filter[city]=Madrid`, `?city=Madrid`.

- Las vistas guardadas van en el navegador, con `state-key`, y no en la sesión. Para tenerlas en tu base de datos, `v-model:views`.
- Los formatos que no son CSV los hace tu servidor, con una función en `exporter`.
- Se copia con el botón de la celda, no pulsando el texto.
- Con las filas en el navegador, «Usuario 6» va antes que «Usuario 521». Una base de datos los pone al revés.
- También funciona sin servidor, con una lista en `rows`, y tiene detalle por fila.

## KoreKanban

Documento: [KoreKanban](ui/kanban.md).

No hay una clase que extender ni un método que el tablero llame: las tarjetas están en `v-model:cards` y se guardan con `action`.

| Con Livewire | Con Vue |
|---|---|
| `handler="moveCard"` y `persistMove()` | `action`, que recibe `{ card, column, position, fromColumn, fromPosition }` |
| La tarjeta vuelve a su sitio si `cards()` no la cambia | Vuelve si `action` falla |
| Sobrescribir la vista de la tarjeta | El slot `card` |
| `group` | No hay: dos tableros no se pasan tarjetas |
| `animation` | La animación es la de la librería; `:animated="false"` la quita |
| `kanban.column_width` | `ui.kanban.columnWidth`, o la prop `column-width` |

Son nuevos `max`, `canMove`, las columnas apagadas, los slots `column`, `empty` y `footer`, y mover con el teclado.

## KoreModal

Documento: [KoreModal](overlay/modal.md).

Un modal es un componente de la plantilla, o cualquier componente abierto con `useModal()`. No hay clase que extender ni gestor.

| Con Livewire | Con Vue |
|---|---|
| `$this->dispatch('kore:open', name: 'editar', arguments: [...])` | `modal.open(Componente, { … })`, o `v-model:open` |
| Los métodos estáticos (`overlayType()`, `overlaySize()`…) y `overlayAttributes` | Las props de `KoreModal`, o el tercer argumento de `open()` |
| `<livewire:kore-overlay-manager />` | `<KoreModals />`, solo para `useModal()` |
| `close()` | Emitir `close`, con el resultado |
| `closeWith([...])` | El resultado de `await modal.open(…)` |
| `closeAll()` | `modal.closeAll()` |
| `skipBack(2)` | Cerrar cada uno al recibir el resultado del siguiente |
| `escapeClosesAll()`, activo de fábrica | No existe: Escape cierra solo el de arriba |
| `kore:before-close` | `beforeClose`, que admite promesas y recibe el motivo |
| `destroysOnClose()`, `false` | `destroyOnClose`, `true` |
| Tipo `confirm` | [KoreConfirm](feedback/confirm.md) |
| `overlay.defaults` | Solo `overlay.size`; `type` y `position` van en cada modal |

- Un modal sobre otro no oculta al de debajo.
- La cabecera, el pie, el botón de cerrar y los márgenes van incluidos.
- El foco y el scroll se devuelven al empezar a cerrar, no al acabar la animación.
- El contenedor no lleva `aria-live`, que repetía todo el contenido.
- Son nuevos `persistent`, `loading`, `initialFocus`, `returnFocus`, `snapPoints` y los eventos `opened` y `closed`.

## KoreToaster

Documento: [KoreToaster](feedback/toast.md).

| Con Livewire | Con Vue |
|---|---|
| `Toast::success('Guardado')->send()` | `toast.success('Guardado')`, con `useToast()` |
| `->viaSession()` | El flash de Inertia y `useKoreFlash()`: ver [Avisos desde el servidor](feedback/inertia-flash.md) |
| `->action('Deshacer', 'metodo')` | `action: { label: 'Deshacer', onClick }`. Son funciones, no métodos del servidor |
| `->hook('close', 'metodo')` | `onClose`, con el motivo |
| `->resolve($id)` | `toast.promise()` o `toast.update()` |
| `spacing`, `z_index` | No existen |

- `dismissible: false` con `timeout` sí caduca. Con Livewire se quedaba fijo.
- `success`, `info` y `default` usan `toast.timeout`.
- El agrupado tiene en cuenta la posición, y el título ocupa hasta dos líneas.
- Con movimiento reducido el aviso no se cierra al instante: el tiempo no depende de la barra.
- Desde el servidor solo llegan `type`, `title`, `description` y `timeout`.
- Son nuevos `undo()`, `key`, `stacked`, el contenido propio y las acciones que devuelven una promesa.

## KoreConfirm

Documento: [KoreConfirm](feedback/confirm.md).

| Con Livewire | Con Vue |
|---|---|
| `Confirm::make('¿Borrar?')->send()` | `await confirmar('¿Borrar?')`, con `useConfirm()` |
| `->onConfirm('metodo')` | El código que va después del `await`, o `onConfirm` |
| `->onCancel('metodo')` | La respuesta es `false` |
| Tipo `error` | `destructive` |

- En `warning` y `destructive` el foco empieza en Cancelar.
- Son nuevos `requireText`, el tipo `success`, `icon`, `size` por pregunta, el slot y la espera con error de `onConfirm`.

## KoreShell

Documento: [KoreShell](shell/shell.md).

| Con Livewire | Con Vue |
|---|---|
| `navigate`, `route`, `route-params` | `href` con la dirección. Navega el `link` de `createKoreUi()` |
| `match="usuarios.*"`, por nombre de ruta | `match="/usuarios*"`, por dirección |
| `badge-color="danger"` | `badge-color="destructive"` |
| `:smart="false"` en una entrada | `:active="false"` |
| `$store.koreSidebar` | `useSidebar()` |

- La barra no se vuelve a montar al navegar si está en un layout persistente.
- Son nuevos el menú como datos, `v-model:collapsed`, `v-model:opened`, y `match` con expresiones regulares y funciones.

## KoreSpotlight

Documento: [KoreSpotlight](shell/spotlight.md).

| Con Livewire | Con Vue |
|---|---|
| Una clase que extiende `SpotlightProvider` | Una lista en `items`, o `useSpotlightItems()` en cada página |
| `SpotlightItem::make('Pedidos')->url('/pedidos')` | `{ name: 'Pedidos', href: '/pedidos' }` |
| `->dispatch(…)`, `->action('metodo')` | `action`, una función |
| `->when(…)`, `->gate(…)` | Filtrar la lista. `hidden` sigue siendo «solo al buscar» |
| `->dependency(SpotlightDependency::select(…))` | `steps` |
| `SpotlightDependency::search(…, 'POST')` | Una función en `search` |
| `z_index` | No existe: el orden de las capas se lleva solo |

Son nuevos `useSpotlightItems()`, `validate` en los pasos de texto y los eventos.

## Gráficos

Documento: [KoreChart](chart/chart.md), con uno por marca.

| Con Livewire | Con Vue |
|---|---|
| `<x-kore::chart.bar y="total" />` | `<KoreChartBar y="total" />` |
| `<x-kore::chart.legend />` y `<x-kore::chart.tooltip />` | Lo mismo, o las props `legend` y `tooltip` del gráfico |
| `<x-kore::chart.axis-y format="currency" />` | Lo mismo, o la prop `format` del gráfico |
| La moneda es el euro | La de `form.number`, que de fábrica es `USD`. Se cambia en `chart.currency` |
| `chart.format`, con los separadores a mano | Los de cada idioma: `chart.locale`, unas opciones de `Intl.NumberFormat` o una función |
| `compact` escribe `12k` | Lo escribe como cada idioma: `12 mil` en español y `12K` en inglés |
| `call` en los datos en directo, con un método del componente | `load`, con una función |
| `wire:model` en la ventana del zoom | No hace falta: el zoom ocurre en el navegador. `v-model:window` es para leerla o compartirla |
| `chart.donut_highlight`, `chart.funnel_highlight` | `chart.highlight`, para los dos |
| `max-gap` como número, en segundos | Como número, en milisegundos. Con unidad es igual: `2d` |
| Una excepción si se mezcla un donut con una línea, si un color está mal escrito o con una novena serie | Un aviso en la consola, y se pinta lo que se puede |

- La geometría se calcula en TypeScript y no en PHP: en el servidor con SSR y en el navegador. El resultado es el mismo.
- Un gráfico tumbado también tiene tooltip.
- Con todas las series apagadas quedan los ejes, y no el mensaje de sin datos.
- Un donut junta en «Otros» lo que pasa de `max` porciones.
- Son nuevos `KoreChartScatter`, `KoreChartReference`, la prop `marks`, `@select`, los gráficos sincronizados con `v-model:active`, el teclado y la rueda.

## KoreCalendar

Documento: [KoreCalendar](https://github.com/koreui/kore-calendar-vue/blob/main/docs/kore-calendar.md).

El motor es el crate `kore-calendar-core` en lugar de PHP, y no hay una clase que extender: los eventos se mandan en la página y los cambios llegan a una ruta.

| Con Livewire | Con Vue |
|---|---|
| `config/kore-calendar.php` | `createKoreCalendar({ … })`, sin grupos: `time.slot_min_time` es `slotMinTime` |
| `slot-duration="30m"` | `:slot-minutes="30"`. Todas las duraciones van en minutos |
| `default_timed_duration`, `default_all_day_duration` | `defaultMinutes`, `defaultAllDayDays` |
| `fixed_week_count` | `fixedWeeks` |
| `week_numbers` `'locale'` | `'january'` |
| `timeline.slots` | `timelineSlotMinutes` |
| `max_stack` sin límite de fábrica | `maxStack: 'auto'`: los que se puedan leer. `null` quita el límite |
| `formats` de `isoFormat` | Opciones de `Intl.DateTimeFormat` |
| `->editable()`, `selectable` | `rules.editable`, `rules.creatable` |
| `event_overlap`, `select_overlap` | `rules.overlap`, `rules.createOverlap` |
| `event_constraint`, `select_constraint` | `rules.withinHours`, `rules.createWithinHours` |
| `snap`, `all_day_maintain_duration` | `rules.snapMinutes`, `rules.keepDuration` |
| `valid_range` | `rules.validFrom`, `rules.validUntil` |
| `onEventClick()` | `@event-click` |
| `date-param`, `view-param` | `useCalendarVisit({ dateParam, viewParam })` |

El cronograma pinta solo las filas que se ven sin pedir nada al servidor, así que no hay `window`.

## KoreCheckbox y KoreCheckboxGroup

Documento: [KoreCheckbox](form/checkbox.md).

- El grupo, `readonly`, `true-value` y `false-value`, las listas en el `v-model` y las etiquetas con contenido propio son nuevos. Con error, la descripción se sigue leyendo.
- La etiqueta queda centrada con la casilla y las filas miden unos 4 px menos.
- Pulsar la descripción también la marca, menos en sus enlaces.

## KoreColorPicker

Documento: [KoreColorPicker](form/color-picker.md).

- Los colores pueden tener nombre, y hay selector del sistema con cuentagotas. Su color se aplica al cerrarlo, sin pulsar «Aplicar».
- Las flechas recorren la paleta, e `inline` se puede limpiar.

## KoreDatepicker

Documento: [KoreDatepicker](form/datepicker.md).

- Nuevo: `unit` para meses y años, `min-days` y `max-days`, `disabled-dates` como función, límites con hora, `initial-date`, `format`, los slots `day` y `footer`, y `helpers` con una lista propia.
- En un rango con hora hay una hora para cada extremo.
- Al escribir se sigue el orden de fecha del idioma, no solo día/mes/año. `5/3/26` es 2026.
- El panel no se sale de la pantalla: si no cabe encima ni debajo, tapa el campo.
- Con dos meses no se pintan los días de relleno, y los de otros meses van en gris pleno.
- El `locale` es fijo y no el del navegador: el servidor no lo conoce y el SSR pintaría otro texto. «Hoy» se marca al montar.
- La fecha con hora se escribe como la da `Intl`: «15 de diciembre de 2026, 13:01».
- Un rango o varias fechas se envían como `nombre[]`, no separadas por comas.

## KoreEditor

Documento: [KoreEditor](form/editor.md).

| Con Livewire | Con Vue |
|---|---|
| `markdown` | `format="markdown"` |
| `upload-property` y `upload-method` | La función `upload` |
| `upload-mimes`, `upload-max-size` en KB | `accept`, `max-size` en MB |
| Evento `kore-editor-input` | El `v-model` |
| `debounce` de 400 ms | `0` de fábrica |
| `HtmlSanitizer` y el cast `SanitizedHtml` | Sanea tu servidor, o publica con `KoreProse` |

- Además: `formats`, código en línea, listas con niveles, texto justificado, botones propios y `v-model:uploading`.
- `ejemplo.com` y `ana@ejemplo.com` se completan solos al enlazar. Las listas de Word se pegan como listas.
- Los bloques, el pegado y deshacer no usan los comandos del navegador.

## KoreFloatLabel

Documento: [KoreFloatLabel](form/float-label.md).

- No hace falta `placeholder=" "`.
- La etiqueta sube también cuando el valor cambia desde fuera, se coloca a la derecha del icono y no se descentra con una ayuda o un error debajo.

## KoreInputOtp

Documento: [KoreInputOtp](form/input-otp.md).

- Es un solo `<input>` con las casillas dibujadas, no uno por casilla: el código que propone el móvil entra entero y un lector de pantalla anuncia un campo.
- Además: `uppercase`, varios separadores, el evento `complete` y `clear()`.

## KoreKeyValue

Documento: [KoreKeyValue](form/key-value.md).

- Además: `format="list"`, pegar varios pares, `suggestions` y reordenar con el teclado.
- Avisa al salir de una fila si la clave está repetida o falta, en lugar de quedarse con la última sin decirlo.

## KoreMaskable

Documento: [KoreMaskable](form/maskable.md).

- Además: `tokens`, literales con `\` y el evento `complete`.
- Escribir o borrar en medio no manda el cursor al final.
- Si la máscara solo admite cifras, el móvil saca el teclado numérico.

## KoreNumber

Documento: [KoreNumber](form/number.md).

- El campo es siempre de texto con `role="spinbutton"`, no `type="number"`: ese no deja escribir la coma en todos los navegadores y cambia con la rueda.
- `prefix`, `suffix`, `locale` y `grouping` funcionan también sin moneda. Además, `block`.
- Los decimales salen de la moneda, y al salir se corrige al límite también fuera del modo moneda.

## KorePassword

Documento: [KorePassword](form/password.md).

- Además: reglas propias, `level` y `valid` desde una `ref`, y aviso de Bloq Mayús.
- `autocomplete` es `new-password` con medidor.
- «ñ» y «Á» cuentan como letras, no como símbolos. El tercer nivel es azul y no amarillo.

## KoreRadio y KoreRadioGroup

Documento: [KoreRadioGroup](form/radio.md).

| Con Livewire | Con Vue |
|---|---|
| `wire:model` en cada radio | `v-model` en el grupo |
| Los radios escritos a mano | También `options`, con los formatos del select |

Además hay tarjetas (`variant="card"`), `readonly` y slots con la opción original. La etiqueta queda centrada con el botón, las filas miden unos 4 px menos y pulsar la descripción también elige.

## KoreRange

Documento: [KoreRange](form/range.md).

- Hay `minDistance`, `marks`, `format` y `readonly`, y con dos asas pulsar la barra trae la más cercana.
- Sin valor, el asa empieza en el mínimo. En el original, a la mitad, sin que el campo tenga ese valor.
- Con `range`, un formulario envía `name[]` en lugar de un texto JSON.

## KoreRating

Documento: [KoreRating](form/rating.md).

- Hay `icon`, `labels` y slot, y las teclas numéricas ponen la nota.
- En solo lectura, una media de 4,3 se dibuja como 4,3.
- Al quitar la nota vuelve el vacío del principio, `null` o `0`; con Livewire es `0`.

## KoreRepeater

Documento: [KoreRepeater](form/repeater.md).

| Con Livewire | Con Vue |
|---|---|
| `wire:model` | `v-model` |
| `default` | `defaultRows` |
| Filas solo con `<input>` y `<select>` | Cualquier campo, con `component` o el slot `row` |
| `number` guarda una cadena | `number` guarda un número |
| `kore-ui.form.repeater` | `createKoreUi({ form: { repeater } })` |

Además, los errores de cada campo salen en su fila, se pueden copiar filas, se reordena con el teclado y con el dedo, y no hace falta `repeater.item`.

## KoreSelect

Documento: [KoreSelect](form/select.md).

| Con Livewire | Con Vue |
|---|---|
| Una lista simple da como valor su posición (`0`, `1`…) | El valor es el propio elemento |
| El valor vuelve como cadena | Conserva su tipo. Para encontrar la opción se compara como cadena: `'7'` encuentra a `7` |
| `async` necesita `searchable` | `async` activa la búsqueda |
| `grouped` solo con `native` | También en el desplegable propio, con búsqueda y teclado |
| Múltiple sin Livewire: texto JSON | Un campo oculto por valor, `name[]` |

- Con `native`, sin `placeholder` y sin valor, sale vacío. El navegador enseñaría la primera opción, que el `v-model` no tiene.
- Novedades: búsqueda al teclear sin buscador, slots, tipos deducidos de las opciones, opciones deshabilitadas, lista virtual, `selectAll`, `maxChips`, `filter`, `async` como función y por páginas, `creatable` asíncrono, opción de valor `null` y `open()`, `close()` y `focus()`.
- Defectos del original que aquí no están: los botones de quitar iban dentro del botón que abre el panel; el control no era un `combobox` ni decía la opción resaltada; «Sin resultados» no se anunciaba; las imágenes no tenían `alt`; el foco se perdía al elegir desde el buscador; pulsar la etiqueta abría el panel; un select deshabilitado se enviaba; en remoto se volvía a filtrar lo que devolvía el servidor y lo elegido perdía su nombre; y con 10.000 opciones tardaba más de un segundo en abrir.

## KoreTagInput

Documento: [KoreTagInput](form/tag-input.md).

- Hay `suggestions`, `transform`, `validate`, varios separadores, eventos y slot.
- Se explica por qué no se ha añadido una etiqueta, y el separador funciona en los teclados de Android.
- Un formulario envía `name[]` en lugar de un texto JSON.

## KoreTextarea

Documento: [KoreTextarea](form/textarea.md).

- El contenido inicial no va entre las etiquetas, sino en el `v-model`.
- Hay `maxRows`, `counter` sin límite y `debounce`.
- `autoResize` no mide con JavaScript: el campo llega del servidor ya con su tamaño.
- Un lector de pantalla oye el contador como «12 de 280 caracteres».
- Sin `autoResize` solo se estira a lo alto; a lo ancho se salía de la página.

## KoreTimePicker

Documento: [KoreTimePicker](form/time-picker.md).

- Hay `minTime`, `maxTime`, `defaultTime`, `now` y `manualInput`, y las cifras se pueden teclear.
- Con el campo vacío, la primera pulsación pone `defaultTime` en vez de sumar sobre las 00:00.
- Las cifras vacías se ven como `--`, no como `00`.

## KoreToggle

Documento: [KoreToggle](form/toggle.md).

- Hay `beforeChange`, `loading`, iconos, `readonly`, `trueValue` y `falseValue`, borde de error y etiquetas con contenido propio.
- Pulsar la descripción también lo cambia, menos en sus enlaces.
- El botón queda centrado en la pista; en el original le faltan 2 px por abajo y por la derecha.

## KoreUpload

Documento: [KoreUpload](form/upload.md).

| Con Livewire | Con Vue |
|---|---|
| `wire:model` sube con Livewire | `v-model` con los `File`, o `upload` |
| `staticFiles` | `existing` |
| `deleteMethod` | `removeExisting` |
| `deletable` apagado de fábrica | Encendido: con `v-model`, quitar no necesita nada en el servidor |
| `form.upload.delete_method` | No hay |

Además hay `validate`, `existing` junto a archivos nuevos, `parallel`, `v-model:uploading` y slots. Quitar un archivo cancela su subida, y los reintentos no repiten un rechazo del servidor.

## KoreLoading y KorePageLoading

Documentos: [KoreLoading](ui/loading.md) y [KorePageLoading](ui/page-loading.md).

| Con Livewire | Con Vue |
|---|---|
| `wire:loading` sobre `<x-kore::loading>` | `v-if="cargando"` |
| `$dispatch('kore-page-loading', { text })` | `usePageLoading().open(texto)` |
| `$dispatch('kore-page-loading-close')` | `usePageLoading().close()` |

`during()` es nuevo. Con `overlay`, el velo sigue las esquinas de su contenedor y hay 8 px más entre el giro y el texto. En `KorePageLoading`, el conjunto queda centrado: en kore-ui el texto sale 16 px más arriba.

## KoreTransfer

Documento: [KoreTransfer](form/transfer.md).

Son nuevos marcar todos, el doble clic, el teclado de las listas, las opciones deshabilitadas, el slot `item` y que en el móvil una lista quede encima de la otra. Sin `v-model` no hay campo oculto con JSON: con `name` se envía `nombre[]`.

## KoreProgress

Documento: [KoreProgress y KoreProgressCircle](ui/progress.md).

`<x-kore::progress.circle>` es `<KoreProgressCircle>`. Son nuevos `format`, el slot del círculo y, en el círculo, `max`, `label` e `indeterminate`.

## KoreProse

Documento: [KoreProse](ui/prose.md).

Son nuevos `formats`, `as` y las funciones `sanitizeHtml`, `markdownToHtml` y `htmlToMarkdown`. El conversor de markdown cubre además las listas anidadas. No hace falta `KoreUi\Editor\HtmlSanitizer`: sanea el componente.

## KoreSkeleton

Documento: [KoreSkeleton](ui/skeleton.md).

Los `<x-kore::skeleton.card>` y demás son `<KoreSkeletonCard>`. `animation` no admite `true` ni `false`. Sueltas, la tarjeta sale con borde y sombra salvo que el aspecto general diga otra cosa. `KoreSkeletonTable` no tiene `responsive`, `density="comfortable"` es `relaxed`, como en [KoreTable](ui/table.md), y sale de `ui.table.density`.

## KoreSortable

Documento: [KoreSortable](ui/sortable.md).

No hay `mode` ni `handler`: el orden está en el `v-model` y se guarda desde `moved`. El elemento es un slot, no `sortable.item`. La animación no tiene duración configurable. `accepts`, el teclado y el slot `empty` son nuevos.

## KoreSpeedDial

Documento: [KoreSpeedDial](ui/speed-dial.md).

`wireClick` es `onClick`, y el icono es un componente o un nombre registrado. Son nuevos `labels`, `v-model:open`, `disabled`, el `target`, `color` y `disabled` de cada acción, y los colores `success`, `warning` e `info`.

## KoreSplitter

Documento: [KoreSplitter](ui/splitter.md).

`stateKey` usa la misma clave de `localStorage`. Son nuevos `v-model:sizes`, `resized`, `collapsible`, `disabled`, el doble clic, las teclas Inicio, Fin, Intro y Mayús, y los paneles que entran y salen con `v-if`.

## KoreStats

Documento: [KoreStats](ui/stats.md).

La cifra se escribe con `form.number.locale`, no con el idioma del navegador. `trend` `up` y `down` sí pintan la variación, y el slot sale también en `compact`. Sin animación, la cifra conserva su formato. Son nuevos `format`, `change`, `invertTrend` y la animación al cambiar el valor.

## KoreStepper

Documento: [KoreStepper](ui/stepper.md).

| Con Livewire | Con Vue |
|---|---|
| `selected="pago"` | `v-model` con `ref('pago')` |
| `wire:model="paso"` | `v-model="paso"`, en los dos sentidos |
| `x-on:click="next()"`, `isFirst()` | `@click="next"`, `isFirst`, del slot `navigation` |

Son nuevos `beforeChange`, `lazy`, los estados `complete` y `pending`, y que «Siguiente» salte los pasos deshabilitados.

## KoreTab

Documento: [KoreTab](ui/tab.md).

| Con Livewire | Con Vue |
|---|---|
| `selected="perfil"` | `v-model` con `ref('perfil')` |
| `wire:model="pestana"` | `v-model="pestana"`, en los dos sentidos |
| `scrollable` | No existe: la lista se desplaza siempre que no cabe |
| `lazy` | `lazy="unmount"`; `lazy` a secas conserva el panel |

Son nuevos `beforeClose`, `@close`, `activation`, `block` y los slots `label`, `actions` y `empty`.

## KoreTimeline

Documento: [KoreTimeline](ui/timeline.md).

El `color` del contenedor sí cambia los marcadores. Son nuevos `items` y el slot `item`.

## KoreToolbar

Documento: [KoreToolbar](ui/toolbar.md).

Con `role="toolbar"` las flechas, Inicio y Fin recorren los controles. Es nuevo `wrap`.

## KoreTooltip

Documento: [KoreTooltip](ui/tooltip.md).

Las mismas props. Es nuevo que en pantalla táctil salga al mantener el dedo.

## KoreTree

Documento: [KoreTree](ui/tree.md).

| Con Livewire | Con Vue |
|---|---|
| `expandedKeys` | `v-model:expanded` |
| `selectedKeys` | `v-model:selected` |
| Evento `tree-selection-change` | `@update:selected` |

El filtro abre las ramas con resultados. Los nodos pueden cambiar sin recargar y puede haber varios árboles en el mismo contenedor. Son nuevos `cascade`, `loadChildren`, `expandOnClick`, `nodeKey`, `nodeLabel`, `nodeChildren`, `disabled` e `icon` en un nodo, los slots `node` y `empty`, y los métodos.

## KoreAccordion

Documento: [KoreAccordion](ui/accordion.md).

| Con Livewire | Con Vue |
|---|---|
| `<x-kore::accordion.item>` | `<KoreAccordionItem>` |
| `wire:model` en un solo sentido, como cadena JSON | `v-model` en los dos sentidos, con el `id` o un array |

Además, los títulos son encabezados, el contenido puede ser `lazy` y lo cerrado queda fuera del tabulador. El panel mide 4 px más: es lo que necesita el anillo de foco de su primera línea para no cortarse.

## KoreAlert

Documento: [KoreAlert](ui/alert.md).

| Con Livewire | Con Vue |
|---|---|
| El slot `iconSlot` | El slot `icon` |
| Una alerta cerrada no se puede reabrir | `v-model:open` |

Además, `timeout` espera mientras se tenga el ratón encima o el foco dentro, y el slot `action` recibe `close`.

## KoreAvatar

Documento: [KoreAvatar](ui/avatar.md).

| Con Livewire | Con Vue |
|---|---|
| El `size` del grupo solo decide el solapamiento | Es también el de sus avatares |
| El slot `overflow` para el recuento | `items`, `max` y `total` lo calculan; el slot sigue estando |

Además, `alt` y `color`, y una imagen que no carga deja paso a las iniciales.

## KoreBadge

Documento: [KoreBadge](ui/badge.md).

| Con Livewire | Con Vue |
|---|---|
| `label` se ignora con `dot` | `label` es su nombre para lectores de pantalla |

Además, `max` escribe `99+`.

## KoreBoolean

Documento: [KoreBoolean](ui/boolean.md).

| Con Livewire | Con Vue |
|---|---|
| `value` es `false` si no se pasa | `value` es obligatorio, y `null` es «sin valor» |

Además, `showLabel` escribe el texto al lado.

## KoreBreadcrumbs

Documento: [KoreBreadcrumbs](ui/breadcrumbs.md).

| Con Livewire | Con Vue |
|---|---|
| `Kore::breadcrumbs()->for(...)` en PHP, por nombre de ruta | Las migas llegan como datos en `items`: desde el servidor o calculadas en el layout |
| `separator="icon:slash"` | `:separator="Slash"` |
| `'url' => …` | `href`, o `url` |
| `tooltip` necesita una directiva tuya | Es un `KoreTooltip` |

Además, el botón de los puntos mide 24 px (en kore-ui, 20) y hay slot `item`.

## KoreButton y KoreButtonGroup

Documentos: [KoreButton](ui/button.md) y [KoreButtonGroup](ui/button-group.md).

| Con Livewire | Con Vue |
|---|---|
| `wire:navigate` | `href`, con `createKoreUi({ link: Link })` |
| `wire:loading` | `:loading`, o `action` con una promesa |
| La variante `link` pinta `success`, `warning` e `info` como `primary` | Tiene los seis colores |
| `aria-label` en `button-group` | `label` |

Además, `as`, los slots de icono y `orientation="vertical"`. Un enlace deshabilitado o en carga tampoco navega con el teclado.

## KoreCard

Documento: [KoreCard](ui/card.md).

| Con Livewire | Con Vue |
|---|---|
| `collapsed` | `:open="false"`, o `v-model:open` |
| `href` envuelve toda la tarjeta en un `<a>` | El enlace es el título, estirado: `action` y `footer` pueden llevar botones |

Además, `titleAs` e `imageAlt`.

## KoreCarousel

Documento: [KoreCarousel](ui/carousel.md).

| Con Livewire | Con Vue |
|---|---|
| `<x-kore::carousel.slide>` | `<KoreCarouselSlide>` |
| Con `loop` en `false`, las flechas se ocultan en los extremos | Quedan apagadas |

Además, `v-model`, `numVisible` por ancho de pantalla, la última página siempre completa y arrastrar desde un control. La zona que se pulsa de cada punto es mayor que el punto, así que quedan algo más separados.

## KoreChip

Documento: [KoreChip](ui/chip.md).

| Con Livewire | Con Vue |
|---|---|
| El evento `chip-removed` | `@remove` |

Además, `selectable`, `v-model:open`, quitar con el teclado y el paso del foco.

## KoreClipboard

Documento: [KoreClipboard](ui/clipboard.md). Además, `text` como función, `size`, el evento `failed` y el slot.

## KoreDescriptions

Documento: [KoreDescriptions](ui/descriptions.md). Además, `true` y `false` se escriben «Sí» y «No», `emptyText` y los slots `item-<key>` sustituyen al `html` de los datos, y las etiquetas quedan alineadas aunque un dato ocupe varias columnas.

## KoreDivider

Documento: [KoreDivider](ui/divider.md). `align="left"` deja el texto a la izquierda y `right` a la derecha; con Livewire salen al revés.

## KoreDropdown

Documento: [KoreDropdown](ui/dropdown.md). Además, `label` sin slot, `v-model:open`, opciones marcables, `color`, `shortcut`, búsqueda por letras, Inicio y Fin. `width="auto"` no recorta las opciones al ancho del botón, y elegir un enlace también cierra el menú.

## KorePopover

Documento: [KorePopover](ui/popover.md). No existe en kore-ui.

## KoreIcon

Documento: [KoreIcon](ui/icon.md).

Con Livewire basta el nombre porque los iconos están en el servidor. Aquí un nombre suelto obligaría a enviar todo Lucide al navegador: se pasa el componente, o se registra. Por eso no hay `raw` ni `ui.icon.prefix`.

## KoreKbd

Documento: [KoreKbd](ui/kbd.md). Además, `keys` y `variant`.
