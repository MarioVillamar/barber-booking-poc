import { useState } from 'react';
import { PizarraTurnos } from './PizarraTurnos';
import { dinero, fechaCorta } from './format';
import type { Sesion } from './types';

const DIAS = ['2026-01-15', '2026-01-16', '2026-01-17'];

interface ReservarProps {
  sesion: Sesion;
  ocupado: boolean;
  onReservar: (servicio: string, inicio: string) => Promise<boolean>;
}

export function Reservar({ sesion, ocupado, onReservar }: ReservarProps) {
  const [servicio, setServicio] = useState<string | null>(null);
  const [dia, setDia] = useState(DIAS[0]);
  const [hora, setHora] = useState<string | null>(null);
  const elegido = sesion.catalogo.find((s) => s.codigo === servicio);

  async function reservar() {
    if (!elegido || !hora) return;
    if (await onReservar(elegido.codigo, `${dia}T${hora}`)) setHora(null);
  }

  return (
    <section aria-labelledby="t-reservar" className="tarjeta">
      <h2 id="t-reservar">Reservar turno</h2>
      <ol className="pasos">
        <li>
          <h3><span className="paso">1</span>Servicio</h3>
          <div className="servicios" role="group" aria-label="Servicios">
            {sesion.catalogo.map((s) => (
              <button key={s.codigo} type="button" className="servicio" aria-pressed={servicio === s.codigo}
                disabled={ocupado} onClick={() => setServicio(s.codigo)}>
                <span className="servicio-nombre">{s.nombre}</span>
                <span className="cifra">{dinero(s.precio)}</span>
                <span className="cifra detalle">{s.duracionMinutos} min</span>
              </button>
            ))}
          </div>
        </li>
        <li>
          <h3><span className="paso">2</span>Día</h3>
          <div className="dias" role="group" aria-label="Días">
            {DIAS.map((d) => (
              <button key={d} type="button" className="dia" aria-pressed={dia === d} disabled={ocupado}
                onClick={() => { setDia(d); setHora(null); }}>{fechaCorta(d)}</button>
            ))}
          </div>
        </li>
        <li>
          <h3><span className="paso">3</span>Horario</h3>
          <PizarraTurnos dia={dia} citas={sesion.citas} seleccionado={hora} deshabilitado={ocupado} onElegir={setHora} />
        </li>
      </ol>
      {elegido && hora
        ? <button type="button" className="primario ancho" disabled={ocupado} onClick={reservar}>Reservar {hora} · {dinero(elegido.precio)}</button>
        : <p className="ayuda">Elige un servicio y un horario para reservar.</p>}
    </section>
  );
}
