package com.barberbooking.domain;
import java.math.BigDecimal;
public record Pago(BigDecimal monto) {
    public Pago {
        monto=Dinero.normalizar(monto);
        if (monto.signum() == 0) throw new Regla(400, "Pago debe ser positivo");
    }
}
