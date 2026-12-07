package com.barberbooking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import static org.junit.jupiter.api.Assertions.*;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

/** CONTROL/UNICO: mismo fixture que APLICACION, con objetos de referencia y acreditación al completar. */
@SpringBootTest
@AutoConfigureMockMvc
class ControlFidelizacionTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    JsonNode post(String path, String body, int status) throws Exception {
        var r = mvc.perform(MockMvcRequestBuilders.post(path).contentType("application/json").content(body)).andReturn().getResponse();
        assertEquals(status, r.getStatus(), r.getContentAsString());
        return json.readTree(r.getContentAsString());
    }
    JsonNode crear(String modo) throws Exception {
        return post("/api/sesiones","{\"modo\":\""+modo+"\",\"escenario\":\"UNICO\"}",201);
    }
    String base(JsonNode s) { return "/api/sesiones/"+s.path("id").asText(); }
    JsonNode reservar(String b, String servicio, String hora) throws Exception {
        return post(b+"/citas","{\"clienteId\":\"cliente-a\",\"barberoId\":\"barbero-1\",\"servicio\":\""+servicio
                +"\",\"inicio\":\"2026-01-15T"+hora+"\"}",200);
    }
    JsonNode cliente(JsonNode s, String id) {
        for(JsonNode c:s.path("clientes")) if(c.path("id").asText().equals(id)) return c;
        throw new AssertionError(id);
    }
    JsonNode ultima(JsonNode s) { return s.path("citas").get(s.path("citas").size()-1); }
    boolean rn04(JsonNode s) { return s.at("/diagnostico/violaciones").toString().contains("RN-04"); }

    @Test void fixtureControlEquivaleAlDeAplicacionSinPuntosPrevios() throws Exception {
        var s=crear("CONTROL");
        assertEquals("CONTROL",s.path("modo").asText());
        assertEquals("UNICO",s.path("escenario").asText());
        assertEquals("Lucía Andrade",cliente(s,"cliente-a").path("nombre").asText());
        for(String id:new String[]{"cliente-a","cliente-b","cliente-c"}) assertEquals(0,cliente(s,id).path("puntos").asInt());
        assertEquals(2,s.path("citas").size());
        assertEquals("2026-01-15T10:30:00",s.at("/citas/0/inicio").asText());
        assertEquals("2026-01-15T11:00:00",s.at("/citas/1/inicio").asText());
        for(JsonNode c:s.path("citas")) {
            assertEquals("BASICO",c.path("servicio").asText());
            assertEquals("CONFIRMADA",c.path("estado").asText());
            assertEquals("5.00",c.path("totalPagado").asText());
            assertEquals("5.00",c.path("anticipoRequerido").asText());
        }
        assertFalse(rn04(s));
        assertEquals(0,s.at("/diagnostico/violaciones").size());
    }
    @Test void reservarYCancelarNoAcreditanYCompletarAcreditaUnaVez() throws Exception {
        String b=base(crear("CONTROL"));
        var s=reservar(b,"BASICO","14:00:00");
        assertEquals(0,cliente(s,"cliente-a").path("puntos").asInt());
        s=post(b+"/citas/cita-3/cancelar","{}",200);
        assertEquals(0,cliente(s,"cliente-a").path("puntos").asInt());
        s=reservar(b,"BASICO","14:00:00");
        String p=b+"/citas/cita-4";
        post(p+"/pagos","{\"monto\":\"5.00\"}",200);
        s=post(p+"/confirmar","{}",200);
        assertEquals(0,cliente(s,"cliente-a").path("puntos").asInt());
        post(p+"/completar","{}",409);
        post(p+"/pagos","{\"monto\":\"5.00\"}",200);
        s=post(p+"/completar","{}",200);
        assertEquals(1,cliente(s,"cliente-a").path("puntos").asInt());
        assertFalse(rn04(s));
        post(p+"/completar","{}",409);
        post(p+"/cancelar","{}",409);
    }
    @Test void premiumExigeAnticipoCorrectoYAcreditaTresAlCompletar() throws Exception {
        String b=base(crear("CONTROL"));
        var s=reservar(b,"PREMIUM","11:30:00");
        assertEquals("17.50",ultima(s).path("anticipoRequerido").asText());
        String p=b+"/citas/cita-3";
        post(p+"/pagos","{\"monto\":\"5.00\"}",200);
        var e=post(p+"/confirmar","{}",409);
        assertEquals("Anticipo insuficiente",e.path("mensaje").asText());
        assertEquals("PENDIENTE",ultima(json.readTree(mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get(b)).andReturn().getResponse().getContentAsString())).path("estado").asText());
        post(p+"/pagos","{\"monto\":\"30.00\"}",200);
        post(p+"/confirmar","{}",200);
        s=post(p+"/completar","{}",200);
        assertEquals(3,cliente(s,"cliente-a").path("puntos").asInt());
        post(p+"/completar","{}",409);
    }
    @Test void aplicacionConservaAcreditacionAlReservarYNoAlCompletar() throws Exception {
        String b=base(crear("APLICACION"));
        var s=reservar(b,"BASICO","14:00:00");
        assertEquals(3,cliente(s,"cliente-a").path("puntos").asInt());
        assertEquals(3,cliente(s,"cliente-b").path("puntos").asInt());
        String p=b+"/citas/cita-3";
        post(p+"/pagos","{\"monto\":\"5.00\"}",200);
        post(p+"/confirmar","{}",200);
        post(p+"/pagos","{\"monto\":\"5.00\"}",200);
        s=post(p+"/completar","{}",200);
        assertEquals(3,cliente(s,"cliente-a").path("puntos").asInt());
        assertTrue(rn04(s));
    }
}
