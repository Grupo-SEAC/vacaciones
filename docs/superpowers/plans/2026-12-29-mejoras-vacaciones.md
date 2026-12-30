# Mejoras app Vacaciones Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Semanas corridas por feriados largos, bloqueo por grupos incompatibles y mails al admin y al empleado.

**Architecture:** La lógica de fechas y conflictos pasa a `js/reglas.js`, sin DOM, para probarla con `node --test`. `app.js` y `admin.js` la consumen. Los mails se agregan en los workflows de n8n existentes, después de responder a la app.

**Tech Stack:** HTML/CSS/JS vanilla sin dependencias, `node --test` (Node 22), n8n, Google Sheets, Outlook.

**Spec:** `docs/superpowers/specs/2026-12-29-mejoras-vacaciones-design.md`

## Global Constraints

- Sin dependencias npm ni paso de build: `index.html` sigue cargando scripts clásicos.
- Textos en español, trato de "vos".
- Bloquean solo las solicitudes `aprobada` y `pendiente`.
- Mail al admin: la casilla del administrador. Remitente: credencial Outlook "No-Reply", con From = `no-reply@seac.com.ar` en cada nodo.
- Un fallo de mail no impide guardar ni demora la respuesta a la app.
- No hay columna nueva en el Sheet.
- Publicar en n8n, hacer push y enviar mails de prueba requieren el OK de Christian. Las pruebas reales se hacen solo con su propio nombre y mail.

## Datos que aporta Christian

- Mails (dato de Christian): inicial del primer nombre + apellido, en minúsculas y sin acentos, `@seac.com.ar`. El dominio del filtro de la Task 3 es `seac.com.ar`.
- Los grupos incompatibles pueden quedar vacíos; los completa después.

## Review Focus

1. Dos semanas cuyo rango real pasa las filas elegidas (10 al 23/2 pisa a alguien que tiene el 22): se bloquea. (Task 1)
2. La app se abre el martes 9/2, en pleno feriado: la fila del 10/2 se sigue ofreciendo. (Task 1)
3. Una solicitud rechazada no bloquea ni aparece en la grilla. (Tasks 1 y 2)
4. Otra persona pidió esas fechas mientras la pantalla estaba abierta: se revalida al confirmar. (Task 2)
5. El webhook es público y alguien manda un mail ajeno: solo se envía a direcciones de la empresa. (Task 3)

---

### Task 1: Reglas de fechas y conflictos

**Files:**
- Create: `js/reglas.js`, `tests/reglas.test.js`
- Modify: `js/config.js` (agregar `FERIADOS_LARGOS`, los 4 rangos de la sección 4 del spec)

**Interfaces — Produces:**
- `isoDate(d: Date): string` (`YYYY-MM-DD` con getters locales)
- `generarSemanas(hoy: Date, n: number, feriados: {desde,hasta}[]): {inicio: Date, fin: Date}[]`
- `rangoSolicitud(semanas, indices: number[]): {inicio: string, fin: string}`
- `buscarConflicto(vacaciones, rango, empleado: string, grupos: string[][]): {empleado: string, propio: boolean} | null`
- Al final del archivo: `if (typeof module !== 'undefined') module.exports = {...}`

- [ ] **Step 1: Escribir los tests**

```js
const test = require('node:test');
const assert = require('node:assert');
const { isoDate, generarSemanas, rangoSolicitud, buscarConflicto } = require('../js/reglas.js');

const F = [{ desde: '2027-02-08', hasta: '2027-02-09' }, { desde: '2027-06-21', hasta: '2027-06-21' }];
const filas = s => s.map(x => `${isoDate(x.inicio)}/${isoDate(x.fin)}`);
const sem = generarSemanas(new Date(2027, 1, 1), 4, F);

test('carnaval reemplaza la fila y la siguiente se pisa', () => {
  assert.deepStrictEqual(filas(sem), ['2027-02-01/2027-02-07', '2027-02-10/2027-02-16',
    '2027-02-15/2027-02-21', '2027-02-22/2027-02-28']);
});
test('feriado de un solo lunes', () => {
  assert.deepStrictEqual(filas(generarSemanas(new Date(2027, 5, 21), 2, F)),
    ['2027-06-22/2027-06-28', '2027-06-28/2027-07-04']);
});
test('en pleno feriado se ofrece la fila corrida', () => {
  assert.strictEqual(isoDate(generarSemanas(new Date(2027, 1, 9), 1, F)[0].inicio), '2027-02-10');
});
test('a mitad de semana normal se arranca el lunes siguiente', () => {
  assert.strictEqual(isoDate(generarSemanas(new Date(2027, 1, 3), 1, [])[0].inicio), '2027-02-08');
});
test('cada semana pedida suma 7 dias', () => {
  assert.deepStrictEqual(rangoSolicitud(sem, [1]), { inicio: '2027-02-10', fin: '2027-02-16' });
  assert.deepStrictEqual(rangoSolicitud(sem, [2, 1]), { inicio: '2027-02-10', fin: '2027-02-23' });
  assert.deepStrictEqual(rangoSolicitud(sem, [0, 1]), { inicio: '2027-02-01', fin: '2027-02-14' });
});

const vac = (empleado, semana_inicio, semana_fin, estado = 'aprobada') =>
  ({ empleado, semana_inicio, semana_fin, estado });
const G = [['Ana', 'Beto']];
const R = { inicio: '2027-02-10', fin: '2027-02-23' };

test('bloquea al del grupo por un dia del rango', () => {
  assert.deepStrictEqual(buscarConflicto([vac('Beto', '2027-02-22', '2027-02-28')], R, 'Ana', G),
    { empleado: 'Beto', propio: false });
});
test('bloquea la solicitud propia', () => {
  assert.deepStrictEqual(buscarConflicto([vac('Ana', '2027-02-10', '2027-02-16', 'pendiente')], R, 'Ana', []),
    { empleado: 'Ana', propio: true });
});
test('no bloquean rechazadas ni gente de otro grupo', () => {
  assert.strictEqual(buscarConflicto([vac('Beto', '2027-02-10', '2027-02-16', 'rechazada'),
    vac('Ceci', '2027-02-10', '2027-02-16')], R, 'Ana', G), null);
});
```

- [ ] **Step 2:** `node --test` → FAIL (`Cannot find module '../js/reglas.js'`).
- [ ] **Step 3: Implementar `js/reglas.js`.** `generarSemanas` recorre lunes desde el de la semana de `hoy`; si un lunes es el `desde` de un feriado, la fila arranca al día siguiente de `hasta`; dura 7 días; se descartan las filas con `inicio < hoy` (a medianoche) hasta juntar `n`.
- [ ] **Step 4:** `node --test` → 8 pass, 0 fail.
- [ ] **Step 5: Commit** `feat: reglas de semanas corridas y conflictos`

---

### Task 2: La app usa las reglas

**Files:**
- Modify: `js/empleados.js`, `js/app.js`, `js/admin.js`, `index.html`, `css/styles.css`

**Interfaces:**
- Consumes: todo lo de Task 1.
- Produces: `EMPLEADOS: {nombre: string, email: string}[]`, `GRUPOS_INCOMPATIBLES: string[][]`, `emailDe(nombre: string): string` (`''` si no está), en `js/empleados.js`.

- [ ] **Step 1:** `empleados.js`: objetos con los mails de la regla de arriba, `GRUPOS_INCOMPATIBLES = []` con un ejemplo comentado, y `emailDe`.
- [ ] **Step 2:** `index.html`: cargar `js/reglas.js` después de `config.js`.
- [ ] **Step 3:** `app.js`: borrar `getWeeks` e `isoDate`; `semanas = generarSemanas(new Date(), CONFIG.semanasAdelante, CONFIG.FERIADOS_LARGOS)`. El select y la restauración de sesión usan `.nombre`. `admin.js` `renderEmpleadosAdmin` usa `.nombre`.
- [ ] **Step 4:** `vacacionEnSemana` excluye las `rechazada` (hoy se ven en naranja como pendientes).
- [ ] **Step 5:** `renderSolicitar`: si `buscarConflicto(allVacaciones, rangoSolicitud(semanas,[i]), …)` da resultado, la fila lleva `disabled`, clase `week-row-bloqueada` y el texto `No disponible: coincide con [apellido]`; si es propio, `Ya tenés una solicitud en estas fechas`. Los nombres de ocupados se siguen mostrando. En `styles.css`: opacidad 0.5, `cursor: not-allowed`, sin hover.
- [ ] **Step 6:** `handleWeekClick`: antes de formar un par, validar su `rangoSolicitud`; si hay conflicto, conservar la selección anterior y mostrar el mismo texto en un toast `error`.
- [ ] **Step 7:** `updateConfirmPanel` y `confirmarSolicitud` usan `rangoSolicitud` (el panel muestra ese rango). El body agrega `empleado_email: emailDe(currentEmployee)`. Antes del POST, volver a llamar `fetchVacaciones()` y `buscarConflicto`; si hay conflicto, no enviar, avisar y redibujar.
- [ ] **Step 8:** `admin.js` `ejecutarAccion`: el body es `{id, estado, empleado, email, semana_inicio, semana_fin}`, tomados de `allVacaciones` por `String(v.id) === String(id)`.
- [ ] **Step 9: Verificar** `node --test` → pass. En la vista previa (puerto 5052), sin enviar solicitudes: se entra con un nombre, febrero muestra 1–7, 10–16, 15–21; con un grupo de prueba temporal una fila queda bloqueada; consola sin errores. Sacar el grupo de prueba.
- [ ] **Step 10: Commit** `feat: semanas corridas, grupos incompatibles y mails de empleados`

---

### Task 3: Mails en n8n

**Files:** ninguno del repo. Workflows `dpwrFUBN3PgUx0Ku` (Solicitar) y `GuiWA6GPzwHIMZPX` (Actualizar).

**Interfaces — Consumes:** `empleado_email` (Solicitar) y `empleado, email, semana_inicio, semana_fin, estado` (Actualizar), de Task 2.

- [ ] **Step 1:** Tomar la credencial Outlook "No-Reply" y la forma del nodo del workflow `egNrRs0G5Lq7RjXV` (GestionCompras).
- [ ] **Step 2:** Solicitar: después de `Responder OK`, nodo Outlook a la casilla del administrador. Asunto `Vacaciones: solicitud de {empleado}`; cuerpo con empleado, desde, hasta (dd/mm/aaaa) y fecha de solicitud.
- [ ] **Step 3:** Actualizar: después de `Responder OK`, un IF y luego Outlook a `body.email`. El IF exige `estado` en `aprobada|rechazada` y `email` con una sola dirección del dominio de la empresa (el de los mails de Task 2): `^[^@\s,;]+@<dominio>$`. Asunto `Tus vacaciones fueron {estado}`; cuerpo con nombre, período y resultado.
- [ ] **Step 4:** En ambos: `onError: continueRegularOutput`, From `no-reply@seac.com.ar`, y escapar `< > &` en todo valor que venga del body.
- [ ] **Step 5:** Validar los dos workflows. Con el OK de Christian, publicarlos.
- [ ] **Step 6: Verificar** con el OK de Christian y solo con sus datos: solicitar, llega el mail al admin; aprobar, llega el mail; rechazar otra, llega el mail; las filas quedan en el Sheet. Probar un `email` externo en Actualizar con un `id` inexistente: la ejecución no envía. Avisar qué filas de prueba borrar.

Antes de esta task, confirmar que `GET /webhook/vacaciones/listar` responde (quedó pendiente un timeout contra Google Sheets).
