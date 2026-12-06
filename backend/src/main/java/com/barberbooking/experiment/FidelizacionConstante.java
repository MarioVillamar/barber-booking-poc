package com.barberbooking.experiment;
import com.barberbooking.domain.*;

/** EXP-04: omite despacho polimórfico aunque la jerarquía de servicios es correcta. */
public final class FidelizacionConstante extends Fidelizacion {
    @Override public void alCompletar(Cita cita) {
        Regla.exigir(cita.estado()==EstadoCita.COMPLETADA && cita.total().compareTo(cita.precio())==0,
                "Prestación no elegible");
        registrar(cita, 3);
    }
}
