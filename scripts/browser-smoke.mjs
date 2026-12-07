// Real-browser probe of the customer app (Filo · barbería) against the REAL backend through Vite's /api proxy.
// No mocks, no route interception, no server startup. Usage: node scripts/browser-smoke.mjs [group]
// Groups: bootstrap | beneficio | premium | protegido | persistencia | responsive | ambiente (default: all).
// Optional: BACKEND_URL routes every /api call of the browser to an isolated backend; EVIDENCE_DIR redirects evidence and screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';

const root = fileURLToPath(new URL('../', import.meta.url));
process.env.PLAYWRIGHT_BROWSERS_PATH ||= resolve(root, '.tools/browsers');
const require = createRequire(import.meta.url);
const { chromium } = require('../.tools/browser/node_modules/playwright');

const url = process.env.BROWSER_URL || 'http://127.0.0.1:5173';
const GROUPS = ['bootstrap', 'beneficio', 'premium', 'protegido', 'persistencia', 'responsive', 'ambiente'];
const backendUrl = (process.env.BACKEND_URL || '').replace(/\/$/, '');
const arg = process.argv[2] || 'all';
if (arg !== 'all' && !GROUPS.includes(arg)) { console.error(`Unknown group "${arg}". Use: ${GROUPS.join(' | ')} | all`); process.exit(2); }
const selected = arg === 'all' ? GROUPS : [arg];
const evidenceDir = process.env.EVIDENCE_DIR ? resolve(root, process.env.EVIDENCE_DIR) : null;
const evidencePath = evidenceDir ? resolve(evidenceDir, 'browser-evidence.json') : resolve(root, '.tools/browser-evidence.json');
const shotsDir = evidenceDir ?? resolve(root, '.tools/app-check');
const CLAVE_CONTROL = 'barberbooking.sesion.control';
const CLAVE_SESION = 'barberbooking.sesion';
const LAB_TEXT = [/CONTROL/, /APLICACION/, /\bmodo\b/i, /RN-/, /diagn[oó]stico/i, /violaci[oó]n/i, /evidencia/i, /ABSTRACCION|ENCAPSULAMIENTO|HERENCIA|POLIMORFISMO/];
const normalize = (s) => s.replace(/\s+/g, ' ').trim();

class AbortGroup extends Error {}

/** Page Object of the single customer page. Reads state from the UI; API responses are captured for cross-checks. */
class App {
  constructor(page) { this.page = page; this.state = null; }
  get pill() { return this.page.getByLabel(/^\d+ puntos$/); }
  get status() { return this.page.getByRole('status'); }
  get tabs() { return this.page.getByRole('navigation', { name: 'Secciones' }); }
  tab(name) { return this.tabs.getByRole('button', { name, exact: true }); }
  service(name) { return this.page.getByRole('group', { name: 'Servicios' }).getByRole('button', { name: new RegExp('^' + name) }); }
  day(label) { return this.page.getByRole('button', { name: label, exact: true }); }
  slotsGroup() { return this.page.getByRole('group', { name: 'Horarios disponibles' }); }
  slot(hora) { return this.slotsGroup().getByRole('button', { name: hora, exact: true }); }
  occupiedSlot(hora) { return this.slotsGroup().getByRole('button', { name: new RegExp(`^${hora}\\s*Ocupado$`) }); }
  reserveButton() { return this.page.getByRole('button', { name: /^Reservar \d\d:\d\d · \$/ }); }
  card(hora) { return this.page.getByRole('article').filter({ hasText: hora + '–' }); }
  cards() { return this.page.getByRole('article'); }
  button(name) { return this.page.getByRole('button', { name, exact: true }); }

  async points() { return Number(/^(\d+) puntos$/.exec(await this.pill.getAttribute('aria-label'))[1]); }
  async gifts() { return Number(/(\d+)\s*$/.exec(normalize(await this.page.getByText('Cortes de regalo').locator('xpath=..').innerText()))[1]); }
  async occupiedSlots() {
    const names = await this.slotsGroup().getByRole('button').filter({ hasText: 'Ocupado' }).allInnerTexts();
    return names.map((t) => /\d\d:\d\d/.exec(t)[0]);
  }
  sessionId() { return this.page.evaluate((k) => localStorage.getItem(k), CLAVE_SESION); }
  async labText() {
    const text = await this.page.locator('#root').textContent();
    return LAB_TEXT.filter((re) => re.test(text)).map(String);
  }
  async overflow() { return this.page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth })); }

  /** Run a UI trigger and wait for its real API response (+ recovery GET when it must fail); returns {response, body, state}. */
  async act(trigger, { method = 'POST', path, status = 200, refresh = false }) {
    const match = (m, re) => (r) => r.request().method() === m && re.test(new URL(r.url()).pathname);
    const main = this.page.waitForResponse(match(method, path));
    const recovery = refresh ? this.page.waitForResponse(match('GET', /^\/api\/sesiones\/[^/]+$/)) : null;
    await trigger();
    const response = await main;
    assert.equal(response.status(), status, `HTTP ${method} ${new URL(response.url()).pathname}`);
    const body = await response.json();
    let state = body;
    if (recovery) { const r = await recovery; assert.equal(r.status(), 200, 'recovery GET'); state = await r.json(); }
    await this.page.getByText('Procesando…').waitFor({ state: 'hidden' });
    this.state = state;
    return { response, body, state };
  }
  async bootstrap() {
    // React StrictMode (dev) may run the open-session effect twice, so several POST /api/sesiones can happen.
    // The authoritative session is the one stored in localStorage (reload reuses it).
    const created = [];
    const onResponse = (r) => { if (r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/sesiones') created.push(r.json().then((body) => ({ status: r.status(), body }))); };
    this.page.on('response', onResponse);
    await this.page.goto(url);
    await this.page.getByText('Filo · barbería').first().waitFor();
    await this.pill.waitFor();
    await this.page.waitForFunction((k) => !!localStorage.getItem(k), CLAVE_SESION);
    await this.page.waitForLoadState('networkidle');
    this.page.off('response', onResponse);
    const all = await Promise.all(created);
    const id = await this.sessionId();
    const mine = all.find((c) => c.body.id === id);
    assert.ok(mine, `stored session ${id} was created by one of ${all.length} POST /api/sesiones`);
    this.state = mine.body;
    return { response: { status: () => mine.status, request: () => ({ method: () => 'POST' }) }, state: mine.body, creates: all.length };
  }
  async reserve(servicio, dia, hora, expect = {}) {
    await this.service(servicio).click();
    if (dia) await this.day(dia).click();
    await this.slot(hora).click();
    return this.act(() => this.reserveButton().click(), { path: /^\/api\/sesiones\/[^/]+\/citas$/, ...expect });
  }
}

const normalizePath = (p) => p.replace(/^\/api\/sesiones\/[^/]+/, '/api/sesiones/:id').replace(/\/citas\/[^/]+/, '/citas/:cita');
const cliente = (state) => state.clientes.find((c) => c.id === 'cliente-a');
const misCitas = (state) => state.citas.filter((c) => c.clienteId === 'cliente-a');

const results = [];
let browser, version = null;
const startedAt = new Date().toISOString();

async function runGroup(name, fn, { expected4xx = [] } = {}) {
  const group = { group: name, ok: false, checks: [], observed: {}, api: {}, pageErrors: [], consoleErrors: [], unexpectedConsoleErrors: [], network4xx: [] };
  results.push(group);
  const contexts = [];
  const t0 = Date.now();
  const newApp = async (viewport = { width: 1440, height: 900 }) => {
    const context = await browser.newContext({ viewport });
    context.setDefaultTimeout(6000);
    if (backendUrl) { // Same-origin app, but every API call goes to the isolated backend instead of the proxy target.
      await context.route('**/api/**', (route) => { const u = new URL(route.request().url()); return route.continue({ url: backendUrl + u.pathname + u.search }); });
    }
    contexts.push(context);
    const page = await context.newPage();
    page.on('pageerror', (e) => group.pageErrors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') group.consoleErrors.push(m.text()); });
    page.on('response', (r) => {
      const p = new URL(r.url()).pathname;
      if (!p.startsWith('/api/')) return;
      const key = `${r.request().method()} ${normalizePath(p)} ${r.status()}`;
      group.api[key] = (group.api[key] || 0) + 1;
      if (r.status() >= 400) group.network4xx.push({ method: r.request().method(), path: normalizePath(p), status: r.status() });
    });
    return new App(page);
  };
  const step = async (label, f) => {
    try { const v = await f(); group.checks.push({ check: label, ok: true }); return v; }
    catch (e) { group.checks.push({ check: label, ok: false, error: String(e.message || e).split('\n').slice(0, 6).join(' | ') }); throw new AbortGroup(label); }
  };
  const observe = (k, v) => { group.observed[k] = v; };
  try { await fn({ newApp, step, observe }); }
  catch (e) { if (!(e instanceof AbortGroup)) group.checks.push({ check: 'unexpected error', ok: false, error: String(e.stack || e).split('\n').slice(0, 6).join(' | ') }); }
  // Browser-level hygiene: no page errors; 4xx only the deliberate ones; console errors only their resource logs.
  const hygiene = [];
  const record = (label, f) => { try { f(); hygiene.push({ check: label, ok: true }); } catch (e) { hygiene.push({ check: label, ok: false, error: e.message.split('\n')[0] }); } };
  record('no pageerror', () => assert.deepEqual(group.pageErrors, []));
  record('4xx network responses are exactly the deliberate rejections', () => assert.deepEqual(group.network4xx, expected4xx));
  group.unexpectedConsoleErrors = group.consoleErrors.filter((t) => !(expected4xx.length && /Failed to load resource.*status of (\d{3})/.test(t) && expected4xx.some((x) => t.includes(String(x.status)))));
  record('no unexpected console.error', () => assert.deepEqual(group.unexpectedConsoleErrors, []));
  group.checks.push(...hygiene);
  group.ok = group.checks.every((c) => c.ok);
  group.seconds = Number(((Date.now() - t0) / 1000).toFixed(1));
  for (const c of contexts) await c.close().catch(() => {});
  console.log(`${group.ok ? 'PASS' : 'FAIL'} ${name} (${group.seconds}s)`);
  for (const c of group.checks) console.log(`  ${c.ok ? 'ok  ' : 'FAIL'} ${c.check}${c.error ? ' -> ' + c.error : ''}`);
}

const flows = {
  async bootstrap({ newApp, step, observe }) {
    const app = await newApp();
    const { state } = await step('app creates its own session through the real API', async () => {
      const boot = await app.bootstrap();
      assert.equal(boot.response.request().method(), 'POST');
      assert.ok(boot.response.status() === 200 || boot.response.status() === 201, 'create status ' + boot.response.status());
      assert.equal(await app.sessionId(), boot.state.id, 'localStorage holds API session id');
      observe('createStatus', boot.response.status());
      observe('sessionIdStored', true); observe('postSesionesDuringBootstrap', boot.creates);
      return boot;
    });
    await step('greeting shows the API client name, 0 points, no appointments', async () => {
      const me = cliente(state);
      await app.page.getByText(`Hola, ${me.nombre}`).waitFor();
      assert.equal(me.nombre, 'Lucía Andrade');
      assert.equal(await app.points(), me.puntos);
      assert.equal(await app.points(), 0);
      await app.page.getByText('Aún no tienes citas. Reserva tu primer turno.').waitFor();
      assert.equal(await app.cards().count(), 0);
      assert.equal(misCitas(state).length, 0);
      observe('greeting', `Hola, ${me.nombre}`); observe('points', 0); observe('appointments', 0);
    });
    await step('15 ene 10:30 and 11:00 show "Ocupado"; 10:00 and 11:30 stay free', async () => {
      await app.occupiedSlot('10:30').waitFor();
      await app.occupiedSlot('11:00').waitFor();
      assert.equal(await app.slot('10:30').count(), 0, '10:30 is not offered as free');
      assert.ok(await app.slot('10:00').isEnabled());
      assert.ok(await app.slot('11:30').isEnabled());
      const occupied = await app.occupiedSlots();
      const fromApi = state.citas.filter((c) => c.estado === 'PENDIENTE' || c.estado === 'CONFIRMADA').map((c) => c.inicio.slice(11, 16));
      assert.deepEqual(occupied, fromApi.sort());
      observe('occupiedSlots15Jan', occupied);
    });
    await step('no lab text anywhere in the customer UI', async () => {
      const hits = await app.labText();
      assert.deepEqual(hits, []);
      observe('labTextMatches', hits);
    });
  },

  async beneficio({ newApp, step, observe }) {
    const app = await newApp();
    await app.bootstrap();
    const seen = [];
    await step('reserve Básico 15 ene 09:00 -> 3 points immediately', async () => {
      const { state } = await app.reserve('Básico', '15 ene', '09:00');
      assert.equal(cliente(state).puntos, 3);
      await app.page.getByLabel('3 puntos').waitFor();
      assert.equal(await app.points(), 3);
      assert.equal(await app.cards().count(), 1);
      seen.push({ after: 'reserva 1', ui: await app.points(), api: cliente(state).puntos });
    });
    await step('cancel -> points stay 3', async () => {
      const { state } = await app.act(() => app.button('Cancelar reserva').click(), { path: /\/citas\/[^/]+\/cancelar$/ });
      await app.card('09:00').getByText('Cancelada').waitFor();
      assert.equal(cliente(state).puntos, 3);
      assert.equal(await app.points(), 3);
      seen.push({ after: 'cancelación 1', ui: await app.points(), api: cliente(state).puntos });
    });
    await step('repeat reserve -> 6 points, cancel -> still 6', async () => {
      const { state } = await app.reserve('Básico', null, '09:00');
      assert.equal(cliente(state).puntos, 6);
      assert.equal(await app.points(), 6);
      seen.push({ after: 'reserva 2', ui: await app.points(), api: cliente(state).puntos });
      const cancelled = await app.act(() => app.button('Cancelar reserva').click(), { path: /\/citas\/[^/]+\/cancelar$/ });
      assert.equal(cliente(cancelled.state).puntos, 6);
      assert.equal(await app.points(), 6);
      seen.push({ after: 'cancelación 2', ui: await app.points(), api: cliente(cancelled.state).puntos });
    });
    await step('"Canjear 5 puntos" -> 1 point and 1 corte de regalo', async () => {
      const { state } = await app.act(() => app.button('Canjear 5 puntos').click(), { path: /\/canjes$/ });
      await app.page.getByLabel('1 puntos').waitFor();
      assert.equal(await app.points(), 1);
      assert.equal(await app.gifts(), 1);
      assert.equal(cliente(state).puntos, 1);
      assert.equal(cliente(state).recompensas, 1);
      seen.push({ after: 'canje', ui: await app.points(), gifts: await app.gifts(), api: cliente(state).puntos });
    });
    await step('no appointment was ever paid or attended', async () => {
      const citas = misCitas(app.state);
      assert.equal(citas.length, 2);
      for (const c of citas) { assert.equal(c.estado, 'CANCELADA'); assert.equal(c.totalPagado, '0.00'); assert.deepEqual(c.pagos, []); }
      assert.equal(await app.page.getByText('Atendida').count(), 0);
      assert.equal(await app.cards().filter({ hasText: 'Cancelada' }).count(), 2);
      observe('appointments', citas.map((c) => ({ estado: c.estado, totalPagado: c.totalPagado, pagos: c.pagos.length })));
      observe('pointsTimeline', seen);
    });
  },

  async premium({ newApp, step, observe }) {
    const app = await newApp();
    await app.bootstrap();
    await step('reserve Básico 15 ene 10:00; pay anticipo $5.00 pays then confirms -> Confirmada', async () => {
      await app.reserve('Básico', '15 ene', '10:00');
      const card = app.card('10:00');
      await card.getByText('Pendiente de pago').waitFor();
      const { state } = await app.act(() => app.button('Pagar anticipo $5.00').click(), { path: /\/citas\/[^/]+\/confirmar$/ });
      await card.getByText('Confirmada', { exact: true }).waitFor();
      const cita = misCitas(state)[0];
      assert.equal(cita.estado, 'CONFIRMADA'); assert.equal(cita.totalPagado, '5.00'); assert.equal(cita.servicio, 'BASICO');
      observe('anticipoPaid', cita.totalPagado);
    });
    await step('change to Premium with empty pago adicional -> Premium, Total $10.00, board blocks only 10:00 of own slot', async () => {
      const card = app.card('10:00');
      await card.getByRole('button', { name: 'Cambiar servicio', exact: true }).click();
      await card.getByRole('radio', { name: /^Premium/ }).check();
      assert.equal(await card.getByLabel(/^Pago adicional/).inputValue(), '');
      const { state } = await app.act(() => card.getByRole('button', { name: 'Confirmar cambio de servicio', exact: true }).click(), { path: /\/cambiar-servicio$/ });
      await card.getByRole('heading', { name: 'Premium', exact: true }).waitFor();
      const text = normalize(await card.innerText());
      assert.match(text, /Total \$10\.00/);
      const cita = misCitas(state)[0];
      assert.equal(cita.servicio, 'PREMIUM'); assert.equal(cita.precioAcordado, '10.00');
      assert.equal(cita.finReservado.slice(11, 16), '10:30');
      const occupied = await app.occupiedSlots();
      assert.deepEqual(occupied, ['10:00', '10:30', '11:00']);
      assert.equal(occupied.includes('10:00') && !occupied.includes('09:30') && !occupied.includes('11:30'), true);
      observe('cardAfterChange', text);
      observe('occupiedAfterChange', occupied);
      observe('apiAfterChange', { servicio: cita.servicio, precioAcordado: cita.precioAcordado, finReservado: cita.finReservado, duracionReservada: cita.duracionReservada });
    });
    let pointsBefore;
    await step('Pagar saldo $5.00 -> fully paid', async () => {
      const card = app.card('10:00');
      pointsBefore = await app.points();
      const { state } = await app.act(() => app.button('Pagar saldo $5.00').click(), { path: /\/citas\/[^/]+\/pagos$/ });
      await card.getByText(/Saldo \$0\.00/).waitFor();
      const cita = misCitas(state)[0];
      assert.equal(cita.totalPagado, '10.00'); assert.equal(cita.saldoPendiente, '0.00');
      observe('afterSaldo', normalize(await card.innerText()));
    });
    await step('"✂ Simular atención · barbería" -> Atendida; points did not increase at attention', async () => {
      const card = app.card('10:00');
      const { state } = await app.act(() => app.button('✂ Simular atención · barbería').click(), { path: /\/citas\/[^/]+\/completar$/ });
      await card.getByText('Atendida', { exact: true }).waitFor();
      assert.equal(misCitas(state)[0].estado, 'COMPLETADA');
      const pointsAfter = await app.points();
      assert.equal(pointsAfter, pointsBefore);
      assert.equal(cliente(state).puntos, pointsBefore);
      observe('pointsBeforeAttention', pointsBefore); observe('pointsAfterAttention', pointsAfter);
      observe('finalCard', normalize(await card.innerText()));
    });
  },

  async protegido({ newApp, step, observe }) {
    const app = await newApp();
    await app.bootstrap();
    await step('Premium directly at 15 ene 10:00 is rejected visibly with the API message; state unchanged', async () => {
      const before = app.state;
      await app.service('Premium').click();
      await app.day('15 ene').click();
      await app.slot('10:00').click();
      const { body, state } = await app.act(() => app.reserveButton().click(), { path: /^\/api\/sesiones\/[^/]+\/citas$/, status: 409, refresh: true });
      assert.ok(body.mensaje, 'API gives a mensaje');
      const alert = app.page.getByRole('alert');
      await alert.waitFor();
      assert.equal(normalize(await alert.innerText()), `No se pudo reservar: ${body.mensaje}`);
      assert.deepEqual(state.citas.map((c) => c.id), before.citas.map((c) => c.id), 'follow-up GET: no new appointment');
      assert.equal(cliente(state).puntos, 0);
      assert.equal(await app.points(), 0);
      assert.equal(await app.cards().count(), 0);
      await app.page.getByText('Aún no tienes citas. Reserva tu primer turno.').waitFor();
      observe('rejectionStatus', 409); observe('alert', normalize(await alert.innerText())); observe('apiMensaje', body.mensaje);
      observe('citasAfter', state.citas.length);
    });
  },

  async persistencia({ newApp, step, observe }) {
    const app = await newApp();
    await app.bootstrap();
    const id = await app.sessionId();
    await step('reserve once, then reload keeps the same session (points + appointments)', async () => {
      await app.reserve('Básico', '15 ene', '09:00');
      assert.equal(await app.points(), 3);
      const reloaded = app.page.waitForResponse((r) => r.request().method() === 'GET' && new URL(r.url()).pathname === '/api/sesiones/' + id);
      await app.page.reload();
      const res = await reloaded;
      assert.equal(res.status(), 200);
      const state = await res.json();
      await app.pill.waitFor();
      assert.equal(await app.sessionId(), id);
      assert.equal(state.id, id);
      assert.equal(await app.points(), 3);
      assert.equal(cliente(state).puntos, 3);
      assert.equal(await app.cards().count(), 1);
      assert.equal(misCitas(state).length, 1);
      observe('sessionId', id); observe('pointsAfterReload', 3); observe('appointmentsAfterReload', 1);
    });
    await step('"Restablecer datos de demostración" returns to 0 points and no appointments (same session)', async () => {
      await app.button('Restablecer datos de demostración').click();
      const { state } = await app.act(() => app.button('Sí, restablecer').click(), { path: /\/reiniciar$/ });
      await app.page.getByText('Aún no tienes citas. Reserva tu primer turno.').waitFor();
      await app.page.getByLabel('0 puntos').waitFor();
      assert.equal(await app.points(), 0);
      assert.equal(await app.cards().count(), 0);
      assert.equal(cliente(state).puntos, 0);
      assert.equal(misCitas(state).length, 0);
      assert.equal(await app.sessionId(), id);
      assert.equal(await app.occupiedSlot('10:30').count(), 1);
      observe('afterReset', { points: 0, appointments: 0, sessionId: id });
    });
  },

  async responsive({ newApp, step, observe }) {
    const mobile = await newApp({ width: 375, height: 812 });
    await mobile.bootstrap();
    const shot = (app, name) => app.page.screenshot({ path: resolve(shotsDir, name), fullPage: false });
    const noOverflow = async (app, where) => {
      const o = await app.overflow();
      assert.ok(o.scrollWidth <= o.clientWidth, `${where}: horizontal overflow ${o.scrollWidth} > ${o.clientWidth}`);
      return o;
    };
    const overflows = {};
    await step('375px: tab bar visible, Reservar section primary controls visible and enabled, no overflow', async () => {
      await mobile.tabs.waitFor();
      assert.equal(await mobile.tab('Reservar').getAttribute('aria-current'), 'page');
      assert.equal(await mobile.page.getByRole('heading', { name: 'Reservar turno' }).isVisible(), true);
      assert.equal(await mobile.page.getByRole('heading', { name: 'Mis citas', exact: true }).isVisible(), false);
      const basico = mobile.service('Básico');
      assert.ok(await basico.isVisible() && await basico.isEnabled());
      await basico.click();
      await mobile.slot('09:00').click();
      const reserve = mobile.reserveButton();
      assert.ok(await reserve.isVisible() && await reserve.isEnabled());
      overflows.reservar = await noOverflow(mobile, 'Reservar');
      await shot(mobile, 'smoke-mobile-reservar.png');
    });
    await step('375px: reserving moves to Mis citas; "Pagar anticipo $5.00" visible and enabled; no overflow', async () => {
      await mobile.act(() => mobile.reserveButton().click(), { path: /^\/api\/sesiones\/[^/]+\/citas$/ });
      await mobile.page.getByRole('heading', { name: 'Mis citas', exact: true }).waitFor();
      assert.equal(await mobile.tab('Mis citas').getAttribute('aria-current'), 'page');
      assert.equal(await mobile.page.getByRole('heading', { name: 'Reservar turno' }).isVisible(), false);
      const pay = mobile.button('Pagar anticipo $5.00');
      assert.ok(await pay.isVisible() && await pay.isEnabled());
      overflows.misCitas = await noOverflow(mobile, 'Mis citas');
      await shot(mobile, 'smoke-mobile-mis-citas.png');
    });
    await step('375px: tab "Mis puntos" shows 3 points and enabled "Canjear 5 puntos"; no overflow', async () => {
      await mobile.tab('Mis puntos').click();
      assert.equal(await mobile.tab('Mis puntos').getAttribute('aria-current'), 'page');
      await mobile.page.getByRole('heading', { name: 'Mis puntos', exact: true }).waitFor();
      assert.equal(await mobile.page.getByRole('heading', { name: 'Mis citas', exact: true }).isVisible(), false);
      const redeem = mobile.button('Canjear 5 puntos');
      assert.ok(await redeem.isVisible() && await redeem.isEnabled());
      assert.equal(await mobile.points(), 3);
      overflows.misPuntos = await noOverflow(mobile, 'Mis puntos');
      await shot(mobile, 'smoke-mobile-mis-puntos.png');
    });
    await step('375px: tab bar switches back to Reservar', async () => {
      await mobile.tab('Reservar').click();
      assert.equal(await mobile.tab('Reservar').getAttribute('aria-current'), 'page');
      await mobile.page.getByRole('heading', { name: 'Reservar turno' }).waitFor();
      assert.equal(await mobile.page.getByRole('heading', { name: 'Mis puntos', exact: true }).isVisible(), false);
      observe('mobileViewport', '375x812'); observe('mobileOverflow', overflows);
    });
    const desktop = await newApp({ width: 1440, height: 900 });
    await desktop.bootstrap();
    await step('1440px: no tab bar, Reservar | Mis citas + Mis puntos in two columns, no overflow', async () => {
      await desktop.reserve('Básico', '15 ene', '09:00');
      assert.equal(await desktop.tabs.isVisible(), false);
      const reservar = await desktop.page.getByRole('heading', { name: 'Reservar turno' }).boundingBox();
      const citas = await desktop.page.getByRole('heading', { name: 'Mis citas', exact: true }).boundingBox();
      const puntos = await desktop.page.getByRole('heading', { name: 'Mis puntos', exact: true }).boundingBox();
      assert.ok(reservar && citas && puntos, 'all three sections visible');
      assert.ok(citas.x > reservar.x + 300, `second column starts right of first (${reservar.x} -> ${citas.x})`);
      assert.ok(Math.abs(citas.x - puntos.x) < 2, 'Mis citas and Mis puntos share the right column');
      assert.ok(puntos.y > citas.y, 'Mis puntos below Mis citas');
      const o = await noOverflow(desktop, '1440');
      await shot(desktop, 'smoke-desktop.png');
      observe('desktopViewport', '1440x900'); observe('desktopColumns', { reservarX: Math.round(reservar.x), citasX: Math.round(citas.x), puntosX: Math.round(puntos.x) });
      observe('desktopOverflow', o);
      observe('screenshots', ['smoke-mobile-reservar.png', 'smoke-mobile-mis-citas.png', 'smoke-mobile-mis-puntos.png', 'smoke-desktop.png']);
    });
  },

  async ambiente({ newApp, step, observe }) {
    const app = await newApp({ width: 1440, height: 900 });
    const page = app.page;
    const selector = page.getByRole('group', { name: 'Ambiente' });
    const option = (name) => selector.getByRole('button', { name, exact: true });
    const pressed = async () => (await Promise.all(['Control', 'Experimento'].map(async (n) => [n, await option(n).getAttribute('aria-pressed')]))).filter(([, v]) => v === 'true').map(([n]) => n);
    const stored = (k) => page.evaluate((key) => localStorage.getItem(key), k);
    const shot = (a, name) => a.page.screenshot({ path: resolve(shotsDir, name), fullPage: false });
    await step('first open: selector shows Control | Experimento with Experimento active (APLICACION/UNICO session)', async () => {
      const boot = await app.bootstrap();
      assert.equal(boot.state.modo, 'APLICACION');
      await option('Control').waitFor();
      assert.deepEqual(await pressed(), ['Experimento']);
      assert.equal(await option('Control').evaluate((el) => el.tagName), 'BUTTON');
      observe('experimentoSession', await app.sessionId());
    });
    await step('Experimento: reserve Básico 09:00 -> 3 points (defective alReservar)', async () => {
      const { state } = await app.reserve('Básico', '15 ene', '09:00');
      assert.equal(cliente(state).puntos, 3);
      await page.getByLabel('3 puntos').waitFor();
    });
    await step('switching to Control creates its own CONTROL/UNICO session: 0 points, no 09:00 appointment, neighbours busy', async () => {
      const { body } = await app.act(() => option('Control').click(), { path: /^\/api\/sesiones$/, status: 201 });
      assert.equal(body.modo, 'CONTROL'); assert.equal(body.escenario, 'UNICO');
      await page.getByLabel('0 puntos').waitFor();
      assert.deepEqual(await pressed(), ['Control']);
      assert.equal(misCitas(body).length, 0);
      await app.occupiedSlot('10:30').waitFor();
      await app.occupiedSlot('11:00').waitFor();
      assert.equal(await stored(CLAVE_CONTROL), body.id);
      assert.notEqual(await stored(CLAVE_CONTROL), await stored(CLAVE_SESION));
      assert.equal(await stored('barberbooking.ambiente'), 'CONTROL');
      observe('controlSession', body.id);
    });
    await step('Control: reserve -> 0 points; cancel -> 0; reserve, pay, confirm, pay balance -> still 0 until attention is simulated', async () => {
      let { state } = await app.reserve('Básico', '15 ene', '09:00');
      assert.equal(cliente(state).puntos, 0);
      assert.equal(await app.points(), 0);
      ({ state } = await app.act(() => app.button('Cancelar reserva').click(), { path: /\/cancelar$/ }));
      assert.equal(cliente(state).puntos, 0);
      assert.equal(await app.points(), 0);
      ({ state } = await app.reserve('Básico', '15 ene', '09:00'));
      ({ state } = await app.act(() => app.button('Pagar anticipo $5.00').click(), { path: /\/confirmar$/ }));
      ({ state } = await app.act(() => app.button('Pagar saldo $5.00').click(), { path: /\/pagos$/ }));
      assert.equal(cliente(state).puntos, 0);
      assert.equal(await app.points(), 0);
    });
    await step('Control: simulate attention -> +1 point (alCompletar), shown from the API', async () => {
      const { state } = await app.act(() => page.getByRole('button', { name: /Simular atención/ }).click(), { path: /\/completar$/ });
      assert.equal(cliente(state).puntos, 1);
      await page.getByLabel('1 puntos').waitFor();
      assert.equal(await app.points(), 1);
    });
    await step('back to Experimento reuses its session (no new POST): still 3 points and its own appointment; reload keeps the choice', async () => {
      const created = [];
      const onResponse = (r) => { if (r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/sesiones') created.push(r.url()); };
      page.on('response', onResponse);
      const { state } = await app.act(() => option('Experimento').click(), { method: 'GET', path: /^\/api\/sesiones\/[^/]+$/ });
      assert.equal(state.modo, 'APLICACION');
      assert.equal(cliente(state).puntos, 3);
      await page.getByLabel('3 puntos').waitFor();
      assert.deepEqual(await pressed(), ['Experimento']);
      assert.equal(await app.cards().count(), 1);
      await page.reload();
      await page.getByLabel('3 puntos').waitFor();
      assert.deepEqual(await pressed(), ['Experimento']);
      page.off('response', onResponse);
      assert.deepEqual(created, [], 'switching/reloading must not create sessions');
    });
    await step('reset affects only the active environment (Control reset; Experimento keeps 3 points)', async () => {
      await option('Control').click();
      await page.getByLabel('1 puntos').waitFor();
      const { state } = await app.act(async () => { await app.button('Restablecer datos de demostración').click(); await app.button('Sí, restablecer').click(); }, { path: /\/reiniciar$/ });
      assert.equal(state.modo, 'CONTROL');
      assert.equal(cliente(state).puntos, 0);
      await page.getByLabel('0 puntos').waitFor();
      await option('Experimento').click();
      await page.getByLabel('3 puntos').waitFor();
    });
    await step('selector is keyboard operable (focus + Enter) and has no horizontal overflow at 1440 and 375 px', async () => {
      await option('Control').focus();
      await page.keyboard.press('Enter');
      await page.getByLabel('0 puntos').waitFor();
      assert.deepEqual(await pressed(), ['Control']);
      const wide = await app.overflow();
      assert.ok(wide.scrollWidth <= wide.clientWidth);
      await shot(app, 'selector-desktop-1440.png');
      const mobile = await newApp({ width: 375, height: 812 });
      await mobile.bootstrap();
      await mobile.page.getByRole('group', { name: 'Ambiente' }).waitFor();
      const box = await mobile.page.getByRole('group', { name: 'Ambiente' }).boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= 375, 'selector fits within 375 px');
      const o = await mobile.overflow();
      assert.ok(o.scrollWidth <= o.clientWidth, `overflow ${o.scrollWidth} > ${o.clientWidth}`);
      await shot(mobile, 'selector-mobile-375.png');
      observe('screenshots', ['selector-desktop-1440.png', 'selector-mobile-375.png']);
    });
    await step('no lab text (CONTROL/APLICACION/RN-/diagnóstico) in the customer UI', async () => {
      assert.deepEqual(await app.labText(), []);
    });
  },
};

async function prerequisites() {
  const problems = [];
  try {
    const home = await fetch(url + '/', { signal: AbortSignal.timeout(4000) });
    if (!home.ok) problems.push(`Vite ${url}/ answered HTTP ${home.status}`);
  } catch (e) { problems.push(`Vite not reachable at ${url} (${e.cause?.code || e.message}). Start it: cd frontend && npm run dev`); }
  try {
    const api = await fetch((backendUrl || url) + '/api/sesiones/prerequisite-probe', { signal: AbortSignal.timeout(4000) });
    if (api.status !== 404 || !(api.headers.get('content-type') || '').includes('json')) problems.push(`API through Vite proxy answered HTTP ${api.status} (expected JSON 404 from the backend on 127.0.0.1:8080)`);
  } catch (e) { problems.push(`API not reachable through ${url}/api (${e.cause?.code || e.message}). Start it: cd backend && mvnw.cmd spring-boot:run`); }
  return problems;
}

const problems = await prerequisites();
if (problems.length) {
  console.error('PREREQUISITES MISSING (servers are not started by this script):\n - ' + problems.join('\n - '));
  process.exit(2);
}

await mkdir(shotsDir, { recursive: true });
try {
  browser = await chromium.launch();
  version = browser.version();
  for (const g of selected) await runGroup(g, flows[g], { expected4xx: g === 'protegido' ? [{ method: 'POST', path: '/api/sesiones/:id/citas', status: 409 }] : [] });
} catch (e) {
  console.error('Runner failure:', e);
  results.push({ group: 'runner', ok: false, checks: [{ check: 'runner', ok: false, error: String(e.stack || e) }] });
} finally {
  await browser?.close().catch(() => {});
}

const totals = {};
for (const g of results) for (const [k, v] of Object.entries(g.api || {})) totals[k] = (totals[k] || 0) + v;
const ok = results.length > 0 && results.every((g) => g.ok);
await writeFile(evidencePath, JSON.stringify({ probe: 'customer-app real-browser smoke', startedAt, finishedAt: new Date().toISOString(), url, browser: { name: 'chromium', version }, groupsRun: selected, ok, apiStatusCounts: totals, results }, null, 2) + '\n');
console.log(`${ok ? 'ALL CHECKS PASSED' : 'FAILED'} — groups: ${selected.join(', ')} — evidence: .tools/browser-evidence.json`);
process.exit(ok ? 0 : 1);
