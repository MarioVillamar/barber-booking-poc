import type { Cliente } from './types';

interface MisPuntosProps {
  cliente: Cliente;
  ocupado: boolean;
  onCanjear: () => void;
}

export function MisPuntos({ cliente, ocupado, onCanjear }: MisPuntosProps) {
  return (
    <section aria-labelledby="t-puntos" className="tarjeta">
      <h2 id="t-puntos">Mis puntos</h2>
      <div className="puntos">
        <div className="puntos-numero" role="group" aria-label="Puntos acumulados">
          <span className="cifra">{cliente.puntos}</span>
          <span className="puntos-unidad">puntos</span>
        </div>
        <p className="regalos"><span>Cortes de regalo</span> <strong className="cifra">{cliente.recompensas}</strong></p>
      </div>
      <p className="ayuda">5 puntos = 1 corte básico de regalo</p>
      <button type="button" className="primario ancho" disabled={ocupado} onClick={onCanjear}>Canjear 5 puntos</button>
    </section>
  );
}
