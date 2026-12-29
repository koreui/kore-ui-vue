# Venir de Livewire

Qué cambia, componente a componente, si ya usas kore-ui o kore-ui/calendar con Livewire. Si empiezas con Vue, no te hace falta.

## En general

- `wire:model` es `v-model`. Las props se escriben igual: `icon-right` o `iconRight`.
- Un icono es un componente (`:icon="Mail"`) o el nombre con el que lo registres en `createKoreUi({ icons })`, no cualquier nombre de Lucide.
- `config/kore-ui.php` es `createKoreUi({ … })`, con las claves en camelCase.
- Los errores no salen de `$errors`: se pasan una vez con `provideKoreErrors()`. Ver [Errores de validación](getting-started.md#errores-de-validación).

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

## KoreCalendar

Documento: [KoreCalendar](https://github.com/koreui/kore-calendar-vue/blob/main/docs/calendar.md).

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
