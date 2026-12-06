package com.barberbooking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Modo APLICACION/UNICO: composición EXP-01 + EXP-02 + EXP-03 (sin EXP-04). */
@SpringBootTest
@AutoConfigureMockMvc
class AplicacionTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    JsonNode call(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder rb, int status) throws Exception {
        var r = mvc.perform(rb).andReturn().getResponse();
        assertEquals(status, r.getStatus(), r.getContentAsString());
        return json.readTree(r.getContentAsString());
    }
    JsonNode post(String path, String body, int status) throws Exception {
        return call(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(path).contentType("application/json").content(body), status);
    }
    JsonNode get(String path) throws Exception { return call(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get(path), 200); }
    JsonNode create(String mode, String scenario, int status) throws Exception {
        return post("/api/sesiones", "{\"modo\":\""+mode+"\",\"escenario\":\""+scenario+"\"}", status);
    }
    String base(JsonNode s) { return "/api/sesiones/"+s.path("id").asText(); }
    JsonNode app() throws Exception { return create("APLICACION","UNICO",201); }
    JsonNode reservar(String b, String cliente, String servicio, String hora, int status) throws Exception {
        return post(b+"/citas","{\"clienteId\":\""+cliente+"\",\"barberoId\":\"barbero-1\",\"servicio\":\""+servicio
                +"\",\"inicio\":\"2026-01-15T"+hora+"\"}",status);
    }
    JsonNode cliente(JsonNode s, String id) {
        for(JsonNode c:s.path("clientes")) if(c.path("id").asText().equals(id)) return c;
        throw new AssertionError(id);
    }
    JsonNode cita(JsonNode s, String id) {
        for(JsonNode c:s.path("citas")) if(c.path("id").asText().equals(id)) return c;
        throw new AssertionError(id);
    }

    @Test void creacionValidaYFixture() throws Exception {
        var s = app();
        assertEquals("APLICACION", s.path("modo").asText());
        assertEquals("UNICO", s.path("escenario").asText());
        assertEquals(3, s.path("clientes").size());
        assertEquals("Lucía Andrade", cliente(s,"cliente-a").path("nombre").asText());
        for(String id:new String[]{"cliente-b","cliente-c"}) {
            assertFalse(cliente(s,id).path("nombre").asText().startsWith("Cliente "));
        }
        assertEquals(0, cliente(s,"cliente-a").path("puntos").asInt());
        assertEquals(3, cliente(s,"cliente-b").path("puntos").asInt());
        assertEquals(3, cliente(s,"cliente-c").path("puntos").asInt());
        assertEquals(1, s.path("barberos").size());
        assertEquals("barbero-1", s.at("/barberos/0/id").asText());
        assertEquals(2, s.path("citas").size());
        var b = cita(s,"cita-1"); var c = cita(s,"cita-2");
        assertEquals("cliente-b", b.path("clienteId").asText());
        assertEquals("2026-01-15T10:30:00", b.path("inicio").asText());
        assertEquals("cliente-c", c.path("clienteId").asText());
        assertEquals("2026-01-15T11:00:00", c.path("inicio").asText());
        for(JsonNode x:new JsonNode[]{b,c}) {
            assertEquals("BASICO", x.path("servicio").asText());
            assertEquals("CONFIRMADA", x.path("estado").asText());
            assertEquals("5.00", x.path("totalPagado").asText());
        }
        assertNotNull(s.path("diagnostico").path("violaciones"));
    }
    @Test void combinacionesInvalidasRespondenYNoGuardan() throws Exception {
        String[][] malas={{"APLICACION","B"},{"APLICACION","C"},{"CONTROL","UNICO"},{"HERENCIA","UNICO"}};
        for(String[] m:malas) {
            var e = create(m[0],m[1],400);
            assertTrue(e.has("codigo") && e.has("mensaje"), e.toString());
        }
        // Estado almacenado intacto: una sesión válida previa sigue igual.
        var s = app(); var antes = get(base(s));
        create("APLICACION","B",400);
        assertEquals(antes, get(base(s)));
        assertEquals(s, antes);
    }
    @Test void reservarBasicoAcreditaYCancelarConserva() throws Exception {
        var b = base(app());
        var s = reservar(b,"cliente-a","BASICO","10:00:00",200);
        assertEquals(3, cliente(s,"cliente-a").path("puntos").asInt());
        s = post(b+"/citas/cita-3/cancelar","{}",200);
        assertEquals("CANCELADA", cita(s,"cita-3").path("estado").asText());
        assertEquals(3, cliente(s,"cliente-a").path("puntos").asInt());
        assertEquals(0, cliente(s,"cliente-a").path("recompensas").asInt());
    }
    @Test void dosCanceladasPermitenUnCanje() throws Exception {
        var b = base(app());
        for(int n=3;n<=4;n++) { reservar(b,"cliente-a","BASICO","10:00:00",200); post(b+"/citas/cita-"+n+"/cancelar","{}",200); }
        assertEquals(6, cliente(get(b),"cliente-a").path("puntos").asInt());
        var s = post(b+"/clientes/cliente-a/canjes","{}",200);
        assertEquals(1, cliente(s,"cliente-a").path("puntos").asInt());
        assertEquals(1, cliente(s,"cliente-a").path("recompensas").asInt());
        post(b+"/clientes/cliente-a/canjes","{}",409);
    }
    @Test void cambioConfirmadoAPremiumSinPagoAdicional() throws Exception {
        var b = base(app());
        reservar(b,"cliente-a","BASICO","10:00:00",200);
        String p=b+"/citas/cita-3";
        post(p+"/pagos","{\"monto\":\"5.00\"}",200);
        post(p+"/confirmar","{}",200);
        var s = post(p+"/cambiar-servicio","{\"servicio\":\"PREMIUM\"}",200);
        var c = cita(s,"cita-3");
        assertEquals("PREMIUM", c.path("servicio").asText());
        assertEquals("10.00", c.path("precioAcordado").asText());
        assertEquals(30, c.path("duracionReservada").asInt());
        assertEquals(90, c.path("duracionRequerida").asInt());
        assertEquals("5.00", c.path("totalPagado").asText());
        int puntos = cliente(s,"cliente-a").path("puntos").asInt();
        post(p+"/pagos","{\"monto\":\"5.00\"}",200);
        s = post(p+"/completar","{}",200);
        c = cita(s,"cita-3");
        assertEquals("COMPLETADA", c.path("estado").asText());
        assertEquals("10.00", c.path("totalPagado").asText());
        assertEquals(puntos, cliente(s,"cliente-a").path("puntos").asInt());
    }
    @Test void premiumDirectoSeRechazaSinCambiarEstado() throws Exception {
        var b = base(app()); var antes = get(b);
        var e = reservar(b,"cliente-a","PREMIUM","10:00:00",409);
        assertTrue(e.has("codigo") && e.has("mensaje"));
        assertEquals(antes, get(b));
    }
    @Test void reiniciarRestauraFixtureYContador() throws Exception {
        var s0 = app(); var b = base(s0);
        reservar(b,"cliente-a","BASICO","10:00:00",200);
        assertEquals(s0, post(b+"/reiniciar","{}",200));
        assertEquals("cita-3", cita(reservar(b,"cliente-a","BASICO","10:00:00",200),"cita-3").path("id").asText());
    }
    @Test void sesionesAisladas() throws Exception {
        var x = base(app()); var y = base(app());
        reservar(x,"cliente-a","BASICO","10:00:00",200);
        var sy = get(y);
        assertEquals(2, sy.path("citas").size());
        assertEquals(0, cliente(sy,"cliente-a").path("puntos").asInt());
    }
}
