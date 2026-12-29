# Idiomas

Los textos de la librería (botones, mensajes y nombres accesibles) están en español y en inglés. Se elige uno al crear la aplicación, y se puede cambiar cualquier texto o pasar otro idioma completo.

## Elegir el idioma

```ts
app.use(createKoreUi({ locale: 'en' }));
```

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `locale` | `'es' \| 'en' \| KoreMessages` | `es` | `'es'` y `'en'` son los que trae la librería. Un objeto es un paquete propio: ver [Añadir otro idioma](#añadir-otro-idioma) |

No se mira el idioma del navegador: con SSR, el servidor pintaría un texto y el navegador, otro. Si tu aplicación tiene varios, manda el del usuario en las props de la página y pásalo:

```ts
void createInertiaApp({
    withApp(app, { page }) {
        app.use(createKoreUi({ locale: page.props.locale === 'en' ? 'en' : 'es' }));
    },
});
```

Los textos se leen al crear la aplicación, así que para cambiar de idioma hay que recargar la página, con `window.location.reload()`.

## Qué cubre

- Los textos de los componentes, en cinco grupos: `form`, `ui`, `confirm`, `datatable` y `vue`.
- El idioma en el que se escriben números, fechas y gráficos. Sale de `form.number.locale`, que con `locale: 'en'` es `en` y si no, `es`. Los nombres de meses y días los pone el navegador en ese idioma.

Para separar las dos cosas, o para decir el país, escribe el tuyo:

```ts
createKoreUi({
    locale: 'es',
    form: { number: { locale: 'es-MX', currency: 'MXN' } },
});
```

No cubre lo que escribes tú: etiquetas, textos de ayuda y opciones.

## Cambiar un texto

Los que pongas en `messages` sustituyen a los del idioma elegido. Los demás no cambian.

```ts
createKoreUi({
    locale: 'es',
    messages: {
        form: { clear: 'Vaciar' },
    },
});
```

El tipo es `KoreMessages`: el editor completa los nombres. Las palabras con dos puntos, como `:count`, se sustituyen por su valor; consérvalas en tu texto.

## Añadir otro idioma

Un paquete es un objeto con los mismos grupos y las mismas claves que `es` y `en`, que la librería exporta. Parte de uno de ellos y cambia lo que tengas traducido:

```ts
import { createKoreUi, en, type KoreMessages } from '@kore-ui/vue';

const fr: KoreMessages = {
    ...en,
    form: { ...en.form, clear: 'Effacer', no_options: 'Aucun résultat' },
    ui: { ...en.ui, close: 'Fermer' },
    datatable: { ...en.datatable, filters: 'Filtres' },
};

app.use(createKoreUi({
    locale: fr,
    form: { number: { locale: 'fr' } },
}));
```

Con un paquete propio hay que decir también `form.number.locale`: si no, los números y las fechas salen en español.

## El calendario

`@kore-ui/calendar-vue` es un paquete aparte, con sus propios textos en español y en inglés. Sin decirle nada, sigue el idioma de las fechas de aquí, `form.datepicker.locale`: en español con `es` y sus variantes, y en inglés con cualquier otro. Para ponerle uno distinto o cambiar un texto, `createKoreCalendar({ locale, messages })`. Los campos de su formulario son los de esta librería y llevan estos textos.
