package com.barberbooking.domain;

import java.math.BigDecimal;

public abstract class Servicio {
    public abstract String codigo();
    public abstract BigDecimal precio();
    public abstract int duracion();
    public abstract int calcularPuntos();
    public BigDecimal anticipo() { return precio().divide(new BigDecimal("2")).setScale(2); }
    public static Servicio referencia(String codigo) {
        if ("BASICO".equals(codigo)) return new ServicioBasico();
        if ("PREMIUM".equals(codigo)) return new ServicioPremium();
        throw new Regla(400, "Servicio inválido");
    }
}
