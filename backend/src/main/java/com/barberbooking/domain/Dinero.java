package com.barberbooking.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class Dinero {
    private Dinero() {}
    public static BigDecimal leer(String valor) {
        try {
            if (valor == null || !valor.matches("[0-9]+(\\.[0-9]{1,2})?"))
                throw new IllegalArgumentException();
            return new BigDecimal(valor).setScale(2, RoundingMode.UNNECESSARY);
        } catch (IllegalArgumentException | ArithmeticException e) {
            throw new Regla(400, "Importe decimal no negativo con hasta dos decimales requerido");
        }
    }
    public static BigDecimal normalizar(BigDecimal monto) {
        if(monto==null || monto.signum()<0) throw new Regla(400,"Importe no negativo requerido");
        try { return monto.setScale(2, RoundingMode.UNNECESSARY); }
        catch(ArithmeticException e) { throw new Regla(400,"Importe requiere centavos exactos"); }
    }
    public static BigDecimal cero() { return new BigDecimal("0.00"); }
}
