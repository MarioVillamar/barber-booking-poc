import type { Cita } from './types';

const HORARIOS = Array.from({ length: 19 }, (_, i) => {
  const minutos = 9 * 60 + i * 30;
  return String(Math.floor(minutos / 60)).padStart(2, '0') + ':' + String(minutos % 60).padStart(2, '0');
});

interface PizarraTurnosProps {
  dia: string;
  citas: Cita[];
  seleccionado: string | null;
  deshabilitado: boolean;
  onElegir: (hora: string) => void;
}

/** Solo refleja el estado del servidor: ocupado = inicio dentro de [inicio, finReservado) de una cita pendiente o confirmada. */
function estaOcupado(citas: Cita[], dia: string, hora: string) {
  const instante = `${dia}T${hora}`;
  return citas.some((c) => (c.estado === 'PENDIENTE' || c.estado === 'CONFIRMADA')
    && c.inicio.slice(0, 16) <= instante && instante < c.finReservado.slice(0, 16));
}

export function PizarraTurnos({ dia, citas, seleccionado, deshabilitado, onElegir }: PizarraTurnosProps) {
  return (
    <div className="pizarra" role="group" aria-label="Horarios disponibles">
      {HORARIOS.map((hora) => {
        const ocupado = estaOcupado(citas, dia, hora);
        return (
          <button key={hora} type="button" className="turno" aria-pressed={seleccionado === hora}
            disabled={ocupado || deshabilitado} onClick={() => onElegir(hora)}>
            {ocupado ? <><s>{hora}</s><span className="turno-estado">Ocupado</span></> : hora}
          </button>
        );
      })}
    </div>
  );
}
