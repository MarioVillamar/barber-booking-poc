package com.barberbooking.domain;

import java.math.BigDecimal;

public class ServicioPremium extends Servicio {
    public String codigo() { return "PREMIUM"; }
    public BigDecimal precio() { return new BigDecimal("35.00"); }
    public int duracion() { return 90; }
    public int calcularPuntos() { return 3; }
}
