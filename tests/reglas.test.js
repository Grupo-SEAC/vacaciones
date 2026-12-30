const test = require('node:test');
const assert = require('node:assert');
const { isoDate, generarSemanas, rangoSolicitud, buscarConflicto } = require('../js/reglas.js');

const F = [{ desde: '2027-02-08', hasta: '2027-02-09' }, { desde: '2027-06-21', hasta: '2027-06-21' }];
const filas = s => s.map(x => `${isoDate(x.inicio)}/${isoDate(x.fin)}`);
const semanasFeb = () => generarSemanas(new Date(2027, 1, 1), 4, F);

test('carnaval reemplaza la fila y la siguiente se pisa', () => {
  assert.deepStrictEqual(filas(semanasFeb()), ['2027-02-01/2027-02-07', '2027-02-10/2027-02-16',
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
  const sem = semanasFeb();
  assert.deepStrictEqual(rangoSolicitud(sem, [1]), { inicio: '2027-02-10', fin: '2027-02-16' });
  assert.deepStrictEqual(rangoSolicitud(sem, [2, 1]), { inicio: '2027-02-10', fin: '2027-02-23' });
  assert.deepStrictEqual(rangoSolicitud(sem, [0, 1]), { inicio: '2027-02-01', fin: '2027-02-14' });
});

const vac = (empleado, semana_inicio, semana_fin, estado = 'aprobada') =>
  ({ empleado, semana_inicio, semana_fin, estado });
const G = [['Ana', 'Beto']];
const R = { inicio: '2027-02-10', fin: '2027-02-23' };

test('bloquea al del grupo por un dia del rango', () => {
  assert.deepStrictEqual(buscarConflicto([vac('Beto', '2027-02-23', '2027-02-28')], R, 'Ana', G),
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
