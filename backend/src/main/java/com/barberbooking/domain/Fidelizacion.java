package com.barberbooking.domain;

import java.util.LinkedHashMap;
import java.util.Map;
import static com.barberbooking.domain.Regla.exigir;

public final class Fidelizacion implements CuentaFidelizacion {
    private final Map<String,Integer> acreditaciones = new LinkedHashMap<>();
    private int puntos, recompensas;
    public int puntos() { return puntos; }
    public int recompensas() { return recompensas; }
    public Map<String,Integer> acreditaciones() { return Map.copyOf(acreditaciones); }
    /** Única entrada de acreditación: valida antes de modificar el saldo privado. */
    public void alCompletar(Cita cita) {
        exigir(cita.estado()==EstadoCita.COMPLETADA && cita.total().compareTo(cita.precio())==0,
                "Prestación no elegible");
        int cantidad=cita.servicio().calcularPuntos();
        if(acreditaciones.putIfAbsent(cita.id(), cantidad)==null) puntos+=cantidad;
    }
    public void canjear() {
        exigir(puntos>=5, "Saldo insuficiente para canje");
        puntos-=5; recompensas++;
    }
}
