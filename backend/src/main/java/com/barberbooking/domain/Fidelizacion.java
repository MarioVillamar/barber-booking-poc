package com.barberbooking.domain;

import java.util.LinkedHashMap;
import java.util.Map;
import static com.barberbooking.domain.Regla.exigir;

/** EXP-01: alReservar confunde la reserva con una prestación completada (modos experimento); alCompletar es la regla correcta (CONTROL). */
public final class Fidelizacion {
    private final Map<String,Integer> acreditaciones = new LinkedHashMap<>();
    private int puntos, recompensas;
    public int puntos() { return puntos; }
    public int recompensas() { return recompensas; }
    public Map<String,Integer> acreditaciones() { return Map.copyOf(acreditaciones); }
    public void alReservar(Cita cita) {
        int cantidad=cita.servicio().calcularPuntos();
        if(acreditaciones.putIfAbsent(cita.id(),cantidad)==null) puntos+=cantidad;
    }
    /** Acredita solo una prestación completada y pagada por completo; es idempotente por cita. */
    public void alCompletar(Cita cita) {
        exigir(cita.estado()==EstadoCita.COMPLETADA && cita.total().compareTo(cita.precio())==0,
                "Prestación no elegible");
        int cantidad=cita.servicio().calcularPuntos();
        if(acreditaciones.putIfAbsent(cita.id(),cantidad)==null) puntos+=cantidad;
    }
    public void canjear() {
        exigir(puntos>=5, "Saldo insuficiente para canje");
        puntos-=5; recompensas++;
    }
}
