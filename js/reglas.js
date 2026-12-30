/* === reglas.js — Fechas y conflictos (sin DOM, se prueba con `node --test`) === */

// Fecha local como "YYYY-MM-DD"
function isoDate(d) {
  const dos = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

function sumarDias(fecha, dias) {
  const d = new Date(fecha);
  d.setDate(d.getDate() + dias);
  return d;
}

// Filas de la grilla. La semana de un feriado largo arranca el día después del feriado.
function generarSemanas(hoy, n, feriados) {
  const desdeHoy = new Date(hoy);
  desdeHoy.setHours(0, 0, 0, 0);
  let lunes = sumarDias(desdeHoy, -((desdeHoy.getDay() + 6) % 7));

  const semanas = [];
  while (semanas.length < n) {
    const feriado = feriados.find(f => f.desde === isoDate(lunes));
    const inicio = feriado ? sumarDias(new Date(feriado.hasta + 'T00:00:00'), 1) : lunes;
    if (inicio >= desdeHoy) semanas.push({ inicio, fin: sumarDias(inicio, 6) });
    lunes = sumarDias(lunes, 7);
  }
  return semanas;
}

// Fechas reales de un pedido: 7 días corridos por cada fila elegida, desde la primera
function rangoSolicitud(semanas, indices) {
  const inicio = semanas[Math.min(...indices)].inicio;
  return { inicio: isoDate(inicio), fin: isoDate(sumarDias(inicio, 7 * indices.length - 1)) };
}

// Primera solicitud aprobada o pendiente que impide pedir ese rango, o null
function buscarConflicto(vacaciones, rango, empleado, grupos) {
  const choca = vacaciones.find(v =>
    (v.estado === 'aprobada' || v.estado === 'pendiente') &&
    v.semana_inicio <= rango.fin && v.semana_fin >= rango.inicio &&
    (v.empleado === empleado || grupos.some(g => g.includes(empleado) && g.includes(v.empleado)))
  );
  return choca ? { empleado: choca.empleado, propio: choca.empleado === empleado } : null;
}

if (typeof module !== 'undefined') {
  module.exports = { isoDate, generarSemanas, rangoSolicitud, buscarConflicto };
}
