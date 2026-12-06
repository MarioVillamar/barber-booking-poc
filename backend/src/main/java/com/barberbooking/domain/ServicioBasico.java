package com.barberbooking.domain;

import java.math.BigDecimal;

public final class ServicioBasico extends Servicio {
    public String codigo() { return "BASICO"; }
    public BigDecimal precio() { return new BigDecimal("10.00"); }
    public int duracion() { return 30; }
    public int calcularPuntos() { return 1; }
}
