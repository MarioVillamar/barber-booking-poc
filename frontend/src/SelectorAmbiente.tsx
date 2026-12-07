import { AMBIENTES } from './api';
import type { Ambiente } from './api';

const NOMBRES: Record<Ambiente, string> = { CONTROL: 'Control', EXPERIMENTO: 'Experimento' };

interface Props { ambiente: Ambiente; ocupado: boolean; onCambiar: (ambiente: Ambiente) => void }

/** Alterna entre las sesiones Control y Experimento; cada ambiente conserva sus propios datos en el backend. */
export function SelectorAmbiente({ ambiente, ocupado, onCambiar }: Props) {
  return (
    <div className="ambiente" role="group" aria-label="Ambiente">
      <span className="ambiente-etiqueta" aria-hidden="true">Ambiente:</span>
      {AMBIENTES.map((a) => (
        <button key={a} type="button" aria-pressed={ambiente === a} disabled={ocupado} onClick={() => onCambiar(a)}>
          {NOMBRES[a]}
        </button>
      ))}
    </div>
  );
}
