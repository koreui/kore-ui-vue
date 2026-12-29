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
