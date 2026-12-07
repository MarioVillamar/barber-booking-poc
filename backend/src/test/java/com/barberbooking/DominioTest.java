package com.barberbooking;

import com.barberbooking.application.*;
import com.barberbooking.domain.*;
import com.barberbooking.experiment.*;
import org.junit.jupiter.api.Test;
import java.time.LocalDateTime;
import java.util.concurrent.*;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class DominioTest {
    private final LocalDateTime inicio=LocalDateTime.of(2026,1,15,10,0);
    @Test void dominioProtegeEscalaYPagoAdicional() {
        assertThrows(Regla.class,()->new Pago(new java.math.BigDecimal("0.001")));
        var c=new Cita("1","a","b",new ServicioBasico(),inicio,Servicio::anticipo);
        c.pagar(Dinero.leer("10.00")); c.confirmar();
        assertThrows(Regla.class,()->c.cambiar(new ServicioBasico(),new java.math.BigDecimal("-1.00")));
        assertEquals(Dinero.leer("10.00"),c.total());
        assertEquals("BASICO",c.servicio().codigo());
    }
    @Test void acreditacionUnicaYJerarquiasReales() {
        Servicio basico=new ServicioBasico();
        Servicio heredado=new ServicioBasicoDefectuoso();
        assertEquals(1,basico.calcularPuntos());
        assertInstanceOf(ServicioPremium.class,heredado);
        assertEquals(3,heredado.calcularPuntos());
        assertEquals(Dinero.leer("10.00"),heredado.precio());
        assertEquals(30,heredado.duracion());
        assertFalse(ServicioPremium.class.isInstance(basico));
        var c=new Cita("1","a","b",basico,inicio,Servicio::anticipo);
        var f=new Fidelizacion();
        f.alReservar(c); f.alReservar(c);
        assertEquals(1,f.puntos());
        c.pagar(Dinero.leer("10.00")); c.confirmar(); c.completar();
        f.alReservar(c);
        assertEquals(1,f.puntos());
        assertEquals(1,f.acreditaciones().size());
    }
    @Test void snapshotsProfundamenteInmutablesYReinicio() {
        var s=new SesionExperimento("uno",ModoExperimento.CONTROL,"B");
        var antes=s.snapshot();
        assertThrows(UnsupportedOperationException.class,()->antes.citas().clear());
        assertThrows(UnsupportedOperationException.class,()->antes.citas().getFirst().pagos().clear());
        assertThrows(UnsupportedOperationException.class,()->antes.diagnostico().violaciones().clear());
        s.pagar("cita-1",Dinero.leer("5.00"));
        assertEquals("5.00",antes.citas().getFirst().totalPagado());
        assertEquals(antes,s.reiniciar());
        var otra=new SesionExperimento("dos",ModoExperimento.CONTROL,"B");
        s.pagar("cita-1",Dinero.leer("5.00"));
        assertEquals("5.00",otra.snapshot().citas().getFirst().totalPagado());
    }
    @Test void rechazosConservanEstadoCompletoYContador() {
        var s=new SesionExperimento("uno",ModoExperimento.CONTROL,"C");
        var antes=s.snapshot();
        assertThrows(Regla.class,()->s.reservar("ausente","barbero-1","BASICO",inicio));
        assertEquals(antes,s.snapshot());
        var primero=s.reservar("cliente-a","barbero-1","BASICO",inicio);
        assertEquals("cita-1",primero.citas().getFirst().id());
        assertThrows(Regla.class,()->s.reservar("cliente-a","barbero-1","BASICO",inicio.plusMinutes(10)));
        assertEquals(primero,s.snapshot());
        s.reservar("cliente-a","barbero-1","BASICO",inicio.plusMinutes(30));
        assertEquals("cita-2",s.snapshot().citas().get(1).id());
        var b=new SesionExperimento("b",ModoExperimento.CONTROL,"B");
        var original=b.snapshot();
        assertThrows(Regla.class,()->b.cambiar("cita-1","PREMIUM",Dinero.leer("12.50")));
        assertEquals(original,b.snapshot());
        assertThrows(Regla.class,()->b.pagar("cita-1",Dinero.leer("6.00")));
        assertEquals(original,b.snapshot());
    }
    @Test void operacionesConcurrentesSonSecuencialesPorSesion() throws Exception {
        var s=new SesionExperimento("uno",ModoExperimento.CONTROL,"C");
        try(var pool=Executors.newFixedThreadPool(2)) {
            var start=new CountDownLatch(1);
            Callable<Boolean> reservar=()-> {
                start.await();
                try { s.reservar("cliente-a","barbero-1","BASICO",inicio); return true; }
                catch(Regla e) { assertEquals(409,e.estado()); return false; }
            };
            var a=pool.submit(reservar); var b=pool.submit(reservar); start.countDown();
            assertNotEquals(a.get(5,TimeUnit.SECONDS),b.get(5,TimeUnit.SECONDS));
            assertEquals(1,s.snapshot().citas().size());
        }
    }
    @Test void primaDeReservaNoSeDuplicaAlCompletar() {
        var s=new SesionExperimento("uno",ModoExperimento.ABSTRACCION,"C");
        s.reservar("cliente-a","barbero-1","BASICO",inicio);
        s.pagar("cita-1",Dinero.leer("10.00")); s.confirmar("cita-1");
        var finalizado=s.completar("cita-1");
        assertEquals(1,finalizado.clientes().getFirst().puntos());
        assertTrue(finalizado.diagnostico().violaciones().stream().anyMatch(v->v.regla().equals("RN-04")));
    }
}
