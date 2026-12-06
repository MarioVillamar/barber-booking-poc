package com.barberbooking.experiment;
import com.barberbooking.domain.*;

/** EXP-01: confunde reserva con prestación; no revierte al cancelar. */
public final class FidelizacionPorReserva extends Fidelizacion {
    @Override public void alReservar(Cita cita) { registrar(cita, cita.servicio().calcularPuntos()); }
    @Override public void alCompletar(Cita cita) { /* Ya acreditada al reservar, sin duplicar. */ }
}
