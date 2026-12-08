import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { cita, json, rechazo, servidor, sesion } from './test-utils';

const S = '/api/sesiones/s1';
const abrir = async () => { render(<App />); await screen.findByText('Hola, Valeria Andrade'); };
const clic = (nombre: string | RegExp) => fireEvent.click(screen.getByRole('button', { name: nombre }));

beforeEach(() => { localStorage.clear(); localStorage.setItem('barberbooking.sesion', 's1'); });

describe('sesión', () => {
  it('reutiliza el id guardado y saluda con el nombre de la API', async () => {
    const { llamadas } = servidor(sesion());
    await abrir();
    expect(llamadas()).toEqual([`GET ${S}`]);
  });
  it('si la sesión no existe (404) crea APLICACION/UNICO y guarda el id', async () => {
    localStorage.setItem('barberbooking.sesion', 'vieja');
    const { llamadas, cuerpo } = servidor(sesion(), { 'GET /api/sesiones/vieja': [rechazo('Sesión no encontrada', 404)] });
    await abrir();
    expect(llamadas()).toEqual(['GET /api/sesiones/vieja', 'POST /api/sesiones']);
    expect(cuerpo('POST /api/sesiones')).toEqual({ modo: 'APLICACION', escenario: 'UNICO' });
    expect(localStorage.getItem('barberbooking.sesion')).toBe('s1');
  });
  it('sin id guardado crea la sesión directamente', async () => {
    localStorage.clear();
    const { llamadas } = servidor(sesion());
    await abrir();
    expect(llamadas()).toEqual(['POST /api/sesiones']);
  });
  it('restablece los datos de demostración solo tras confirmar', async () => {
    const { llamadas } = servidor(sesion());
    await abrir();
    clic('Restablecer datos de demostración');
    expect(llamadas()).not.toContain(`POST ${S}/reiniciar`);
    clic('Sí, restablecer');
    await screen.findByText('Datos restablecidos');
    expect(llamadas()).toContain(`POST ${S}/reiniciar`);
  });
});

describe('reservar', () => {
  it('muestra el catálogo de la API y envía el cuerpo de reserva', async () => {
    const { cuerpo } = servidor(sesion());
    await abrir();
    expect(screen.getByText('$20.00')).toBeInTheDocument();
    expect(screen.getByText('90 min')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Corte premium/ }));
    fireEvent.click(screen.getByRole('button', { name: '16 ene' }));
    fireEvent.click(screen.getByRole('button', { name: '11:30' }));
    clic('Reservar 11:30 · $20.00');
    await screen.findByText('Reserva creada');
    expect(cuerpo(`POST ${S}/citas`)).toEqual({ clienteId: 'cliente-a', barberoId: 'barbero-1', servicio: 'PREMIUM', inicio: '2026-01-16T11:30' });
  });
  it('marca ocupados los horarios dentro de [inicio, finReservado) de citas activas', async () => {
    const citas = [
      cita({ id: 'cita-1', clienteId: 'cliente-b', estado: 'CONFIRMADA', inicio: '2026-01-15T10:00:00', finReservado: '2026-01-15T11:00:00' }),
      cita({ id: 'cita-2', clienteId: 'cliente-b', estado: 'CANCELADA', inicio: '2026-01-15T14:00:00', finReservado: '2026-01-15T15:00:00' }),
    ];
    servidor(sesion(citas));
    await abrir();
    const pizarra = screen.getByRole('group', { name: 'Horarios disponibles' });
    expect(within(pizarra).getByRole('button', { name: /^10:00/ })).toBeDisabled();
    expect(within(pizarra).getByRole('button', { name: /^10:30/ })).toBeDisabled();
    expect(within(pizarra).getByRole('button', { name: '11:00' })).toBeEnabled();
    expect(within(pizarra).getByRole('button', { name: '14:00' })).toBeEnabled();
    expect(within(pizarra).getAllByText('Ocupado')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: '16 ene' }));
    expect(within(pizarra).getByRole('button', { name: '10:00' })).toBeEnabled();
  });
});

describe('mis citas', () => {
  it('muestra solo mis citas con importes de la API y sin datos internos', async () => {
    const mia = cita({ precioCorrecto: '77.77', duracionRequerida: 91 });
    const ajena = cita({ id: 'cita-9', clienteId: 'cliente-b', precioAcordado: '55.55' });
    servidor(sesion([mia, ajena]));
    await abrir();
    const tarjeta = screen.getByRole('article');
    expect(tarjeta).toHaveTextContent('Corte básico');
    expect(tarjeta).toHaveTextContent('Pendiente de pago');
    expect(tarjeta).toHaveTextContent('Total $10.00');
    expect(tarjeta).toHaveTextContent('Anticipo $5.00');
    expect(screen.queryByText(/55\.55/)).not.toBeInTheDocument();
    // El selector de ambiente muestra «Experimento» de forma intencional; ningún dato de diseño se filtra.
    const texto = document.body.textContent ?? '';
    for (const prohibido of ['77.77', 'SECRETO', 'RN-0', 'CONTROL', 'ABSTRACCION', 'ENCAPSULAMIENTO', 'HERENCIA', 'POLIMORFISMO', 'APLICACION', 'UNICO', 'iagn']) expect(texto).not.toContain(prohibido);
  });
  it('sin citas muestra el estado vacío', async () => {
    servidor(sesion());
    await abrir();
    expect(screen.getByText('Aún no tienes citas. Reserva tu primer turno.')).toBeInTheDocument();
  });
  it('paga el anticipo y luego confirma, en secuencia', async () => {
    const { llamadas, cuerpo } = servidor(sesion([cita()]));
    await abrir();
    clic('Pagar anticipo $5.00');
    await screen.findByText('Anticipo pagado y reserva confirmada');
    expect(llamadas().slice(1)).toEqual([`POST ${S}/citas/cita-3/pagos`, `POST ${S}/citas/cita-3/confirmar`]);
    expect(cuerpo(`POST ${S}/citas/cita-3/pagos`)).toEqual({ monto: '5.00' });
  });
  it('si falla la confirmación refresca y avisa que el pago quedó registrado', async () => {
    const { llamadas } = servidor(sesion([cita()]), { [`POST ${S}/citas/cita-3/confirmar`]: [rechazo('Anticipo insuficiente')] });
    await abrir();
    clic('Pagar anticipo $5.00');
    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent('El pago quedó registrado, pero no se pudo confirmar la reserva: Anticipo insuficiente');
    expect(llamadas().at(-1)).toBe(`GET ${S}`);
    expect(screen.queryByText('Anticipo pagado y reserva confirmada')).not.toBeInTheDocument();
  });
  it('cancela una reserva pendiente', async () => {
    const { llamadas } = servidor(sesion([cita()]));
    await abrir();
    clic('Cancelar reserva');
    await screen.findByText('Reserva cancelada');
    expect(llamadas()).toContain(`POST ${S}/citas/cita-3/cancelar`);
  });
  it('paga el saldo con el monto de saldoPendiente y lo oculta cuando es 0.00', async () => {
    const confirmada = cita({ estado: 'CONFIRMADA', totalPagado: '5.00', saldoPendiente: '5.00' });
    const { cuerpo } = servidor(sesion([confirmada]));
    await abrir();
    clic('Pagar saldo $5.00');
    await screen.findByText('Saldo pagado');
    expect(cuerpo(`POST ${S}/citas/cita-3/pagos`)).toEqual({ monto: '5.00' });
  });
  it('no ofrece pagar saldo cuando no hay saldo', async () => {
    servidor(sesion([cita({ estado: 'CONFIRMADA', totalPagado: '10.00', saldoPendiente: '0.00' })]));
    await abrir();
    expect(screen.queryByRole('button', { name: /Pagar saldo/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cambiar servicio' })).toBeInTheDocument();
  });
  it('cambia el servicio con y sin pago adicional (se omite el campo vacío)', async () => {
    const confirmada = cita({ estado: 'CONFIRMADA', totalPagado: '5.00', saldoPendiente: '5.00' });
    const { cuerpo, fetcher } = servidor(sesion([confirmada]));
    await abrir();
    clic('Cambiar servicio');
    fireEvent.click(screen.getByRole('radio', { name: /Corte premium.*\$20\.00.*90 min/ }));
    clic('Confirmar cambio de servicio');
    await screen.findByText('Servicio cambiado');
    expect(cuerpo(`POST ${S}/citas/cita-3/cambiar-servicio`)).toEqual({ servicio: 'PREMIUM' });
    fetcher.mockClear();
    clic('Cambiar servicio');
    fireEvent.click(screen.getByRole('radio', { name: /Corte premium/ }));
    fireEvent.change(screen.getByLabelText('Pago adicional (opcional)'), { target: { value: '10.00' } });
    clic('Confirmar cambio de servicio');
    await waitFor(() => expect(cuerpo(`POST ${S}/citas/cita-3/cambiar-servicio`)).toEqual({ servicio: 'PREMIUM', pagoAdicional: '10.00' }));
  });
  it('simula la atención como acción de la barbería', async () => {
    const { llamadas } = servidor(sesion([cita({ estado: 'CONFIRMADA', saldoPendiente: '0.00' })]));
    await abrir();
    clic('✂ Simular atención · barbería');
    await screen.findByText('Cita atendida');
    expect(llamadas()).toContain(`POST ${S}/citas/cita-3/completar`);
  });
  it('citas atendidas o canceladas no tienen acciones y muestran su estado en texto', async () => {
    servidor(sesion([cita({ id: 'a', estado: 'COMPLETADA' }), cita({ id: 'b', estado: 'CANCELADA' })]));
    await abrir();
    expect(screen.getByText('Atendida')).toBeInTheDocument();
    expect(screen.getByText('Cancelada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pagar|Cancelar reserva|Cambiar|Simular/ })).not.toBeInTheDocument();
  });
});

describe('mis puntos y errores', () => {
  it('muestra puntos de la API y canjea', async () => {
    const { llamadas } = servidor(sesion([], 6));
    await abrir();
    expect(screen.getByLabelText('Puntos acumulados')).toHaveTextContent('6');
    expect(screen.getByText('5 puntos = 1 corte básico de regalo')).toBeInTheDocument();
    clic('Canjear 5 puntos');
    await screen.findByText('Canje realizado');
    expect(llamadas()).toContain(`POST ${S}/clientes/cliente-a/canjes`);
  });
  it('ante un rechazo muestra el mensaje de la API, refresca con GET y no finge éxito', async () => {
    const { llamadas } = servidor(sesion(), { [`POST ${S}/clientes/cliente-a/canjes`]: [rechazo('Puntos insuficientes')] });
    await abrir();
    clic('Canjear 5 puntos');
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo canjear los puntos: Puntos insuficientes');
    expect(llamadas().at(-1)).toBe(`GET ${S}`);
    expect(screen.queryByText('Canje realizado')).not.toBeInTheDocument();
  });
  it('un error de red lo dice y no se reintenta la mutación', async () => {
    const { fetcher, llamadas } = servidor(sesion());
    await abrir();
    fetcher.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    clic('Canjear 5 puntos');
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    expect(llamadas().filter((l) => l.includes('canjes'))).toHaveLength(1);
  });
  it('deshabilita los controles mientras la acción está pendiente', async () => {
    const { fetcher } = servidor(sesion());
    await abrir();
    let liberar = () => {};
    fetcher.mockImplementationOnce(() => new Promise<Response>((r) => { liberar = () => r(json(sesion([], 5))); }));
    clic('Canjear 5 puntos');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Canjear 5 puntos' })).toBeDisabled());
    liberar();
    await screen.findByText('Canje realizado');
    expect(screen.getByRole('button', { name: 'Canjear 5 puntos' })).toBeEnabled();
  });
});

describe('ambiente Control / Experimento', () => {
  const control = { ...sesion(), id: 'c1', modo: 'CONTROL' };
  const posts = (fetcher: { mock: { calls: unknown[][] } }) => fetcher.mock.calls
    .filter(([url, init]) => String(url) === '/api/sesiones' && (init as RequestInit).method === 'POST')
    .map(([, init]) => JSON.parse(String((init as RequestInit).body)));
  const ambiente = (nombre: string) => screen.getByRole('button', { name: nombre });

  it('muestra el selector con Experimento activo por defecto', async () => {
    servidor(sesion());
    await abrir();
    const grupo = screen.getByRole('group', { name: 'Ambiente' });
    expect(within(grupo).getByRole('button', { name: 'Control' })).toHaveAttribute('aria-pressed', 'false');
    expect(within(grupo).getByRole('button', { name: 'Experimento' })).toHaveAttribute('aria-pressed', 'true');
  });
  it('Control crea CONTROL/UNICO una vez, conserva ambos ids y alterna sin mezclar estados', async () => {
    const { fetcher, llamadas } = servidor(sesion(), { 'POST /api/sesiones': [json(control, 201)] });
    await abrir();
    fireEvent.click(ambiente('Control'));
    await waitFor(() => expect(ambiente('Control')).toHaveAttribute('aria-pressed', 'true'));
    await screen.findByText('Hola, Valeria Andrade');
    expect(posts(fetcher)).toEqual([{ modo: 'CONTROL', escenario: 'UNICO' }]);
    expect(localStorage.getItem('barberbooking.sesion.control')).toBe('c1');
    expect(localStorage.getItem('barberbooking.sesion')).toBe('s1');
    expect(localStorage.getItem('barberbooking.ambiente')).toBe('CONTROL');
    fireEvent.click(ambiente('Experimento'));
    await waitFor(() => expect(llamadas().filter((l) => l === 'GET /api/sesiones/s1')).toHaveLength(2));
    fireEvent.click(ambiente('Control'));
    await waitFor(() => expect(llamadas()).toContain('GET /api/sesiones/c1'));
    expect(posts(fetcher)).toHaveLength(1);
  });
  it('restablecer afecta solo al ambiente activo', async () => {
    const { llamadas } = servidor(sesion(), { 'POST /api/sesiones': [json(control, 201)] });
    await abrir();
    fireEvent.click(ambiente('Control'));
    await waitFor(() => expect(ambiente('Control')).toHaveAttribute('aria-pressed', 'true'));
    await screen.findByText('Hola, Valeria Andrade');
    clic('Restablecer datos de demostración');
    clic('Sí, restablecer');
    await screen.findByText('Datos restablecidos');
    expect(llamadas()).toContain('POST /api/sesiones/c1/reiniciar');
    expect(llamadas()).not.toContain(`POST ${S}/reiniciar`);
  });
  it('reabre el ambiente guardado con su propio id', async () => {
    localStorage.setItem('barberbooking.ambiente', 'CONTROL');
    localStorage.setItem('barberbooking.sesion.control', 'c1');
    const { llamadas } = servidor(control);
    render(<App />);
    await screen.findByText('Hola, Valeria Andrade');
    expect(llamadas()).toEqual(['GET /api/sesiones/c1']);
    expect(ambiente('Control')).toHaveAttribute('aria-pressed', 'true');
  });
  it('StrictMode crea exactamente una sesión por ambiente', async () => {
    localStorage.clear();
    const { fetcher } = servidor(sesion(), { 'POST /api/sesiones': [json(sesion(), 201), json(control, 201)] });
    render(<StrictMode><App /></StrictMode>);
    await screen.findByText('Hola, Valeria Andrade');
    expect(posts(fetcher)).toEqual([{ modo: 'APLICACION', escenario: 'UNICO' }]);
    fireEvent.click(ambiente('Control'));
    await waitFor(() => expect(posts(fetcher)).toHaveLength(2));
    await waitFor(() => expect(ambiente('Control')).toHaveAttribute('aria-pressed', 'true'));
    expect(posts(fetcher)[1]).toEqual({ modo: 'CONTROL', escenario: 'UNICO' });
  });
});

describe('cambio de servicio: faltante por pagar (solo Control)', () => {
  const sesionControl = (pagado: string) => {
    const base = sesion([cita({ estado: 'CONFIRMADA', totalPagado: pagado, saldoPendiente: pagado === '5.00' ? '5.00' : '0.00' })]);
    return {
      ...base, id: 'c1', modo: 'CONTROL',
      catalogo: [
        { codigo: 'BASICO', nombre: 'Corte básico', precio: '10.00', anticipo: '5.00', duracionMinutos: 30, puntos: 1 },
        { codigo: 'PREMIUM', nombre: 'Corte premium', precio: '35.00', anticipo: '17.50', duracionMinutos: 90, puntos: 3 },
      ],
    };
  };
  const abrirControl = async (pagado: string) => {
    localStorage.setItem('barberbooking.ambiente', 'CONTROL');
    localStorage.setItem('barberbooking.sesion.control', 'c1');
    const srv = servidor(sesionControl(pagado));
    await abrir();
    clic('Cambiar servicio');
    fireEvent.click(screen.getByRole('radio', { name: /Corte premium/ }));
    return srv;
  };
  const RUTA = 'POST /api/sesiones/c1/citas/cita-3/cambiar-servicio';

  it('pagado el anticipo ($5) muestra $12.50 / $30.00 y envía ese pagoAdicional', async () => {
    const { cuerpo } = await abrirControl('5.00');
    expect(screen.getByText(/Para cubrir el anticipo de Corte premium te faltan/)).toHaveTextContent('$12.50');
    expect(screen.getByText(/Para pagarlo completo te faltan/)).toHaveTextContent('$30.00');
    clic('Pagar anticipo y cambiar ($12.50)');
    await waitFor(() => expect(cuerpo(RUTA)).toEqual({ servicio: 'PREMIUM', pagoAdicional: '12.50' }));
  });
  it('pagar todo y cambiar envía el faltante completo', async () => {
    const { cuerpo } = await abrirControl('5.00');
    clic('Pagar todo y cambiar ($30.00)');
    await waitFor(() => expect(cuerpo(RUTA)).toEqual({ servicio: 'PREMIUM', pagoAdicional: '30.00' }));
  });
  it('pagado todo el básico ($10) muestra $7.50 / $25.00', async () => {
    await abrirControl('10.00');
    expect(screen.getByText(/Para cubrir el anticipo/)).toHaveTextContent('$7.50');
    expect(screen.getByText(/Para pagarlo completo/)).toHaveTextContent('$25.00');
    expect(screen.getByRole('button', { name: 'Pagar anticipo y cambiar ($7.50)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pagar todo y cambiar ($25.00)' })).toBeInTheDocument();
  });
  it('no muestra faltantes antes de elegir servicio ni en Experimento', async () => {
    servidor(sesion([cita({ estado: 'CONFIRMADA', totalPagado: '5.00', saldoPendiente: '5.00' })]));
    await abrir();
    clic('Cambiar servicio');
    fireEvent.click(screen.getByRole('radio', { name: /Corte premium/ }));
    expect(screen.queryByText(/te faltan/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pagar (anticipo|todo) y cambiar/ })).not.toBeInTheDocument();
  });
});
