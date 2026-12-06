import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';

// Optional bounded runs: abstraction | b | points | responsive. No server setup or mocks.
const root = fileURLToPath(new URL('../', import.meta.url));
process.env.PLAYWRIGHT_BROWSERS_PATH ||= resolve(root, '.tools/browsers');
const require = createRequire(import.meta.url);
const { chromium } = require('../.tools/browser/node_modules/playwright');
const url = process.env.BROWSER_URL || 'http://127.0.0.1:5173';
const group = process.argv[2] || 'all';
assert(['all', 'abstraction', 'b', 'points', 'responsive'].includes(group), 'Unknown probe group');
const evidencePath = resolve(root, '.tools/browser-evidence.json');
const rows = [], errors = [], expectedNetworkErrors = [], responses = [];
let browser, page, failure;

class Lab {
  constructor(page) { this.page = page; this.state = null; this.ids = new Set(); }
  label(name) { return this.page.getByLabel(new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).and(this.page.locator('input, select')); }
  button(name) { return this.page.getByRole('button', { name, exact: true }); }
  async snapshot(which = 'despues') { return JSON.parse(await this.page.getByTestId(which).textContent()); }
  async act(name, status = 200) {
    const before = this.state;
    const resultPromise = this.page.waitForResponse(r => new URL(r.url()).pathname.startsWith('/api/sesiones') && r.request().method() === (name === 'Consultar estado real' ? 'GET' : 'POST'));
    const refreshPromise = status >= 400 ? this.page.waitForResponse(r => r.request().method() === 'GET' && new URL(r.url()).pathname === '/api/sesiones/' + before.id) : null;
    await this.button(name).click();
    const response = await resultPromise;
    assert.equal(response.status(), status, `${name}: HTTP status`);
    const body = await response.json();
    const refreshed = refreshPromise ? await refreshPromise : null;
    if (refreshed) assert.equal(refreshed.status(), 200, 'Error recovery GET');
    await this.page.locator('.feedback[aria-busy="false"]').waitFor();
    this.state = await this.snapshot();
    if (before) assert.deepEqual(await this.snapshot('antes'), before, 'Visible ANTES is previous public state');
    assert.deepEqual(this.state, refreshed ? await refreshed.json() : body, 'Visible DESPUÉS matches real API response');
    if (status >= 400) {
      assert.deepEqual(this.state, before, 'Rejection preserves entire state');
      assert((await this.page.getByRole('alert').innerText()).includes(body.mensaje), 'Real API rejection shown');
      assert.equal(await this.page.getByRole('status').innerText(), 'Operación sin éxito confirmado.');
    } else {
      assert.equal(await this.page.getByRole('alert').count(), 0, 'No hidden error after successful response');
    }
    return this.state;
  }
  async create(mode, scenario = 'C') {
    await this.label('Modo').selectOption(mode);
    if (mode === 'CONTROL') await this.label('Escenario').selectOption(scenario);
    await this.act('Crear sesión', 201);
    assert(!this.ids.has(this.state.id), 'New independent session'); this.ids.add(this.state.id);
    assert.equal(this.state.modo, mode); assert.equal(this.state.escenario, scenario);
    await this.label('Cliente').selectOption('cliente-a');
    if (this.state.citas.length) {
      await this.label('Pago adicional USD (opcional)').fill('');
      await this.label('Nuevo servicio').selectOption('PREMIUM');
    }
  }
  async select(id) { await this.label('Cita seleccionada').selectOption(id); }
  client() { return this.state.clientes.find(c => c.id === 'cliente-a'); }
  balance(points, rewards = 0) { assert.equal(this.client().puntos, points); assert.equal(this.client().recompensas, rewards); }
  async reserve(start) {
    const previous = new Set(this.state.citas.map(c => c.id));
    await this.label('Servicio de reserva').selectOption('BASICO');
    await this.label('Inicio local').fill(start);
    await this.act('Reservar');
    const added = this.state.citas.filter(c => !previous.has(c.id));
    assert.equal(added.length, 1); await this.select(added[0].id);
    await this.label('Pago adicional USD (opcional)').fill('');
    await this.label('Nuevo servicio').selectOption('PREMIUM');
    return added[0].id;
  }
  async pay(amount, status = 200) { await this.label('Monto USD (cadena decimal)').fill(amount); await this.act('Registrar pago', status); }
  async diagnostic(rules) {
    assert.deepEqual([...new Set(this.state.diagnostico.violaciones.map(v => v.regla))].sort(), [...rules].sort());
    for (const field of ['esperado', 'observado', 'impacto']) {
      const value = this.state.diagnostico[field]; assert(value.length > 0);
      assert(await this.page.getByText(value, { exact: true }).isVisible(), `Visible real diagnostic ${field}`);
    }
  }
  record(flow, details) { rows.push({ flow, ...details, diagnostic: this.state.diagnostico, session: this.state.id }); }
}

try {
  browser = await chromium.launch({ headless: true });
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(4500);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() !== 'error') return;
    const value = message.text();
    if (/^Failed to load resource: the server responded with a status of (400|409)\b/.test(value)) expectedNetworkErrors.push(value);
    else errors.push(value);
  });
  page.on('response', response => {
    if (new URL(response.url()).pathname.startsWith('/api/')) responses.push({ method: response.request().method(), status: response.status(), path: new URL(response.url()).pathname });
  });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 7000 });
  assert(await page.getByRole('heading', { level: 1 }).isVisible());
  const lab = new Lab(page);
  if (group === 'all' || group === 'abstraction') {
    for (const mode of ['ABSTRACCION', 'CONTROL']) {
      await lab.create(mode); lab.balance(0);
      for (let i = 0; i < 5; i++) {
        await lab.reserve('2026-01-16T10:00'); await lab.act('Cancelar');
        lab.balance(mode === 'CONTROL' ? 0 : i + 1);
      }
      const before = lab.client().puntos;
      assert(lab.state.citas.every(c => c.estado === 'CANCELADA' && c.totalPagado === '0.00'));
      await lab.act('Canjear recompensa', mode === 'CONTROL' ? 409 : 200);
      lab.balance(0, mode === 'CONTROL' ? 0 : 1);
      await lab.diagnostic(mode === 'CONTROL' ? [] : ['RN-04']);
      lab.record(mode + ' EXP-01', { before, after: lab.client().puntos, rewards: lab.client().recompensas });
      const id = lab.state.id; await lab.act('Reiniciar sesión actual');
      assert.equal(lab.state.id, id); assert.equal(lab.state.citas.length, 0); lab.balance(0);
    }
  }
  if (group === 'all' || group === 'b') {
    for (const mode of ['ENCAPSULAMIENTO', 'CONTROL']) {
      await lab.create(mode, 'B');
      const original = lab.state.citas.find(c => c.clienteId === 'cliente-a');
      assert(original); await lab.select(original.id);
      await lab.act('Cambiar servicio', mode === 'CONTROL' ? 409 : 200);
      if (mode === 'CONTROL') {
        await lab.label('Pago adicional USD (opcional)').fill('12.50');
        await lab.act('Cambiar servicio', 409);
        assert.deepEqual(lab.state.citas.find(c => c.id === original.id), original);
      } else {
        const changed = lab.state.citas.find(c => c.id === original.id);
        assert.equal(changed.servicio, 'PREMIUM'); assert.equal(changed.precioAcordado, '10.00');
        assert.equal(changed.precioCorrecto, '35.00'); assert.equal(changed.totalPagado, '5.00');
        assert.equal(changed.duracionReservada, 30); assert.equal(changed.duracionRequerida, 90);
        assert.equal(changed.finReservado, original.finReservado); assert.notEqual(changed.finRequerido, changed.finReservado);
        assert.equal(changed.anticipoRequerido, '17.50');
        await lab.diagnostic(['RN-01', 'RN-02', 'RN-03']);
      }
      await lab.pay('5.00'); await lab.act('Completar');
      const completed = lab.state.citas.find(c => c.id === original.id);
      assert.equal(completed.estado, 'COMPLETADA'); assert.equal(completed.totalPagado, '10.00');
      assert.equal(completed.servicio, mode === 'CONTROL' ? 'BASICO' : 'PREMIUM');
      await lab.diagnostic(mode === 'CONTROL' ? [] : ['RN-01', 'RN-02', 'RN-03']);
      lab.record(mode + ' EXP-02', { completed });
    }
    await lab.create('CONTROL');
    const id = await lab.reserve('2026-01-17T10:00');
    await lab.pay('0.00', 400);
    await lab.pay('5.00'); await lab.act('Confirmar');
    await lab.act('Cambiar servicio', 409);
    await lab.label('Pago adicional USD (opcional)').fill('12.49'); await lab.act('Cambiar servicio', 409);
    await lab.label('Pago adicional USD (opcional)').fill('12.50'); await lab.act('Cambiar servicio');
    const upgraded = lab.state.citas.find(c => c.id === id);
    assert.equal(upgraded.precioAcordado, '35.00'); assert.equal(upgraded.duracionReservada, 90);
    assert.equal(upgraded.totalPagado, '17.50'); assert.equal(upgraded.saldoPendiente, '17.50');
    await lab.pay('17.50'); await lab.act('Completar'); lab.balance(3); await lab.diagnostic([]);
    lab.record('CONTROL free-slot upgrade', { upgraded, points: lab.client().puntos });
    await lab.act('Consultar estado real');
  }
  if (group === 'all' || group === 'points') {
    // Separate CONTROL sessions provide equivalent fixtures for each experiment.
    for (const experiment of ['HERENCIA', 'POLIMORFISMO']) {
      for (const mode of [experiment, 'CONTROL']) {
        await lab.create(mode); lab.balance(0);
        let ids = lab.state.citas.map(c => c.id);
        if (mode === 'CONTROL') {
          assert.equal(ids.length, 0);
          for (const start of ['2026-01-15T10:00', '2026-01-15T10:30']) {
            const id = await lab.reserve(start); await lab.pay('10.00'); await lab.act('Confirmar'); ids.push(id);
          }
        }
        assert.equal(ids.length, 2);
        for (let i = 0; i < ids.length; i++) {
          await lab.select(ids[i]); await lab.act('Completar'); lab.balance((i + 1) * (mode === 'CONTROL' ? 1 : 3));
        }
        assert(lab.state.citas.every(c => c.precioAcordado === '10.00' && c.duracionReservada === 30 && c.totalPagado === '10.00'));
        const before = lab.client().puntos;
        await lab.act('Canjear recompensa', mode === 'CONTROL' ? 409 : 200);
        lab.balance(mode === 'CONTROL' ? 2 : 1, mode === 'CONTROL' ? 0 : 1);
        await lab.diagnostic(mode === 'CONTROL' ? [] : ['RN-05']);
        lab.record(`${mode} ${experiment} comparison`, { before, after: lab.client().puntos, rewards: lab.client().recompensas });
        await lab.act('Completar', 409);
      }
    }
  }
  if (group === 'all' || group === 'responsive') {
    await lab.create('ENCAPSULAMIENTO', 'B'); await lab.act('Cambiar servicio');
    for (const width of [375, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `No document overflow at ${width}px`);
      for (const name of ['Crear sesión', 'Reiniciar sesión actual', 'Consultar estado real', 'Reservar', 'Registrar pago', 'Confirmar', 'Cancelar', 'Completar', 'Cambiar servicio', 'Canjear recompensa']) {
        const control = lab.button(name); await control.scrollIntoViewIfNeeded();
        assert(await control.isVisible()); assert(await control.isEnabled());
        const box = await control.boundingBox(); assert(box && box.x >= 0 && box.x + box.width <= width + 1, `${name} accessible at ${width}px`);
      }
      rows.push({ flow: `viewport ${width}px`, overflow: false, essentialControls: 10 });
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: resolve(root, '.tools/browser-evidence.png'), fullPage: true });
  }
  assert.deepEqual(errors, [], 'No unexpected browser errors');
  assert(responses.length > 0, 'Actual Vite /api traffic observed');
  assert(responses.every(r => [200, 201, 400, 409].includes(r.status)), 'No unexpected HTTP failures');
} catch (error) {
  failure = error; process.exitCode = 1; console.error(error.stack || error);
} finally {
  const report = { group, url, at: new Date().toISOString(), browser: browser?.version(), passed: !failure, totals: { flows: rows.length, apiResponses: responses.length, expectedNetworkErrors: expectedNetworkErrors.length }, rows, errors, responses, failure: failure?.stack };
  // Bounded group runs retain their own timestamp and outcome, never imply an unrun group passed.
  let previous = { runs: {} };
  try { previous = JSON.parse(await readFile(evidencePath, 'utf8')); } catch (error) { if (error.code !== 'ENOENT') { console.error(error); process.exitCode = 1; } }
  previous.runs ||= {}; previous.runs[group] = report;
  await writeFile(evidencePath, JSON.stringify(previous, null, 2) + '\n');
  console.table(rows.map(({ diagnostic, completed, upgraded, ...row }) => row));
  console.log(JSON.stringify({ group, passed: report.passed, browser: report.browser, totals: report.totals }));
  await browser?.close();
}
