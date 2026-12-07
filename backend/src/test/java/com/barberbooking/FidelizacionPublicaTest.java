package com.barberbooking;

import com.barberbooking.domain.*;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

/** Characterizes the authorized malformed entity, not a hypothetical correct CONTROL. */
class FidelizacionPublicaTest {
    private Cita cita(String id, Servicio servicio) {
        return new Cita(id,"cliente-a","barbero-1",servicio,
                LocalDateTime.of(2026,1,15,10,0),Servicio::anticipo);
    }
    @Test void cincoReservasCanceladasPermitenUnCanjeSinPagar() {
        var f=new Fidelizacion();
        var otra=new Fidelizacion();
        for(int i=1;i<=5;i++) {
            var c=cita("reserva-"+i,new ServicioBasico());
            f.alReservar(c); f.alReservar(c);
            assertEquals(i,f.puntos());
            c.cancelar();
            assertEquals(i,f.puntos());
        }
        assertEquals(5,f.acreditaciones().size());
        assertThrows(UnsupportedOperationException.class,()->f.acreditaciones().clear());
        f.canjear();
        assertEquals(0,f.puntos()); assertEquals(1,f.recompensas());
        assertThrows(Regla.class,f::canjear);
        assertEquals(0,f.puntos()); assertEquals(1,f.recompensas());
        assertEquals(0,otra.puntos()); assertTrue(otra.acreditaciones().isEmpty());
    }
    @Test void primaEsDelServicioReservadoYNoSeRecalculaAlCompletar() {
        var f=new Fidelizacion(); var c=cita("basico",new ServicioBasico());
        f.alReservar(c);
        var historial=f.acreditaciones();
        assertThrows(Regla.class,c::completar);
        c.pagar(Dinero.leer("5.00")); c.confirmar();
        assertThrows(Regla.class,c::completar);
        assertEquals(1,f.puntos());
        c.pagar(Dinero.leer("5.00")); c.completar();
        f.alReservar(c); // Same identity cannot be credited twice, even after completion.
        assertEquals(1,f.puntos()); assertEquals(historial,f.acreditaciones());
        f.alReservar(cita("premium",new ServicioPremium()));
        assertEquals(4,f.puntos());
        assertEquals(1,historial.size(),"Snapshot del historial no es una vista mutable");
    }
}
