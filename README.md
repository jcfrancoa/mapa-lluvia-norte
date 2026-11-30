# Mapa de la lluvia en el norte del Perú

Prototipo de sitio estático. No necesita servidor ni base de datos. Todo lo que cambia vive en `data.json`.

## Publicar en GitHub Pages (unos 5 minutos)

1. En GitHub, crea un repositorio nuevo, por ejemplo `mapa-lluvia-norte`. Público.
2. Sube todo el contenido de esta carpeta a la raíz del repositorio (botón «Add file», «Upload files»). Debe verse `index.html` en la raíz.
3. Ve a «Settings», «Pages». En «Build and deployment» elige «Deploy from a branch», rama `main`, carpeta `/ (root)`. Guarda.
4. Espera uno o dos minutos. La dirección será `https://TU-USUARIO.github.io/mapa-lluvia-norte/`.

## Actualizar los datos

Edita `data.json` directo en GitHub (ícono del lápiz), cambia lo necesario y guarda. El sitio se actualiza solo en un minuto.

- `meta.updatedLabel`: la fecha y hora de la última revisión. Cámbiala siempre que edites.
- `places`: cada lugar con su `status` (A, B, C o D), sus `reports` y su `gap` (lo que falta saber).
- `timeline`, `rivers`, `rainTable`: líneas de tiempo, caudales y lluvia.
- `sources`: toda afirmación debe apuntar a una fuente de esta lista.
- `reportes`: los reportes ciudadanos ya revisados. Ver más abajo.

Tipos de reporte (`k`): `of` oficial citado, `pr` prensa, `es` especialista, `au` autoridad local no oficial, `ci` ciudadano sin verificar.

Niveles de evidencia (`status`):

- A: hay una cifra o un reporte de una entidad oficial, citado por prensa.
- B: prensa o autoridades locales reportan daños, sin cifra oficial.
- C: lluvia medida o pronosticada, sin daños puntuales publicados.
- D: sin reportes en las fuentes. Significa sin información, no sin riesgo.

Regla de oro: si una cifra no coincide entre fuentes, se muestran las dos con su fuente. No se promedia ni se elige una.

## Recibir reportes ciudadanos (sin dar tu teléfono)

Los reportes se guardan en un Formulario de Google y llegan a una hoja de cálculo. Quien reporta no ve tu teléfono ni tu correo, y tú no recibes el suyo.

1. En forms.google.com crea un formulario con estas 7 preguntas, en este orden. En las de lista, escribe las opciones exactamente igual que en el sitio.
   - Urbanización o calle (respuesta corta)
   - Distrito (respuesta corta)
   - Qué ves (lista: Calle inundada, Río o quebrada creciendo, Casa con agua adentro, Vía bloqueada, Sin luz o sin agua, Otro)
   - Altura aproximada del agua (lista: No aplica, Hasta el tobillo, Hasta la rodilla, Hasta la cintura, Más arriba)
   - Hora aproximada (respuesta corta)
   - Detalle (párrafo)
   - Enlace a foto o video (respuesta corta)
2. En Configuración del formulario, deja desactivado "Recopilar direcciones de correo" y no exijas iniciar sesión. En Respuestas, vincula una hoja de cálculo.
3. Obtén la dirección de envío: menú de tres puntos, "Obtener enlace prellenado", llena cada pregunta con una palabra de prueba y copia el enlace. Cambia el final `viewform?...` por `formResponse` y pégalo en `FORM_ACTION` de `config.js`.
4. En ese mismo enlace prellenado verás un código `entry.123456789` junto a cada palabra de prueba. Pégalo en `FORM_FIELDS` según la pregunta.
5. Publica los cambios. Prueba enviando un reporte desde el sitio y revisa que aparezca en la hoja.
6. Los reportes llegan como texto y nadie los ve hasta que los revises. Para publicar uno, agrégalo a `reportes` en `data.json` con `text`, y `lat` y `lon` si quieres que aparezca en el mapa. Solo después de confirmarlo con una segunda fuente independiente o una entidad oficial.
7. Nunca publiques nombres, teléfonos ni direcciones de casas.

Límites: Google Forms no avisa si un envío falló, y el sitio no puede leer la respuesta. Por eso el mensaje de "Recibido" confirma que se envió, no que llegó. El campo oculto del formulario frena bots simples, pero no es un filtro de spam completo.

## Mapa base

Usa los mapas públicos de OpenStreetMap. Sirven para un prototipo. Si el sitio se vuelve viral, cambia `TILE_URL` y `TILE_ATTRIB` en `config.js` por un proveedor con plan propio (MapTiler, Stadia u otro). Mantén la atribución.

## Probar en tu computadora

No abras `index.html` con doble clic: el navegador bloquea la lectura de `data.json`. Desde esta carpeta ejecuta:

    python3 -m http.server 8000

y entra a `http://localhost:8000`.

## Qué falta

- Datos en vivo de SENAMHI e INDECI. Hoy todo se carga a mano desde la prensa.
- El caudal del río Piura, que no apareció en las fuentes revisadas.
- Un respaldo del mapa si el proveedor de tiles falla.
