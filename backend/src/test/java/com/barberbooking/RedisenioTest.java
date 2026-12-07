package com.barberbooking;

import com.barberbooking.domain.*;
import com.barberbooking.experiment.*;
import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

/** Public HTTP behavior plus the explicitly requested concrete (not inherited) abstraction. */
class RedisenioTest extends ContratoTest {
    JsonNode estado(String b) throws Exception {
        return json.readTree(mvc.perform(get(b)).andReturn().getResponse().getContentAsString());
    }
    JsonNode ultima(JsonNode s) { return s.path("citas").get(s.path("citas").size()-1); }
    boolean regla(JsonNode s, String regla, String id) {
        for(var v:s.at("/diagnostico/violaciones"))
            if(v.path("regla").asText().equals(regla) && v.path("citaId").asText().equals(id)) return true;
        return false;
    }
    void rechazo(String b, String p, String body, int code, String message) throws Exception {
        var antes=estado(b);
        var e=post(p,body,code);
        assertEquals(message,e.path("mensaje").asText());
        assertEquals(antes,estado(b),"Rechazo conserva snapshot, pagos, puntos y citas");
    }
    @Test void abstraccionConcretaSinSeleccionPorHerenciaNiMetodoVacio() {
        assertEquals(Object.class,FidelizacionPorReserva.class.getSuperclass());
        assertFalse(java.util.Arrays.stream(Fidelizacion.class.getMethods())
                .anyMatch(m->m.getName().equals("alReservar")));
    }
    @Test void premiumExponeAnticipoRealYConfirmaConCincoSoloEnModosDefectuosos() throws Exception {
        for(String modo:new String[]{"POLIMORFISMO","APLICACION"}) {
            String b=base(create(modo,modo.equals("APLICACION")?"UNICO":"C"));
            var s=reserve(b,"PREMIUM","11:30:00");
            var c=ultima(s); String id=c.path("id").asText(), p=b+"/citas/"+id;
            assertEquals("5.00",c.path("anticipoRequerido").asText());
            assertEquals("35.00",c.path("precioAcordado").asText());
            assertEquals(90,c.path("duracionReservada").asInt());
            assertEquals("2026-01-15T13:00:00",c.path("finReservado").asText());
            assertEquals(modo.equals("APLICACION")?3:0,s.at("/clientes/0/puntos").asInt());
            post(p+"/pagos","{\"monto\":\"4.99\"}",200);
            rechazo(b,p+"/confirmar","{}",409,"Anticipo insuficiente");
            post(p+"/pagos","{\"monto\":\"0.01\"}",200);
            s=post(p+"/confirmar","{}",200);
            assertEquals("CONFIRMADA",ultima(s).path("estado").asText());
            assertTrue(regla(s,"RN-02",id));
            rechazo(b,p+"/completar","{}",409,"Completar requiere confirmación y pago total");
            rechazo(b,p+"/confirmar","{}",409,"Solo pendiente puede confirmarse");
            rechazo(b,p+"/cancelar","{}",409,"Solo pendiente sin pagos puede cancelarse");
            rechazo(b,p+"/pagos","{\"monto\":\"30.01\"}",409,"Pago excede precio registrado");
            s=post(p+"/pagos","{\"monto\":\"30.00\"}",200);
            assertFalse(regla(s,"RN-02",id));
            s=post(p+"/completar","{}",200);
            assertEquals("COMPLETADA",ultima(s).path("estado").asText());
            assertEquals(3,s.at("/clientes/0/puntos").asInt());
            assertEquals(modo.equals("APLICACION"),regla(s,"RN-04",id));
            rechazo(b,p+"/completar","{}",409,"Completar requiere confirmación y pago total");
            var reset=post(b+"/reiniciar","{}",200);
            assertEquals(modo.equals("APLICACION")?2:0,reset.path("citas").size());
        }
    }
    @Test void controlYVariantesAisladasConservanAnticipoPremiumCorrecto() throws Exception {
        for(String modo:new String[]{"CONTROL","ABSTRACCION","HERENCIA","ENCAPSULAMIENTO"}) {
            String b=base(create(modo,modo.equals("ENCAPSULAMIENTO")?"B":"C"));
            var c=ultima(reserve(b,"PREMIUM","11:30:00"));
            assertEquals("17.50",c.path("anticipoRequerido").asText());
            String p=b+"/citas/"+c.path("id").asText();
            post(p+"/pagos","{\"monto\":\"5.00\"}",200);
            rechazo(b,p+"/confirmar","{}",409,"Anticipo insuficiente");
            var s=post(p+"/pagos","{\"monto\":\"12.50\"}",200);
            s=post(p+"/confirmar","{}",200);
            assertEquals("CONFIRMADA",ultima(s).path("estado").asText());
            assertFalse(regla(s,"RN-02",c.path("id").asText()));
        }
    }
    @Test void cincoCanceladasPorHttpNoAbrenCreditoEnControlYConservanDefectoAislado() throws Exception {
        for(String modo:new String[]{"CONTROL","ABSTRACCION","APLICACION"}) {
            String b=base(create(modo,modo.equals("APLICACION")?"UNICO":"C"));
            int porReserva=modo.equals("CONTROL")?0:(modo.equals("APLICACION")?3:1);
            for(int i=1;i<=5;i++) {
                var s=reserve(b,"BASICO","14:00:00");
                String id=ultima(s).path("id").asText(), p=b+"/citas/"+id;
                s=post(p+"/cancelar","{}",200);
                assertEquals(i*porReserva,s.at("/clientes/0/puntos").asInt());
                assertEquals("0.00",ultima(s).path("totalPagado").asText());
                rechazo(b,p+"/completar","{}",409,"Completar requiere confirmación y pago total");
            }
            String canje=b+"/clientes/cliente-a/canjes";
            if(modo.equals("CONTROL")) rechazo(b,canje,"{}",409,"Saldo insuficiente para canje");
            else {
                var s=post(canje,"{}",200);
                assertEquals(5*porReserva-5,s.at("/clientes/0/puntos").asInt());
                assertEquals(1,s.at("/clientes/0/recompensas").asInt());
            }
        }
    }
    @Test void sobrecargaSeleccionaPorTipoDeclaradoNoPorInstanceof() {
        var calculadora=new AnticipoSobrecargado();
        var premium=new ServicioPremium();
        Servicio declarado=premium;
        assertEquals(Dinero.leer("17.50"),calculadora.calcular(premium));
        assertEquals(Dinero.leer("5.00"),calculadora.calcular(declarado));
        Servicio basicoHeredado=new ServicioBasicoDefectuoso();
        assertEquals(Dinero.leer("5.00"),calculadora.calcular(basicoHeredado));
    }
    @Test void polimorfismoYaNoAlteraPuntosBasicos() throws Exception {
        String b=base(create("POLIMORFISMO","C"));
        assertEquals(0,estado(b).path("citas").size());
        var s=reserve(b,"BASICO","11:30:00");
        assertEquals(0,s.at("/clientes/0/puntos").asInt());
        assertEquals("5.00",ultima(s).path("anticipoRequerido").asText());
        s=finish(b,1,"10.00");
        assertEquals(1,s.at("/clientes/0/puntos").asInt());
        assertEquals(0,s.at("/diagnostico/violaciones").size());
    }
}
