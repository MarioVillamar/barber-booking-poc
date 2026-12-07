import assert from 'node:assert/strict';

// Independent black-box probe: only docs/API.md routes and snapshots are used.
const base = (process.env.BARBERBOOKING_URL ?? 'http://127.0.0.1:8080').replace(/\/$/, '');
const rows = [];
const clienteId = 'cliente-a';
const barberoId = 'barbero-1';
const at = (day, hour, minute = 0) =>
  `2026-01-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`;

async function request(method, path, body, expected = 200) {
  const response = await fetch(`${base}/api/sesiones${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(10_000),
  });
  const raw = await response.text();
  assert.equal(response.status, expected, `${method} ${path}: ${raw}`);
  let payload;
  try { payload = JSON.parse(raw); }
  catch { assert.fail(`${method} ${path}: JSON esperado, recibido ${raw}`); }
  if (expected >= 400) {
    assert.equal(typeof payload.codigo, 'string');
    assert.ok(payload.codigo.length > 0);
    assert.equal(typeof payload.mensaje, 'string');
    assert.ok(payload.mensaje.length > 0);
  } else {
    snapshot(payload);
  }
  return payload;
}

function snapshot(s) {
  assert.equal(typeof s.id, 'string');
  assert.ok(s.id.length > 0);
  for (const key of ['catalogo', 'clientes', 'barberos', 'citas']) {
    assert.ok(Array.isArray(s[key]), key);
  }
  assert.ok(Array.isArray(s.diagnostico.violaciones));
  for (const key of ['esperado', 'observado', 'impacto']) {
    assert.equal(typeof s.diagnostico[key], 'string', key);
  }
  for (const c of s.citas) {
    for (const key of ['precioAcordado', 'precioCorrecto', 'totalPagado', 'saldoPendiente', 'anticipoRequerido']) {
      assert.match(c[key], /^\d+\.\d{2}$/, key);
    }
    assert.ok(Array.isArray(c.pagos));
    for (const p of c.pagos) assert.match(p.monto, /^\d+\.\d{2}$/);
  }
}

const pathOf = s => `/${encodeURIComponent(s.id)}`;
const get = s => request('GET', pathOf(s));
const action = (s, suffix, body) => request('POST', `${pathOf(s)}${suffix}`, body);
const cita = (s, id) => {
  const result = s.citas.find(c => c.id === id);
  assert.ok(result, `Cita ausente: ${id}`);
  return result;
};
const customer = s => {
  const result = s.clientes.find(c => c.id === clienteId);
  assert.ok(result, 'Cliente fixture ausente');
  return result;
};
const balance = (s, points, rewards = 0) => {
  assert.equal(customer(s).puntos, points, 'Saldo de puntos');
  assert.equal(customer(s).recompensas, rewards, 'Recompensas');
};
const rules = s => [...new Set(s.diagnostico.violaciones.map(v => v.regla))].sort();
const expectRules = (s, expected) => assert.deepEqual(rules(s), [...expected].sort());
const op = (s, id, name, body) => action(s, `/citas/${encodeURIComponent(id)}/${name}`, body);

async function create(modo, escenario) {
  const s = await request('POST', '', { modo, escenario }, 201);
  assert.equal(s.modo, modo);
  assert.equal(s.escenario, escenario);
  const defectuoso = modo !== 'CONTROL'; // CONTROL acredita al completar: el fixture nace sin puntos ni RN-04.
  balance(s, !defectuoso ? 0 : modo === 'HERENCIA' ? 6 : escenario === 'B' ? 1 : 0);
  expectRules(s, !defectuoso ? [] : modo === 'HERENCIA' ? ['RN-04', 'RN-05'] : escenario === 'B' ? ['RN-04'] : []);
  return s;
}

async function reject(s, suffix, body, status = 409, message) {
  const before = await get(s);
  const error = await request('POST', `${pathOf(s)}${suffix}`, body, status);
  if (message) assert.equal(error.mensaje, message);
  const after = await get(s);
  assert.deepEqual(after, before, `Rechazo debe ser atómico: ${suffix}`);
  return after;
}

async function reserve(s, inicio, servicio = 'BASICO') {
  const beforeIds = new Set(s.citas.map(c => c.id));
  const next = await action(s, '/citas', { clienteId, barberoId, servicio, inicio });
  const added = next.citas.filter(c => !beforeIds.has(c.id));
  assert.equal(added.length, 1, 'Descubrir cita nueva desde snapshot');
  const c = added[0];
  assert.equal(c.estado, 'PENDIENTE');
  assert.equal(c.servicio, servicio);
  assert.equal(c.totalPagado, '0.00');
  return { s: next, id: c.id };
}

async function completeNew(s, inicio, servicio = 'BASICO') {
  let id;
  ({ s, id } = await reserve(s, inicio, servicio));
  s = await op(s, id, 'pagos', { monto: servicio === 'BASICO' ? '10.00' : '35.00' });
  s = await op(s, id, 'confirmar');
  s = await op(s, id, 'completar');
  assert.equal(cita(s, id).estado, 'COMPLETADA');
  assert.equal(cita(s, id).saldoPendiente, '0.00');
  return { s, id };
}

function record(label, before, after, s) {
  rows.push({ prueba: label, puntosAntes: before, puntosDespues: after,
    recompensas: customer(s).recompensas, RN: rules(s).join(', ') || 'ninguna',
    observado: s.diagnostico.observado });
}

async function abstraction(modo) {
  let s = await create(modo, 'C');
  assert.equal(s.citas.length, 0);
  for (let i = 0; i < 5; i++) {
    let id;
    ({ s, id } = await reserve(s, at(16, 10))); // Each cancellation frees this slot.
    balance(s, modo === 'CONTROL' ? 0 : i + 1);
    s = await op(s, id, 'cancelar');
    assert.equal(cita(s, id).estado, 'CANCELADA');
    balance(s, modo === 'CONTROL' ? 0 : i + 1);
  }
  assert.ok(s.citas.every(c => c.totalPagado === '0.00' && c.estado === 'CANCELADA'));
  const before = customer(s).puntos;
  if (modo === 'CONTROL') { // alCompletar: cancelar nunca acredita, no hay saldo que canjear.
    s = await reject(s, `/clientes/${clienteId}/canjes`);
    balance(s, 0);
    expectRules(s, []);
    record(`${modo}/EXP-01`, before, customer(s).puntos, s);
    return;
  }
  s = await action(s, `/clientes/${clienteId}/canjes`);
  balance(s, 0, 1);
  expectRules(s, ['RN-04']); // History survives cancellation and redemption.
  record(`${modo}/EXP-01`, before, customer(s).puntos, s);
}

async function basicLoyalty(modo) {
  let s = await create(modo, 'C');
  let ids;
  if (modo === 'CONTROL') {
    ids = [];
    for (const start of [at(15, 10), at(15, 10, 30)]) {
      let id;
      ({ s, id } = await reserve(s, start));
      s = await op(s, id, 'pagos', { monto: '10.00' });
      s = await op(s, id, 'confirmar');
      ids.push(id);
    }
  } else {
    assert.equal(s.citas.length, 2);
    ids = s.citas.map(c => c.id);
  }
  for (const [index, id] of ids.entries()) {
    assert.equal(cita(s, id).servicio, 'BASICO');
    assert.equal(cita(s, id).precioAcordado, '10.00');
    assert.equal(cita(s, id).duracionReservada, 30);
    assert.equal(cita(s, id).totalPagado, '10.00');
    balance(s, modo === 'CONTROL' ? index : 6);
    s = await op(s, id, 'completar');
    balance(s, modo === 'CONTROL' ? index + 1 : 6);
    s = await reject(s, `/citas/${id}/completar`);
  }
  const before = customer(s).puntos;
  if (modo === 'CONTROL') {
    s = await reject(s, `/clientes/${clienteId}/canjes`);
    balance(s, 2);
    expectRules(s, []);
  } else {
    expectRules(s, ['RN-04', 'RN-05']);
    s = await action(s, `/clientes/${clienteId}/canjes`);
    balance(s, 1, 1);
    expectRules(s, ['RN-04', 'RN-05']);
  }
  record(`${modo}/dos básicos`, before, customer(s).puntos, s);
}

async function overloadedDeposit(modo) {
  let s = await request('POST', '', { modo, escenario: modo === 'APLICACION' ? 'UNICO' : 'C' }, 201);
  const initial = structuredClone(s);
  if (modo === 'APLICACION') {
    s = await reject(s, '/citas', { clienteId, barberoId, servicio: 'PREMIUM', inicio: at(15, 10) });
  }
  let id;
  ({ s, id } = await reserve(s, at(15, 11, 30), 'PREMIUM'));
  const faulty = modo !== 'CONTROL';
  assert.equal(cita(s, id).anticipoRequerido, faulty ? '5.00' : '17.50');
  assert.equal(cita(s, id).precioAcordado, '35.00');
  assert.equal(cita(s, id).duracionReservada, 90);
  assert.equal(cita(s, id).finReservado, at(15, 13));
  balance(s, faulty ? 3 : 0);
  s = await op(s, id, 'pagos', { monto: '4.99' });
  s = await reject(s, `/citas/${id}/confirmar`, undefined, 409, 'Anticipo insuficiente');
  s = await op(s, id, 'pagos', { monto: '0.01' });
  if (!faulty) {
    s = await reject(s, `/citas/${id}/confirmar`, undefined, 409, 'Anticipo insuficiente');
    s = await op(s, id, 'pagos', { monto: '12.50' });
  }
  s = await op(s, id, 'confirmar');
  assert.equal(cita(s, id).estado, 'CONFIRMADA');
  assert.equal(s.diagnostico.violaciones.some(v => v.citaId === id && v.regla === 'RN-02'), faulty);
  console.log(JSON.stringify({ experimento: 'EXP-04', modo, cita: cita(s, id),
    anticipoCorrecto: '17.50', RN02: faulty }));
  s = await reject(s, `/citas/${id}/completar`, undefined, 409, 'Completar requiere confirmación y pago total');
  s = await op(s, id, 'pagos', { monto: faulty ? '30.00' : '17.50' });
  assert.ok(!s.diagnostico.violaciones.some(v => v.citaId === id && v.regla === 'RN-02'));
  s = await op(s, id, 'completar');
  balance(s, 3);
  s = await reject(s, `/citas/${id}/completar`);
  assert.equal(s.diagnostico.violaciones.some(v => v.citaId === id && v.regla === 'RN-04'), faulty);
  record(`${modo}/EXP-04 anticipo premium`, 0, 3, s);
  assert.deepEqual(await action(s, '/reiniciar'), initial);
}

async function encapsulation(modo) {
  let s = await create(modo, 'B');
  const initial = cita(s, 'cita-1');
  assert.equal(initial.servicio, 'BASICO');
  assert.equal(initial.estado, 'CONFIRMADA');
  assert.equal(initial.totalPagado, '5.00');
  if (modo === 'CONTROL') {
    s = await reject(s, '/citas/cita-1/cambiar-servicio', { servicio: 'PREMIUM' });
    s = await reject(s, '/citas/cita-1/cambiar-servicio', { servicio: 'PREMIUM', pagoAdicional: '12.50' });
    assert.deepEqual(cita(s, 'cita-1'), initial);
    expectRules(s, []);
  } else {
    s = await op(s, 'cita-1', 'cambiar-servicio', { servicio: 'PREMIUM' });
    const changed = cita(s, 'cita-1');
    for (const [key, value] of Object.entries({ servicio: 'PREMIUM', estado: 'CONFIRMADA',
      precioAcordado: '10.00', precioCorrecto: '35.00', totalPagado: '5.00',
      anticipoRequerido: '17.50', duracionReservada: 30, duracionRequerida: 90 })) {
      assert.equal(changed[key], value, key);
    }
    assert.equal(changed.finReservado, at(15, 10, 30));
    assert.equal(changed.finRequerido, at(15, 11, 30));
    expectRules(s, ['RN-01', 'RN-02', 'RN-03', 'RN-04', 'RN-05']);
  }
  s = await op(s, 'cita-1', 'pagos', { monto: '5.00' });
  s = await op(s, 'cita-1', 'completar');
  assert.equal(cita(s, 'cita-1').estado, 'COMPLETADA');
  assert.equal(cita(s, 'cita-1').totalPagado, '10.00');
  balance(s, 1); // Original Basic credit is not recomputed on service change.
  if (modo === 'ENCAPSULAMIENTO') {
    for (const rule of ['RN-01', 'RN-03']) assert.ok(rules(s).includes(rule));
  } else expectRules(s, []);
  record(`${modo}/EXP-02`, 1, customer(s).puntos, s);
}

async function freeSlotChange() {
  let s = await create('CONTROL', 'C');
  let id;
  ({ s, id } = await reserve(s, at(17, 10)));
  s = await op(s, id, 'pagos', { monto: '5.00' });
  s = await op(s, id, 'confirmar');
  s = await reject(s, `/citas/${id}/cambiar-servicio`, { servicio: 'PREMIUM' });
  s = await reject(s, `/citas/${id}/cambiar-servicio`, { servicio: 'PREMIUM', pagoAdicional: '12.49' });
  s = await op(s, id, 'cambiar-servicio', { servicio: 'PREMIUM', pagoAdicional: '12.50' });
  const c = cita(s, id);
  for (const [key, value] of Object.entries({ servicio: 'PREMIUM', precioAcordado: '35.00',
    totalPagado: '17.50', saldoPendiente: '17.50', duracionReservada: 90, duracionRequerida: 90 })) {
    assert.equal(c[key], value, key);
  }
  assert.equal(c.inicio, at(17, 10));
  assert.equal(c.barberoId, barberoId);
  assert.equal(c.finReservado, at(17, 11, 30));
  expectRules(s, []); // Sin acreditación al reservar no hay historial que quede obsoleto.
  balance(s, 0);
  s = await op(s, id, 'pagos', { monto: '17.50' });
  s = await op(s, id, 'completar');
  balance(s, 3); // CONTROL acredita el servicio final (Premium) al completar.
  expectRules(s, []);
  record('CONTROL/cambio libre atómico + premium', 0, 3, s);
}

async function protectedInputsAndReset() {
  let s = await create('CONTROL', 'C');
  const original = structuredClone(s);
  const peer = await create('CONTROL', 'C');
  assert.notEqual(s.id, peer.id);
  let id;
  ({ s, id } = await reserve(s, at(18, 10)));
  const firstId = id;
  for (const body of [
    { clienteId, barberoId, servicio: 'OTRO', inicio: at(18, 11) },
    { clienteId, barberoId, servicio: 'BASICO', inicio: 'fecha-invalida' },
    {},
  ]) s = await reject(s, '/citas', body, 400);
  s = await reject(s, '/citas', { clienteId, barberoId, servicio: 'BASICO', inicio: at(18, 10, 15) });
  for (const [monto, status] of [['-1.00', 400], ['0.00', 400], ['10.01', 409]]) {
    s = await reject(s, `/citas/${id}/pagos`, { monto }, status);
  }
  s = await reject(s, `/citas/${id}/pagos`, { monto: 'no-numero' }, 400);
  s = await reject(s, `/citas/${id}/confirmar`);
  s = await reject(s, `/citas/${id}/completar`);
  s = await reject(s, '/citas/cita-inexistente/completar', undefined, 404);
  s = await op(s, id, 'cancelar');
  s = await reject(s, `/citas/${id}/pagos`, { monto: '1.00' });
  ({ s, id } = await reserve(s, at(18, 10))); // Cancellation frees the slot.
  s = await op(s, id, 'pagos', { monto: '5.00' });
  s = await reject(s, `/citas/${id}/cancelar`);
  s = await op(s, id, 'confirmar');
  s = await reject(s, `/citas/${id}/completar`); // Deposit alone is insufficient.
  await reserve(s, at(18, 10, 30)); // Semi-open adjacency is allowed.
  assert.deepEqual(await get(peer), peer, 'Sesiones no comparten mutaciones');
  s = await action(s, '/reiniciar');
  assert.deepEqual(s, original, 'Reinicio restaura fixture y conserva sesión');
  const fresh = await reserve(s, at(18, 10));
  assert.equal(fresh.id, firstId, 'Reinicio restaura contador de citas');
  assert.deepEqual(await get(peer), peer, 'Reinicio no afecta otra sesión');
  expectRules(fresh.s, []);
  balance(fresh.s, 0);
  record('CONTROL/entradas, aislamiento, reinicio', 0, 0, fresh.s);
}

async function completedBasicsRedemption() {
  let s = await create('CONTROL', 'C');
  let id;
  for (let i = 0; i < 5; i++) {
    ({ s, id } = await completeNew(s, at(19, 10 + Math.floor(i / 2), (i % 2) * 30)));
    balance(s, i + 1);
  }
  s = await reject(s, `/citas/${id}/completar`);
  s = await action(s, `/clientes/${clienteId}/canjes`);
  balance(s, 0, 1);
  s = await reject(s, `/clientes/${clienteId}/canjes`);
  balance(s, 0, 1);
  expectRules(s, []);
  record('CONTROL/cinco básicos y canje único', 5, 0, s);
}

async function controlUnico() {
  let s = await request('POST', '', { modo: 'CONTROL', escenario: 'UNICO' }, 201);
  assert.equal(s.modo, 'CONTROL');
  assert.equal(s.escenario, 'UNICO');
  assert.equal(customer(s).nombre, 'Lucía Andrade');
  assert.deepEqual(s.clientes.map(c => c.puntos), [0, 0, 0]);
  assert.deepEqual(s.citas.map(c => [c.id, c.clienteId, c.inicio, c.estado, c.totalPagado]),
    [['cita-1', 'cliente-b', at(15, 10, 30), 'CONFIRMADA', '5.00'], ['cita-2', 'cliente-c', at(15, 11), 'CONFIRMADA', '5.00']]);
  expectRules(s, []);
  let id;
  ({ s, id } = await reserve(s, at(15, 14)));
  balance(s, 0);
  s = await op(s, id, 'cancelar');
  balance(s, 0);
  ({ s, id } = await reserve(s, at(15, 11, 30), 'PREMIUM'));
  assert.equal(cita(s, id).anticipoRequerido, '17.50');
  s = await op(s, id, 'pagos', { monto: '5.00' });
  s = await reject(s, `/citas/${id}/confirmar`, undefined, 409, 'Anticipo insuficiente');
  s = await op(s, id, 'pagos', { monto: '30.00' });
  s = await op(s, id, 'confirmar');
  balance(s, 0);
  s = await op(s, id, 'completar');
  balance(s, 3);
  s = await reject(s, `/citas/${id}/completar`);
  balance(s, 3);
  expectRules(s, []);
  record('CONTROL/UNICO alCompletar', 0, 3, s);
  // El ambiente Experimento (APLICACION/UNICO) conserva el defecto: 3 puntos al reservar y ninguno al completar.
  let e = await request('POST', '', { modo: 'APLICACION', escenario: 'UNICO' }, 201);
  ({ s: e, id } = await reserve(e, at(15, 14)));
  balance(e, 3);
  assert.ok(rules(e).includes('RN-04'));
  record('APLICACION/UNICO alReservar', 0, 3, e);
}

try {
  await abstraction('ABSTRACCION');
  await abstraction('CONTROL');
  await encapsulation('ENCAPSULAMIENTO');
  await encapsulation('CONTROL');
  await basicLoyalty('HERENCIA');
  await overloadedDeposit('POLIMORFISMO');
  await overloadedDeposit('APLICACION');
  await overloadedDeposit('CONTROL');
  await basicLoyalty('CONTROL');
  await freeSlotChange();
  await protectedInputsAndReset();
  await completedBasicsRedemption();
  await controlUnico();
  console.table(rows);
  console.log(`HTTP smoke OK: ${rows.length} flujos observados contra ${base}.`);
  console.log('Solo se crearon/mutaron sesiones nuevas; permanecen en memoria hasta reiniciar el backend.');
} catch (error) {
  console.table(rows);
  console.error('HTTP smoke FALLÓ; la tabla solo contiene flujos terminados.');
  console.error(error);
  process.exitCode = 1;
}
