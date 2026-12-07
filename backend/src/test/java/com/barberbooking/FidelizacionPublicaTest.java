package com.barberbooking;

import com.barberbooking.domain.*;
import com.barberbooking.experiment.FidelizacionPorReserva;
import java.lang.reflect.InvocationTargetException;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class FidelizacionPublicaTest {
    private Cita basico(String id) {
        return new Cita(id,"cliente-a","barbero-1",new ServicioBasico(),
                LocalDateTime.of(2026,1,15,10,0));
    }
    @Test void cincoCanceladasSinPagarNoPermitenCanjePorNingunaEntradaPublica() throws Exception {
        var control=new Fidelizacion();
        for(int i=1;i<=5;i++) {
            var c=basico("cancelada-"+i); c.cancelar();
            // Exercise every public credit entrypoint, including the original registrar bypass.
            for(var metodo:Fidelizacion.class.getMethods()) {
                if(metodo.getParameterCount()!=1 || metodo.getParameterTypes()[0]!=Cita.class) continue;
                try { metodo.invoke(control,c); }
                catch(InvocationTargetException e) {
                    var regla=assertInstanceOf(Regla.class,e.getCause());
                    assertEquals(409,regla.estado());
                    assertEquals("Prestación no elegible",regla.getMessage());
                }
            }
        }
        assertThrows(Regla.class,control::canjear,"Cinco canceladas sin pagar no pueden producir recompensa");
        assertEquals(0,control.puntos());
        assertEquals(0,control.recompensas());
        assertTrue(control.acreditaciones().isEmpty());
    }
    @Test void entidadDefectuosaPoseeSusPuntosSinAbrirLaCuentaCorrecta() {
        var control=new Fidelizacion(); var defectuosa=new FidelizacionPorReserva();
        for(int i=1;i<=5;i++) {
            var c=basico("reserva-"+i);
            defectuosa.alReservar(c); defectuosa.alReservar(c);
            c.cancelar();
            assertEquals(i,defectuosa.puntos());
            assertThrows(Regla.class,()->control.alCompletar(c));
        }
        assertEquals(5,defectuosa.acreditaciones().size());
        assertThrows(UnsupportedOperationException.class,()->defectuosa.acreditaciones().clear());
        defectuosa.canjear();
        assertEquals(0,defectuosa.puntos());
        assertEquals(1,defectuosa.recompensas());
        assertThrows(Regla.class,defectuosa::canjear);
        assertTrue(control.acreditaciones().isEmpty());
        assertEquals(0,control.puntos());
        assertEquals(0,control.recompensas());
        assertThrows(Regla.class,control::canjear);
    }
    @Test void cincoPrestacionesElegiblesPermitenUnSoloCanjeCorrecto() {
        var control=new Fidelizacion();
        for(int i=1;i<=5;i++) {
            var c=basico("prestacion-"+i);
            c.pagar(Dinero.leer("10.00")); c.confirmar(); c.completar();
            control.alCompletar(c); control.alCompletar(c);
        }
        assertEquals(5,control.puntos()); control.canjear();
        assertEquals(0,control.puntos()); assertEquals(1,control.recompensas());
        assertThrows(Regla.class,control::canjear);
    }
    @Test void completarRechazaPendienteYConfirmadaSinMutacionYCreditoElegibleEsUnico() {
        var control=new Fidelizacion(); var c=basico("valida");
        assertThrows(Regla.class,()->control.alCompletar(c));
        c.pagar(Dinero.leer("5.00")); c.confirmar();
        assertThrows(Regla.class,()->control.alCompletar(c));
        assertEquals(0,control.puntos());
        assertTrue(control.acreditaciones().isEmpty());
        c.pagar(Dinero.leer("5.00")); c.completar();
        control.alCompletar(c); control.alCompletar(c);
        assertEquals(1,control.puntos());
        assertEquals(1,control.acreditaciones().size());
        assertThrows(UnsupportedOperationException.class,()->control.acreditaciones().clear());
    }
}
