import { useState } from 'react';
import { dinero, faltante, fechaLarga, hora, nombreServicio } from './format';
import type { Cita, Servicio } from './types';

const ESTADOS: Record<string, string> = {
  PENDIENTE: 'Pendiente de pago', CONFIRMADA: 'Confirmada', COMPLETADA: 'Atendida', CANCELADA: 'Cancelada',
};

export interface AccionesCita {
  pagarAnticipo: (cita: Cita) => void;
  cancelar: (cita: Cita) => void;
  pagarSaldo: (cita: Cita) => void;
  cambiarServicio: (cita: Cita, servicio: string, pagoAdicional: string) => Promise<boolean>;
  simularAtencion: (cita: Cita) => void;
}

interface MisCitasProps {
  citas: Cita[];
  catalogo: Servicio[];
  ocupado: boolean;
  acciones: AccionesCita;
  mostrarFaltante?: boolean;
}

export function MisCitas({ citas, catalogo, ocupado, acciones, mostrarFaltante = false }: MisCitasProps) {
  return (
    <section aria-labelledby="t-citas" className="tarjeta">
      <h2 id="t-citas">Mis citas</h2>
      {citas.length === 0
        ? <p className="vacio">Aún no tienes citas. Reserva tu primer turno.</p>
        : <div className="citas">{citas.map((c) => <CitaCard key={c.id} cita={c} catalogo={catalogo} ocupado={ocupado} acciones={acciones} mostrarFaltante={mostrarFaltante} />)}</div>}
    </section>
  );
}

interface CitaCardProps { cita: Cita; catalogo: Servicio[]; ocupado: boolean; acciones: AccionesCita; mostrarFaltante: boolean }

function CitaCard({ cita, catalogo, ocupado, acciones, mostrarFaltante }: CitaCardProps) {
  const [cambiando, setCambiando] = useState(false);
  const titulo = `titulo-${cita.id}`;
  return (
    <article className="cita" aria-labelledby={titulo}>
      <header className="cita-cabecera">
        <h3 id={titulo}>{nombreServicio(catalogo, cita.servicio)}</h3>
        <span className="estado" data-estado={cita.estado}>{ESTADOS[cita.estado] ?? cita.estado}</span>
      </header>
      <p className="cita-cuando">{fechaLarga(cita.inicio)} · <span className="cifra">{hora(cita.inicio)}–{hora(cita.finReservado)}</span></p>
      <dl className="importes">
        <Importe nombre="Total" valor={cita.precioAcordado} />
        <Importe nombre="Pagado" valor={cita.totalPagado} />
        <Importe nombre="Saldo" valor={cita.saldoPendiente} />
        {cita.estado === 'PENDIENTE' && <Importe nombre="Anticipo" valor={cita.anticipoRequerido} />}
      </dl>
      {cita.estado === 'PENDIENTE' && (
        <div className="botones">
          <button type="button" className="primario" disabled={ocupado} onClick={() => acciones.pagarAnticipo(cita)}>Pagar anticipo {dinero(cita.anticipoRequerido)}</button>
          <button type="button" className="secundario" disabled={ocupado} onClick={() => acciones.cancelar(cita)}>Cancelar reserva</button>
        </div>
      )}
      {cita.estado === 'CONFIRMADA' && (
        <>
          <div className="botones">
            {cita.saldoPendiente !== '0.00' && (
              <button type="button" className="primario" disabled={ocupado} onClick={() => acciones.pagarSaldo(cita)}>Pagar saldo {dinero(cita.saldoPendiente)}</button>
            )}
            <button type="button" className="secundario" aria-expanded={cambiando} disabled={ocupado} onClick={() => setCambiando(!cambiando)}>Cambiar servicio</button>
          </div>
          {cambiando && (
            <CambiarServicio cita={cita} catalogo={catalogo} ocupado={ocupado} mostrarFaltante={mostrarFaltante}
              onCambiar={async (servicio, extra) => { if (await acciones.cambiarServicio(cita, servicio, extra)) setCambiando(false); }}
              onCerrar={() => setCambiando(false)} />
          )}
          <div className="barberia">
            <p>Simulación: esto lo haría la barbería al terminar tu corte.</p>
            <button type="button" className="simulacion" disabled={ocupado} onClick={() => acciones.simularAtencion(cita)}>✂ Simular atención · barbería</button>
          </div>
        </>
      )}
    </article>
  );
}

function Importe({ nombre, valor }: { nombre: string; valor: string }) {
  return <div><dt>{nombre}</dt>{' '}<dd className="cifra">{dinero(valor)}</dd></div>;
}

interface CambiarServicioProps {
  cita: Cita; catalogo: Servicio[]; ocupado: boolean; mostrarFaltante: boolean;
  onCambiar: (servicio: string, pagoAdicional: string) => void;
  onCerrar: () => void;
}

function CambiarServicio({ cita, catalogo, ocupado, mostrarFaltante, onCambiar, onCerrar }: CambiarServicioProps) {
  const [servicio, setServicio] = useState<string | null>(null);
  const [adicional, setAdicional] = useState('');
  const destino = mostrarFaltante ? catalogo.find((s) => s.codigo === servicio) : undefined;
  const faltaAnticipo = destino ? faltante(destino.anticipo, cita.totalPagado) : '';
  const faltaCompleto = destino ? faltante(destino.precio, cita.totalPagado) : '';
  return (
    <form className="panel-cambio" onSubmit={(e) => { e.preventDefault(); if (servicio) onCambiar(servicio, adicional.trim()); }}>
      <fieldset disabled={ocupado}>
        <legend>Nuevo servicio</legend>
        {catalogo.map((s) => (
          <label key={s.codigo} className="opcion">
            <input type="radio" name={`servicio-${cita.id}`} checked={servicio === s.codigo} onChange={() => setServicio(s.codigo)} />
            <span>{s.nombre} · <span className="cifra">{dinero(s.precio)}</span> · <span className="cifra">{s.duracionMinutos} min</span></span>
          </label>
        ))}
        {destino && (
          <div className="faltante">
            <p>Para cubrir el anticipo de {destino.nombre} te faltan <strong className="cifra">{dinero(faltaAnticipo)}</strong></p>
            <p>Para pagarlo completo te faltan <strong className="cifra">{dinero(faltaCompleto)}</strong></p>
            <div className="botones">
              <button type="button" className="primario" onClick={() => onCambiar(destino.codigo, faltaAnticipo)}>Pagar anticipo y cambiar ({dinero(faltaAnticipo)})</button>
              <button type="button" className="primario" onClick={() => onCambiar(destino.codigo, faltaCompleto)}>Pagar todo y cambiar ({dinero(faltaCompleto)})</button>
            </div>
          </div>
        )}
        <label className="campo">Pago adicional (opcional)
          <input type="text" inputMode="decimal" placeholder="0.00" value={adicional} onChange={(e) => setAdicional(e.target.value)} />
        </label>
        <div className="botones">
          <button type="submit" className="primario" disabled={!servicio}>Confirmar cambio de servicio</button>
          <button type="button" className="secundario" onClick={onCerrar}>Cerrar</button>
        </div>
      </fieldset>
    </form>
  );
}
