# Mejoras app Vacaciones — diseño

Fecha: 2026-12-29 · Estado: pendiente de revisión

## Objetivo

Cuatro mejoras sobre la app actual (HTML/JS vanilla + webhooks n8n + Google Sheets):

1. Mail al admin cuando alguien solicita vacaciones.
2. Mail al empleado cuando el admin aprueba o rechaza.
3. Incompatibilidades por grupos: quienes no pueden coincidir en una semana.
4. Semanas corridas por feriados largos (ej. Carnaval).

## 1. Datos — `js/empleados.js`

- `EMPLEADOS` pasa de strings a `{ nombre, email }`.
- Nuevo `GRUPOS_INCOMPATIBLES`: lista de grupos de nombres (usar el campo `nombre`). Dentro de un grupo, solo una persona puede tener vacaciones (aprobadas o pendientes) en una misma semana. Arranca vacío, con un ejemplo comentado.
- Se adaptan los usos que hoy asumen strings: select de login, lista del panel admin, `apellido()`.

## 2. Bloqueo por incompatibilidad — `js/app.js`

- Al dibujar cada semana, si otra persona con vacaciones aprobadas o pendientes en esa semana comparte grupo con el empleado logueado, la fila queda deshabilitada (gris) con el texto "No disponible: coincide con [apellido]".
- Una semana bloqueada no se puede seleccionar, ni sola ni como parte de un par.
- Es validación del navegador (la app es estática). Suficiente para uso interno; si se quisiera a prueba de manipulación, se repite la validación en n8n.

## 3. Mails

> Cambio posterior (30/12/2026): el repo es público, así que no se guardan mails en el código. n8n arma la dirección del empleado desde el nombre guardado en el Sheet y toma las fechas de ahí; el navegador no manda mails.

Se envían desde n8n con la cuenta de Outlook No-Reply (la misma de gestionCompras).

- **Solicitud nueva:** `app.js` agrega `empleado_email` al body de Solicitar. El workflow agrega un nodo Outlook que escribe a la casilla del administrador con empleado, semanas y fecha de solicitud.
- **Aprobada / rechazada:** `admin.js` agrega al body de Actualizar `empleado`, `email`, `semana_inicio` y `semana_fin` (ya los tiene en `allVacaciones` y en `EMPLEADOS`). No hay columna nueva en el Sheet. El workflow agrega un nodo Outlook que le escribe al empleado el resultado.
- **Fallos:** el nodo de mail no debe romper el flujo. Si Outlook falla, la solicitud o el cambio de estado igual se guardan y la app recibe su respuesta.

## 4. Semanas corridas por feriados largos

- Nuevo `FERIADOS_LARGOS` en `config.js`: lista de rangos `{ desde, hasta }` que empiezan un lunes. Ej. Carnaval 2027: `{ desde: '2027-02-08', hasta: '2027-02-09' }`.
- Solo los rangos listados alteran las semanas. Cualquier otro feriado no cambia nada.
- Para cada rango (de lunes a su último día, k días):
  - La fila normal de esa semana (lun 8 – dom 14) se reemplaza por una fila corrida que arranca el día después del feriado y dura 7 días (mié 10 – mar 16). Los días feriados no se pueden pedir.
  - Las demás filas no cambian y siguen de lunes a domingo, así que la fila siguiente (lun 15 – dom 21) se pisa 2 días con la corrida. No existe ninguna semana corta ni extendida.
- Hoy `semanas` se genera como lunes a domingo durante 26 semanas. Se cambia esa generación para reemplazar la fila de la semana del feriado por la corrida. Las solicitudes ya guardadas usan fechas reales, así que `vacacionEnSemana` no cambia.
- Cada feriado largo se carga a mano en `config.js` cuando se conoce el calendario del año.
- Carga inicial (2027), solo los que arrancan un lunes:

```js
FERIADOS_LARGOS: [
  { desde: '2027-02-08', hasta: '2027-02-09' }, // Carnaval (lun y mar)
  { desde: '2027-06-21', hasta: '2027-06-21' }, // Güemes, trasladado del jue 17
  { desde: '2027-08-16', hasta: '2027-08-16' }, // San Martín, trasladado del mar 17
  { desde: '2027-10-11', hasta: '2027-10-11' }  // Diversidad Cultural, trasladado del mar 12
]
```

- No se cargan (no arrancan un lunes): 24/3 (mié), 26/3 Viernes Santo, 2/4 (vie), 25/5 (mar), 9/7 (vie), 8/12 (mié).
- Solo cuentan los feriados oficiales. Los días no laborables (incluidos los turísticos) se trabajan y no se cargan.
- Pendiente: el 20/11/2027 cae sábado y el Decreto 614/2025 permite trasladarlo; si el Gobierno lo pasa al lunes 22/11, se agrega a la lista.
- **Fechas de la solicitud (regla clave):** cada semana pedida suma 7 días corridos desde el primer día de la primera fila elegida: `semana_inicio` = inicio de la primera fila, `semana_fin` = `semana_inicio` + 7·N − 1.
  - Carnaval sola: mié 10/2 a mar 16/2. Dos semanas desde Carnaval: mié 10/2 a mar 23/2 (14 días).
  - Una semana normal antes del feriado + la corrida (1/2 + Carnaval): 1/2 a 14/2. El feriado cae adentro de las vacaciones y cuenta como día normal; vuelve a trabajar el lunes 15/2.
  - La normal 15/2 sola: 15 al 21/2, como siempre.
- La disponibilidad y las incompatibilidades se calculan siempre por superposición de fechas reales, no por fila. Si alguien tiene el 10 al 16/2, la fila 15 al 21/2 queda deshabilitada para quien comparte su grupo (o para todos si es la misma persona) porque comparte días.
- Un feriado de un solo lunes funciona igual: la fila corrida va de martes a lunes (ej. 22/6 a 28/6) y la fila siguiente (lun 28 – dom 4) se pisa 1 día.

## Pruebas

- Bloqueo: grupo de ejemplo, loguearse como un integrante y verificar que la semana del otro queda bloqueada, sola y en par.
- Semanas: con el rango de Carnaval 2027, verificar las filas (1–7, 10–16 corrida, 15–21, 22–28), que 8 y 9 de febrero no se puedan pedir, y los rangos guardados: 10–16, 10–23 y 1–14.
- Mails: una solicitud real, aprobar y rechazar, con el mail llegando a la casilla de Christian.
- Verificar que los mails fallidos no impidan guardar.
- Flujo completo: solicitar → mail al admin → aprobar → mail al empleado → semana aprobada en el grid.

## Fuera de alcance

- Validación en el servidor de las incompatibilidades.
- Feriados automáticos por calendario oficial.
- Login real o recordatorios.
