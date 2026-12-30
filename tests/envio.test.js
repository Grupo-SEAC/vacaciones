const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');

// Carga los scripts del navegador con un DOM mínimo y un fetch controlado
function cargarApp() {
  const elemento = () => ({
    classList: { add() {}, remove() {}, toggle() {} }, style: {}, dataset: {},
    appendChild() {}, remove() {}, querySelectorAll: () => [], firstElementChild: null
  });
  const enviados = [];
  let responderListado;
  const ctx = vm.createContext({
    console, setTimeout() {},
    sessionStorage: { getItem() {}, setItem() {}, removeItem() {} },
    document: {
      addEventListener() {}, querySelectorAll: () => [], getElementById: elemento,
      createElement: elemento, body: elemento()
    },
    fetch: (url, opciones) => {
      if (opciones) { enviados.push(JSON.parse(opciones.body)); return Promise.resolve({ ok: false, status: 500 }); }
      return new Promise(r => { responderListado = () => r({ ok: true, text: async () => '[]' }); });
    }
  });
  const codigo = ['empleados', 'config', 'reglas', 'app']
    .map(n => fs.readFileSync(`js/${n}.js`, 'utf8')).join('\n');
  vm.runInContext(codigo, ctx);
  vm.runInContext(`currentEmployee = 'Christian Krenz';
    semanas = generarSemanas(new Date(2027, 0, 4), 8, []); selectedWeeks = [0];`, ctx);
  return { run: c => vm.runInContext(c, ctx), enviados, responder: () => responderListado() };
}

test('cancelar durante el envio no cambia lo que se manda', async () => {
  const app = cargarApp();
  const envio = app.run('confirmarSolicitud()');
  app.run('cancelarSeleccion(); handleWeekClick(3)');
  assert.strictEqual(app.run('selectedWeeks.join()'), '0');
  app.responder();
  await envio;
  assert.strictEqual(app.enviados[0].semana_inicio, '2027-01-04');
});

test('salir durante el envio no manda nada', async () => {
  const app = cargarApp();
  const envio = app.run('confirmarSolicitud()');
  app.run('salir()');
  app.responder();
  await envio;
  assert.strictEqual(app.enviados.length, 0);
});
