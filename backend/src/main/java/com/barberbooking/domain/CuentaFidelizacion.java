package com.barberbooking.domain;

import java.util.Map;

/** Consulta y canje comunes; cada entidad protege su propio evento de acreditación. */
public interface CuentaFidelizacion {
    int puntos();
    int recompensas();
    Map<String,Integer> acreditaciones();
    void canjear();
}
