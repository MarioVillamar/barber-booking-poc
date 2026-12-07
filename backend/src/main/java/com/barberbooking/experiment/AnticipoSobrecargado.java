package com.barberbooking.experiment;

import com.barberbooking.domain.Servicio;
import com.barberbooking.domain.ServicioPremium;
import java.math.BigDecimal;

/** EXP-04: sobrecarga estática confundida con despacho dinámico. */
public final class AnticipoSobrecargado {
    public BigDecimal calcular(Servicio servicio) { return new BigDecimal("5.00"); }
    public BigDecimal calcular(ServicioPremium servicio) { return new BigDecimal("17.50"); }
    // Correcto para cualquier Servicio: servicio.anticipo(); CONTROL ejecuta esa alternativa.
}
