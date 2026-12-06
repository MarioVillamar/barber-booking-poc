package com.barberbooking.experiment;

import com.barberbooking.domain.ServicioPremium;
import java.math.BigDecimal;

/** EXP-03: hereda realmente los puntos premium; precio y duración siguen básicos. */
public final class ServicioBasicoDefectuoso extends ServicioPremium {
    @Override public String codigo() { return "BASICO"; }
    @Override public BigDecimal precio() { return new BigDecimal("10.00"); }
    @Override public int duracion() { return 30; }
}
