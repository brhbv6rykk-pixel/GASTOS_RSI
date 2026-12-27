# Mis gastos

App web para registrar gastos con la foto del ticket, en iPhone y Android. Funciona sin conexión.

**Dirección:** https://brhbv6rykk-pixel.github.io/GASTOS_RSI/

## Este repositorio es público

Aquí solo va el programa. Los gastos, las fotos, los clientes y la clave del OCR están en el móvil. No subas aquí nada de eso.

Solo hay dos conexiones externas. La lectura de tickets con [OCR.space](https://ocr.space/privacypolicy) (motor 2, servidores en la UE), si se pone una clave; sin clave o sin conexión lee el propio móvil. Y la tabla de cambios oficiales del BCE, de [Frankfurter](https://frankfurter.dev), cuando un ticket va en otra moneda; no se envía ningún dato del gasto. La política de seguridad de `index.html` bloquea las demás.

## Publicarla

1. **Settings > Pages**.
2. En **Source**, **Deploy from a branch**.
3. En **Branch**, `main` y `/ (root)`. Pulsa **Save**.

A los pocos minutos está en la dirección de arriba.

## Instalarla

- **iPhone:** abre la dirección en Safari, **Compartir > Añadir a pantalla de inicio**.
- **Android:** abre la dirección en Chrome, menú **⋮ > Instalar aplicación**.

Después, ábrela siempre desde el icono.

## Carpeta en el móvil

```
Mis gastos/
  CLIENTES.xlsx      «Código de cliente», «Nombre de búsqueda»…
  POTENCIALES.xlsx   «Cliente Potencial» (referencia), «Nombre»…
  AAAA-MM/    fotos del mes
  Hojas/      un archivo por hoja: «Diciembre 2026 Nacional.json», «… Internacional» o el país
  Informes/   Excel y PDF (en Android se guardan solos)
```

Un gasto sin recibo se crea con «Ticket manual» y la marca «Gasto sin recibo» (o el botón «Sin recibo» de la lista): la app no pide su foto.

En Android la app guarda sola en la carpeta. En iPhone se guarda a mano, con el botón «Guardar» de cada hoja, porque Safari no deja que una web escriba en ella; si una hoja lleva 7 días con cambios sin guardar, la app avisa. Las fotos y hojas borradas no se quitan de la carpeta. Los `gastos_AAAA-MM.json` de versiones anteriores se siguen leyendo. Con un atajo de la app Atajos que guarde siempre en «Mis gastos», no pregunta la carpeta; en ese caso los archivos quedan juntos, ordenados por fecha en el nombre.

## Cambiar la app

La versión va como `1.0.xx` y pasa a `1.1.xx` cuando lo decida Eder. Súbela con cada cambio en `APP_VERSION` (`app.js`) y en `VERSION` (`sw.js`), y la de `LIBS` si cambia una librería. Sin eso, los móviles siguen con la versión anterior.

## Moneda extranjera

El total se guarda en euros, junto al importe original, la moneda, el cambio por 100 € y el recargo. Euros = importe / cambio × 100 × (1 + recargo / 100). Si el BCE no publica esa moneda, o no hay conexión, el cambio se escribe a mano.

## Librerías incluidas

Tesseract.js (Apache 2.0), ExcelJS (MIT) y jsPDF (MIT). Letras Inter y Archivo (SIL OFL 1.1).
