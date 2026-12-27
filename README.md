# Mis gastos

App web para registrar gastos con la foto del ticket, en iPhone y Android. Funciona sin conexión.

**Dirección:** https://brhbv6rykk-pixel.github.io/GASTOS_RSI/

## Este repositorio es público

Aquí solo va el programa. Los gastos, las fotos, los clientes y la clave del OCR están en el móvil. No subas aquí nada de eso.

La única conexión externa es la lectura de tickets con [OCR.space](https://ocr.space/privacypolicy) (motor 2, servidores en la UE), si se pone una clave. Sin clave o sin conexión lee el propio móvil. La política de seguridad de `index.html` bloquea cualquier otra.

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
  AAAA-MM/    fotos del mes y gastos_AAAA-MM.json
  Informes/   Excel y PDF (en Android se guardan solos)
```

En Android la app guarda sola en la carpeta. En iPhone, al guardar, cambiar o borrar un ticket se abre solo el menú de guardar y hay que confirmarlo, porque Safari no deja que una web escriba en ella. Las fotos de tickets borrados no se quitan de la carpeta. Con un atajo de la app Atajos que guarde siempre en «Mis gastos», no pregunta la carpeta; en ese caso los archivos quedan juntos, ordenados por fecha en el nombre.

## Cambiar la app

La versión va como `1.0.xx` y pasa a `1.1.xx` cuando lo decida Eder. Súbela con cada cambio en `APP_VERSION` (`app.js`) y en `VERSION` (`sw.js`), y la de `LIBS` si cambia una librería. Sin eso, los móviles siguen con la versión anterior.

## Librerías incluidas

Tesseract.js (Apache 2.0), ExcelJS (MIT) y jsPDF (MIT). Letras Inter y Archivo (SIL OFL 1.1).
