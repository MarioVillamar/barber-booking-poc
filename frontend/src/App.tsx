import { useEffect, useState } from 'react';
import { abrirSesion, ambienteGuardado, guardarAmbiente, request } from './api';
import type { Ambiente } from './api';
import { SelectorAmbiente } from './SelectorAmbiente';
import { MisCitas } from './MisCitas';
import type { AccionesCita } from './MisCitas';
import { MisPuntos } from './MisPuntos';
import { Reservar } from './Reservar';
import type { Cita, Sesion } from './types';

const CLIENTE = 'cliente-a';
const BARBERO = 'barbero-1';
type Seccion = 'reservar' | 'citas' | 'puntos';
const SECCIONES: { id: Seccion; nombre: string }[] = [
  { id: 'reservar', nombre: 'Reservar' }, { id: 'citas', nombre: 'Mis citas' }, { id: 'puntos', nombre: 'Mis puntos' },
];

/** Error cuyo texto ya está redactado para el cliente y se muestra tal cual. */
class AvisoCompleto extends Error {}

export function App() {
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [errorInicial, setErrorInicial] = useState('');
  const [intento, setIntento] = useState(0);
  const [pendiente, setPendiente] = useState(false);
  const [exito, setExito] = useState('');
  const [fallo, setFallo] = useState('');
  const [seccion, setSeccion] = useState<Seccion>('reservar');
  const [confirmandoReinicio, setConfirmandoReinicio] = useState(false);
  const [ambiente, setAmbiente] = useState<Ambiente>(ambienteGuardado);

  useEffect(() => {
    let vigente = true;
    setErrorInicial('');
    abrirSesion(ambiente).then(
      (s) => { if (vigente) setSesion(s); },
      (e: Error) => { if (vigente) setErrorInicial(e.message); },
    );
    return () => { vigente = false; };
  }, [ambiente, intento]);

  function cambiarAmbiente(nuevo: Ambiente) {
    if (nuevo === ambiente) return;
    guardarAmbiente(nuevo);
    setSesion(null);
    setExito('');
    setFallo('');
    setConfirmandoReinicio(false);
    setAmbiente(nuevo);
  }

  if (!sesion) {
    return (
      <main className="arranque">
        <p className="marca">Filo · barbería</p>
        <SelectorAmbiente ambiente={ambiente} ocupado={false} onCambiar={cambiarAmbiente} />
        {errorInicial
          ? <><p role="alert">No pudimos abrir tu agenda: {errorInicial}</p><button type="button" className="primario" onClick={() => setIntento(intento + 1)}>Reintentar</button></>
          : <p role="status">Cargando tu agenda…</p>}
      </main>
    );
  }

  const base = '/' + sesion.id;
  const yo = sesion.clientes.find((c) => c.id === CLIENTE);
  const misCitas = sesion.citas.filter((c) => c.clienteId === CLIENTE).sort((a, b) => a.inicio.localeCompare(b.inicio));

  /** Ejecuta una acción: bloquea controles, muestra éxito o el rechazo del backend y refresca con GET si falla. */
  async function ejecutar(accion: string, mensajeExito: string, operacion: () => Promise<Sesion>) {
    setPendiente(true);
    setExito('');
    setFallo('');
    setConfirmandoReinicio(false);
    try {
      setSesion(await operacion());
      setExito(mensajeExito);
      return true;
    } catch (e) {
      const motivo = e instanceof Error ? e.message : 'Error desconocido.';
      setFallo(e instanceof AvisoCompleto ? motivo : `No se pudo ${accion}: ${motivo}`);
      try { setSesion(await request(base)); } catch { /* se conserva la última vista */ }
      return false;
    } finally {
      setPendiente(false);
    }
  }

  const rutaCita = (c: Cita, accion: string) => `${base}/citas/${c.id}/${accion}`;
  const acciones: AccionesCita = {
    pagarAnticipo: (c) => void ejecutar('pagar el anticipo', 'Anticipo pagado y reserva confirmada', async () => {
      await request(rutaCita(c, 'pagos'), { monto: c.anticipoRequerido });
      try { return await request(rutaCita(c, 'confirmar'), {}); }
      catch (e) { throw new AvisoCompleto(`El pago quedó registrado, pero no se pudo confirmar la reserva: ${e instanceof Error ? e.message : ''}`); }
    }),
    cancelar: (c) => void ejecutar('cancelar la reserva', 'Reserva cancelada', () => request(rutaCita(c, 'cancelar'), {})),
    pagarSaldo: (c) => void ejecutar('pagar el saldo', 'Saldo pagado', () => request(rutaCita(c, 'pagos'), { monto: c.saldoPendiente })),
    cambiarServicio: (c, servicio, pagoAdicional) => ejecutar('cambiar el servicio', 'Servicio cambiado',
      () => request(rutaCita(c, 'cambiar-servicio'), pagoAdicional === '' ? { servicio } : { servicio, pagoAdicional })),
    simularAtencion: (c) => void ejecutar('simular la atención', 'Cita atendida', () => request(rutaCita(c, 'completar'), {})),
  };

  async function reservar(servicio: string, inicio: string) {
    const creada = await ejecutar('reservar', 'Reserva creada',
      () => request(`${base}/citas`, { clienteId: CLIENTE, barberoId: BARBERO, servicio, inicio }));
    if (creada) setSeccion('citas');
    return creada;
  }

  return (
    <>
      <header className="cabecera">
        <p className="marca">Filo · barbería</p>
        <p className="saludo">{`Hola, ${yo?.nombre ?? ''}`}</p>
        <SelectorAmbiente ambiente={ambiente} ocupado={pendiente} onCambiar={cambiarAmbiente} />
        <p className="pildora" aria-label={`${yo?.puntos ?? 0} puntos`}>★ {yo?.puntos ?? 0} pts</p>
      </header>
      <div className="avisos">
        <p role="status" className={exito && !pendiente ? 'aviso ok' : 'aviso'}>{pendiente ? 'Procesando…' : exito}</p>
        {fallo && <p role="alert" className="aviso error">{fallo}</p>}
      </div>
      <main className="contenido">
        <div className="seccion" data-activa={seccion === 'reservar'}>
          <Reservar sesion={sesion} ocupado={pendiente} onReservar={reservar} />
        </div>
        <div className="columna">
          <div className="seccion" data-activa={seccion === 'citas'}>
            <MisCitas citas={misCitas} catalogo={sesion.catalogo} ocupado={pendiente} acciones={acciones} mostrarFaltante={ambiente === 'CONTROL'} />
          </div>
          <div className="seccion" data-activa={seccion === 'puntos'}>
            {yo && <MisPuntos cliente={yo} ocupado={pendiente}
              onCanjear={() => void ejecutar('canjear los puntos', 'Canje realizado', () => request(`${base}/clientes/${CLIENTE}/canjes`, {}))} />}
          </div>
        </div>
      </main>
      <footer className="pie">
        {confirmandoReinicio ? (
          <p>
            Se borrarán tus citas y puntos de este espacio de prueba.{' '}
            <button type="button" className="enlace" disabled={pendiente}
              onClick={() => void ejecutar('restablecer los datos', 'Datos restablecidos', () => request(`${base}/reiniciar`, {}))}>Sí, restablecer</button>{' '}
            <button type="button" className="enlace" onClick={() => setConfirmandoReinicio(false)}>Mantener datos</button>
          </p>
        ) : <button type="button" className="enlace" disabled={pendiente} onClick={() => setConfirmandoReinicio(true)}>Restablecer datos de demostración</button>}
      </footer>
      <nav className="tabs" aria-label="Secciones">
        {SECCIONES.map((s) => (
          <button key={s.id} type="button" aria-current={seccion === s.id ? 'page' : undefined} onClick={() => setSeccion(s.id)}>{s.nombre}</button>
        ))}
      </nav>
    </>
  );
}
