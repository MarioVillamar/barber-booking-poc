import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { request } from './api';
import { modos } from './types';
import type { Modo, Sesion } from './types';
import { StateView } from './StateView';

interface Evidence { action: string; before: Sesion | null; after: Sesion | null; result: string }
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label>{label}{children}</label>;
}
const guides = {
  CONTROL: 'Repita las mismas operaciones del experimento en una sesión independiente. Para comparar herencia/polimorfismo en C, reserve dos básicos, pague 10.00 y confirme cada uno antes de completarlos.',
  ABSTRACCION: 'Escenario C: reserve cinco básicos en horarios disponibles, cancele cada reserva sin pagos y solicite canje. Observe el origen de los puntos.',
  ENCAPSULAMIENTO: 'Escenario B: cambie cita-1 a premium sin pago adicional. Consulte las condiciones, pague el saldo registrado y complete. Repita en CONTROL/B.',
  HERENCIA: 'Escenario C: complete los dos básicos ya confirmados y pagados; después solicite canje. Repita las operaciones equivalentes en CONTROL/C.',
  POLIMORFISMO: 'Escenario C: complete los dos básicos ya confirmados y pagados; después solicite canje. La causa Java difiere de herencia. Repita en CONTROL/C.',
} as const;

export function App() {
  const [mode, setMode] = useState<Modo>('CONTROL');
  const [controlScenario, setControlScenario] = useState('C');
  const [session, setSession] = useState<Sesion | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('Sin sesión. Cree un experimento para comenzar.');
  const [history, setHistory] = useState<Evidence[]>([]);
  const [appointment, setAppointment] = useState('');
  const [client, setClient] = useState('cliente-a');
  const [barber, setBarber] = useState('barbero-1');
  const [service, setService] = useState('BASICO');
  const [start, setStart] = useState('2026-01-15T12:00');
  const [amount, setAmount] = useState('5.00');
  const [newService, setNewService] = useState('PREMIUM');
  const [additional, setAdditional] = useState('');
  const scenario = mode === 'CONTROL' ? controlScenario : mode === 'ENCAPSULAMIENTO' ? 'B' : 'C';
  const selected = session?.citas.find(c => c.id === appointment);
  const latest = history[0];

  function accept(next: Sesion) {
    setSession(next);
    setAppointment(current => next.citas.some(c => c.id === current) ? current : next.citas[0]?.id ?? '');
    setClient(current => next.clientes.some(c => c.id === current) ? current : next.clientes[0]?.id ?? '');
    setBarber(current => next.barberos.some(b => b.id === current) ? current : next.barberos[0]?.id ?? '');
  }

  async function run(action: string, path: string, body?: object) {
    const before = session;
    const operation = (body === undefined ? 'GET ' : 'POST ') + '/api/sesiones' + path;
    setBusy(true); setError(''); setStatus('Enviando solicitud…');
    let after: Sesion | null = null;
    let result = '';
    try {
      after = await request(path, body);
      accept(after);
      result = action;
      setStatus(result);
    } catch (failure) {
      result = failure instanceof Error ? failure.message : 'No se pudo ejecutar la solicitud.';
      // Incluso ante error de red la mutación pudo llegar al servidor: consultar, no inferir.
      if (before) {
        try { after = await request('/' + encodeURIComponent(before.id)); accept(after); }
        catch { result += ' No se pudo actualizar: el estado visible es el último conocido, no verificado después de la acción.'; }
      }
      setError(result); setStatus('Operación sin éxito confirmado.');
    } finally {
      setHistory(current => [{action: operation, before, after, result}, ...current]);
      setBusy(false);
    }
  }
  function submit(event: FormEvent, action: string, path: string, body: object) {
    event.preventDefault(); void run(action, path, body);
  }
  const root = session ? '/' + encodeURIComponent(session.id) : '';
  const citaPath = root + '/citas/' + encodeURIComponent(appointment);
  const serviceOptions = session?.catalogo.map(s => <option key={s.codigo} value={s.codigo}>{s.nombre}</option>);

  return <>
    <header className="masthead"><div><p className="eyebrow">MINI POC · ORIENTACIÓN A OBJETOS</p><h1>BarberBooking<span>Laboratorio de decisiones</span></h1></div><p className="lab-tag">B / Cambio de servicio<br/>C / Fidelización</p></header>
    <main>
      <aside className="notice"><strong>Un defecto por sesión.</strong> Datos ficticios, pagos simulados y memoria local. Los fallos son el objeto de estudio: solo Java decide las reglas.</aside>
      <section aria-labelledby="setup-title" className="panel">
        <h2 id="setup-title"><span className="number">01</span> Preparar el experimento</h2>
        <fieldset disabled={busy} className="setup"><legend>Configuración de la próxima sesión</legend>
          <Field label="Modo"><select value={mode} onChange={e => setMode(e.target.value as Modo)}>{Object.entries(modos).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></Field>
          <Field label="Escenario"><select value={scenario} disabled={mode !== 'CONTROL'} onChange={e => setControlScenario(e.target.value)}><option value="B">B · Cambio de servicio</option><option value="C">C · Fidelización</option></select></Field>
          <button onClick={() => void run('Sesión creada.', '', {modo: mode, escenario: scenario})}>Crear sesión</button>
          <button className="secondary" disabled={!session} onClick={() => void run('Fixture reiniciado.', root + '/reiniciar', {})}>Reiniciar sesión actual</button>
        </fieldset>
        <p className="guide">{guides[mode]}</p>
        <p className="muted">Comparación: elija CONTROL y el mismo escenario, cree otra sesión y repita las acciones. La evidencia anterior se conserva abajo; CONTROL/C empieza vacío.</p>
      </section>
      <div className="feedback" aria-busy={busy}><p role="status">{busy ? 'Procesando… Espere antes de otra operación.' : status}</p>{error && <p role="alert" className="error">{error}</p>}</div>
      {!session && <section className="empty"><h2>Su banco de pruebas está listo</h2><p>Seleccione un modo y cree una sesión. Aún no hay observaciones del backend.</p></section>}
      {session && <>
        <div className="session-heading"><h2>Sesión activa · {session.modo} / {session.escenario}</h2><code>{session.id}</code><button className="secondary" disabled={busy} onClick={() => void run('Estado consultado.', root)}>Consultar estado real</button></div>
        <section className="panel" aria-labelledby="actions-title"><h2 id="actions-title"><span className="number">02</span> Ejecutar operaciones</h2>
          <p>Los controles no filtran elegibilidad: intente una operación y observe la decisión real del backend.</p>
          <fieldset disabled={busy}><legend>Cliente de reserva y canje</legend><Field label="Cliente"><select value={client} onChange={e => setClient(e.target.value)}>{session.clientes.map(c => <option key={c.id} value={c.id}>{c.nombre} · {c.id}</option>)}</select></Field></fieldset>
          <div className="actions-grid">
            <form onSubmit={e => submit(e, 'Reserva registrada.', root + '/citas', {clienteId: client, barberoId: barber, servicio: service, inicio: start})}><fieldset disabled={busy}><legend>Nueva reserva</legend>
              <Field label="Barbero"><select value={barber} onChange={e => setBarber(e.target.value)}>{session.barberos.map(b => <option key={b.id} value={b.id}>{b.nombre}</option>)}</select></Field>
              <Field label="Servicio de reserva"><select value={service} onChange={e => setService(e.target.value)}>{serviceOptions}</select></Field>
              <Field label="Inicio local"><input type="datetime-local" required value={start} onChange={e => setStart(e.target.value)}/></Field><button>Reservar</button>
            </fieldset></form>
            <div><fieldset disabled={busy}><legend>Cita sobre la que actuar</legend><Field label="Cita seleccionada"><select value={appointment} onChange={e => setAppointment(e.target.value)}>{!session.citas.length && <option value="">No hay citas</option>}{session.citas.map(c => <option key={c.id} value={c.id}>{c.id} · {c.clienteId} · {c.estado}</option>)}</select></Field></fieldset>
              <fieldset disabled={busy || !selected}><legend>Pago y transición</legend>
                <form onSubmit={e => submit(e, 'Pago registrado.', citaPath + '/pagos', {monto: amount})}><Field label="Monto USD (cadena decimal)"><input required type="text" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)}/></Field><button>Registrar pago</button></form>
                <div className="button-row">{['confirmar','cancelar','completar'].map(action => <button className="secondary" key={action} onClick={() => void run('Operación ' + action + ' registrada.', citaPath + '/' + action, {})}>{action[0].toUpperCase() + action.slice(1)}</button>)}</div>
              </fieldset>
            </div>
            <form onSubmit={e => submit(e, 'Cambio de servicio registrado.', citaPath + '/cambiar-servicio', {servicio: newService, ...(additional === '' ? {} : {pagoAdicional: additional})})}><fieldset disabled={busy || !selected}><legend>Cambiar servicio</legend>
              <Field label="Nuevo servicio"><select value={newService} onChange={e => setNewService(e.target.value)}>{serviceOptions}</select></Field>
              <Field label="Pago adicional USD (opcional)"><input type="text" inputMode="decimal" placeholder="Omitido" value={additional} onChange={e => setAdditional(e.target.value)}/></Field><button>Cambiar servicio</button>
            </fieldset></form>
          </div>
          <button disabled={busy || !client} onClick={() => void run('Canje registrado.', root + '/clientes/' + encodeURIComponent(client) + '/canjes', {})}>Canjear recompensa</button>
        </section>
        <StateView session={session}/>
      </>}
      <section className="panel" aria-labelledby="evidence-title"><h2 id="evidence-title"><span className="number">04</span> Evidencia de cada operación</h2><p>Snapshots de la API sin reconstrucción local. Tras un rechazo se consulta GET; un fallo de consulta se identifica como no verificado.</p>
        {!latest ? <p>No hay operaciones registradas.</p> : <>
          <p><strong>Última solicitud:</strong> {latest.action} — {latest.result}</p>
          <div className="evidence-grid">{(['before','after'] as const).map((key,index) => <details key={key} open><summary>{index === 0 ? 'ANTES · último snapshot conocido' : latest.after ? 'DESPUÉS · snapshot verificado' : 'DESPUÉS · sin snapshot verificado'}</summary><pre data-testid={index === 0 ? 'antes' : 'despues'}>{latest[key] ? JSON.stringify(latest[key], null, 2) : 'Sin snapshot verificado'}</pre></details>)}</div>
          {history.slice(1).map((entry,index) => <details key={history.length - index}><summary>Operación anterior {history.length - index - 1} · {entry.action}</summary><p>{entry.result}</p><div className="evidence-grid"><pre>ANTES{ '\n' }{JSON.stringify(entry.before,null,2)}</pre><pre>DESPUÉS{ '\n' }{entry.after ? JSON.stringify(entry.after,null,2) : 'Sin snapshot verificado'}</pre></div></details>)}
        </>}
      </section>
    </main><footer>BarberBooking · Mini POC académica · USD · Fechas locales de Quito · Sin persistencia</footer>
  </>;
}
