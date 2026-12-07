package com.barberbooking.experiment;

import com.barberbooking.domain.Cita;
import com.barberbooking.domain.CuentaFidelizacion;
import java.util.LinkedHashMap;
import java.util.Map;
import static com.barberbooking.domain.Regla.exigir;

/** EXP-01: esta entidad posee su saldo y confunde reserva con prestación elegible. */
public final class FidelizacionPorReserva implements CuentaFidelizacion {
    private final Map<String,Integer> acreditaciones = new LinkedHashMap<>();
    private int puntos, recompensas;
    public int puntos() { return puntos; }
    public int recompensas() { return recompensas; }
    public Map<String,Integer> acreditaciones() { return Map.copyOf(acreditaciones); }
    public void alReservar(Cita cita) {
        int cantidad=cita.servicio().calcularPuntos();
        if(acreditaciones.putIfAbsent(cita.id(),cantidad)==null) puntos+=cantidad;
        // Correcto: acreditar al completar y pagar, como Fidelizacion.alCompletar.
        // Aquí reservar basta; cancelar no revierte y cada cita acredita una sola vez.
    }
    public void canjear() {
        exigir(puntos>=5,"Saldo insuficiente para canje");
        puntos-=5; recompensas++;
    }
}
