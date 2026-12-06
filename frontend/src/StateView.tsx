import type { Sesion } from './types';

export function StateView({ session }: { session: Sesion }) {
  const diagnostic = session.diagnostico;
  return <>
    <section className="panel" aria-labelledby="diagnostic-title">
      <h2 id="diagnostic-title"><span className="number">03</span> Observar y contrastar</h2>
      <div className="diagnostics">
        <article><h3>Esperado · hipótesis PRD</h3><p>{diagnostic.esperado}</p></article>
        <article><h3>Observado · API</h3><p>{diagnostic.observado}</p></article>
        <article><h3>Impacto y beneficio indebido · API</h3><p>{diagnostic.impacto}</p></article>
      </div>
      <h3>Reglas violadas según el backend</h3>
      {diagnostic.violaciones.length ? (
        <ul className="violations">
          {diagnostic.violaciones.map((v, index) => (
            <li key={index}><strong>{v.regla} · {v.citaId}</strong> — {v.detalle}</li>
          ))}
        </ul>
      ) : <p>Sin violaciones reportadas en este snapshot.</p>}
    </section>

    <section className="panel">
      <h2>Catálogo de referencia</h2>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Catálogo desplazable">
        <table>
          <caption>Valores correctos publicados por la API; no calculados en React</caption>
          <thead><tr>
            <th scope="col">Servicio</th>
            <th scope="col">Precio USD</th>
            <th scope="col">Duración</th>
            <th scope="col">Puntos de referencia</th>
          </tr></thead>
          <tbody>{session.catalogo.map(s => (
            <tr key={s.codigo}>
              <th scope="row">{s.nombre}</th>
              <td>{s.precio}</td>
              <td>{s.duracionMinutos} min</td>
              <td>{s.puntos}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </section>

    <section className="panel">
      <h2>Clientes y fidelización</h2>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Clientes desplazables">
        <table>
          <caption>Saldos y recompensas registrados</caption>
          <thead><tr>
            <th scope="col">Cliente</th>
            <th scope="col">Puntos</th>
            <th scope="col">Recompensas</th>
          </tr></thead>
          <tbody>{session.clientes.map(c => (
            <tr key={c.id}>
              <th scope="row">{c.nombre}<small>{c.id}</small></th>
              <td>{c.puntos}</td>
              <td>{c.recompensas}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </section>

    <section className="panel">
      <h2>Agenda y condiciones de las citas</h2>
      <p>El fin reservado y el requerido son distintos datos del backend. Revise RN-03 en el diagnóstico para los solapamientos reales.</p>
      {!session.citas.length ? (
        <p className="empty-inline">Agenda vacía. Reserve una cita para observar sus condiciones.</p>
      ) : <>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Agenda desplazable">
          <table>
            <caption>Agenda completa · incluye estados terminales como evidencia</caption>
            <thead><tr>
              {['Cita / cliente', 'Barbero', 'Servicio / estado', 'Inicio local',
                'Fin reservado', 'Fin requerido', 'Duración reservada / requerida'].map(h => (
                <th scope="col" key={h}>{h}</th>
              ))}
            </tr></thead>
            <tbody>{session.citas.map(c => (
              <tr key={c.id}>
                <th scope="row">{c.id}<small>{c.clienteId}</small></th>
                <td>{c.barberoId}</td>
                <td>{c.servicio}<small>{c.estado}</small></td>
                <td>{c.inicio}</td>
                <td>{c.finReservado}</td>
                <td>{c.finRequerido}</td>
                <td>{c.duracionReservada} / {c.duracionRequerida} min</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Condiciones económicas desplazables">
          <table>
            <caption>Condiciones económicas · todos los importes en USD</caption>
            <thead><tr>
              {['Cita', 'Precio registrado', 'Precio correcto', 'Anticipo requerido',
                'Total pagado', 'Saldo pendiente', 'Pagos individuales'].map(h => (
                <th scope="col" key={h}>{h}</th>
              ))}
            </tr></thead>
            <tbody>{session.citas.map(c => (
              <tr key={c.id}>
                <th scope="row">{c.id}</th>
                <td>{c.precioAcordado}</td>
                <td>{c.precioCorrecto}</td>
                <td>{c.anticipoRequerido}</td>
                <td>{c.totalPagado}</td>
                <td>{c.saldoPendiente}</td>
                <td>{c.pagos.length ? (
                  <ul>{c.pagos.map((p, i) => <li key={i}>{p.monto}</li>)}</ul>
                ) : 'Sin pagos'}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </>}
    </section>
  </>;
}
