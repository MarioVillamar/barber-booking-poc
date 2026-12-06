package com.barberbooking.experiment;

import com.barberbooking.domain.*;
import java.time.LocalDateTime;

/** EXP-02: único setter independiente de servicio del modelo. */
public final class CitaExpuesta extends Cita {
    public CitaExpuesta(String id, String cliente, String barbero, Servicio servicio, LocalDateTime inicio) {
        super(id,cliente,barbero,servicio,inicio);
    }
    public void setServicio(Servicio nuevo) {
        Regla.exigir(estado()==EstadoCita.CONFIRMADA, "Cambio requiere confirmación");
        servicio=nuevo;
    }
}
