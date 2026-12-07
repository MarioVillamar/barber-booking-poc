package com.barberbooking;

import com.barberbooking.domain.*;
import java.util.Arrays;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

/** Latest authorized contract: CONTROL no longer protects RN-04. */
class FidelizacionUnicaTest extends ContratoTest {
    @Test void unaSolaEntidadSinVarianteNiEntradaActivaDeFinalizacion() throws Exception {
        assertEquals(Object.class,Fidelizacion.class.getSuperclass());
        assertEquals(0,Fidelizacion.class.getInterfaces().length);
        assertTrue(Arrays.stream(Fidelizacion.class.getDeclaredFields())
                .allMatch(f->java.lang.reflect.Modifier.isPrivate(f.getModifiers())));
        assertEquals(1,Cita.class.getConstructors().length);
        assertEquals(1,com.barberbooking.experiment.CitaExpuesta.class.getConstructors().length);
        assertEquals(Fidelizacion.class,Cliente.class.getRecordComponents()[2].getType());
        assertNotNull(Fidelizacion.class.getMethod("alReservar",Cita.class));
        assertFalse(Arrays.stream(Fidelizacion.class.getMethods()).anyMatch(m->m.getName().equals("alCompletar")));
        for(String tipo:new String[]{"domain.CuentaFidelizacion","experiment.FidelizacionPorReserva","experiment.FidelizacionConstante"})
            assertThrows(ClassNotFoundException.class,()->Class.forName("com.barberbooking."+tipo));
    }
    @Test void cantidadesAlReservarEnTodosLosModosIncluyenHerenciaAntesDeCompletar() throws Exception {
        for(String modo:new String[]{"CONTROL","ABSTRACCION","ENCAPSULAMIENTO","HERENCIA","POLIMORFISMO","APLICACION"}) {
            String escenario=modo.equals("APLICACION")?"UNICO":modo.equals("ENCAPSULAMIENTO")?"B":"C";
            var inicial=create(modo,escenario);
            int puntosIniciales=modo.equals("HERENCIA")?6:modo.equals("ENCAPSULAMIENTO")?1:0;
            assertEquals(puntosIniciales,inicial.at("/clientes/0/puntos").asInt());
            int prima=modo.equals("HERENCIA") || modo.equals("APLICACION")?3:1;
            String b=base(inicial);
            var s=reserve(b,"BASICO","14:00:00");
            assertEquals(puntosIniciales+prima,s.at("/clientes/0/puntos").asInt());
            int n=s.path("citas").size();
            s=post(b+"/citas/cita-"+n+"/cancelar","{}",200);
            assertEquals(puntosIniciales+prima,s.at("/clientes/0/puntos").asInt());
        }
    }
    @Test void controlAcreditaAlReservarNoAlCompletarYConservaGuardas() throws Exception {
        String b=base(create("CONTROL","C"));
        var s=reserve(b,"PREMIUM","14:00:00");
        assertEquals(3,s.at("/clientes/0/puntos").asInt());
        assertEquals("PENDIENTE",s.at("/citas/0/estado").asText());
        assertEquals("0.00",s.at("/citas/0/totalPagado").asText());
        assertTrue(s.at("/diagnostico/violaciones").toString().contains("RN-04"));
        post(b+"/citas/cita-1/completar","{}",409);
        post(b+"/clientes/cliente-a/canjes","{}",409);
        s=finish(b,1,"35.00");
        assertEquals(3,s.at("/clientes/0/puntos").asInt());
        assertTrue(s.at("/diagnostico/violaciones").toString().contains("RN-04"),"Historical premature credit stays observable");
        post(b+"/citas/cita-1/completar","{}",409);
    }
}
