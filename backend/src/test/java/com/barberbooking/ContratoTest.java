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

@SpringBootTest
@AutoConfigureMockMvc
class ContratoTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    JsonNode post(String path, String body, int status) throws Exception {
        var response = mvc.perform(postRequest(path, body)).andReturn().getResponse();
        assertEquals(status, response.getStatus(), response.getContentAsString());
        return json.readTree(response.getContentAsString());
    }
    org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder postRequest(String path, String body) {
        return org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(path)
                .contentType("application/json").content(body);
    }
    JsonNode create(String mode, String scenario) throws Exception {
        return post("/api/sesiones", "{\"modo\":\""+mode+"\",\"escenario\":\""+scenario+"\"}", 201);
    }
    @Test void crearReiniciarYAislar() throws Exception {
        var a = create("CONTROL","B");
        assertEquals(3, a.path("citas").size());
        assertEquals("10.00", a.at("/citas/0/precioAcordado").asText());
        var b = create("CONTROL","C");
        assertEquals(0, b.path("citas").size());
        var reset = post("/api/sesiones/"+a.path("id").asText()+"/reiniciar", "{}",200);
        assertEquals(a, reset);
    }
    @Test void catalogoExponeAnticipoDelServicioEnControl() throws Exception {
        var s = create("CONTROL","UNICO");
        assertEquals("BASICO", s.at("/catalogo/0/codigo").asText());
        assertEquals("10.00", s.at("/catalogo/0/precio").asText());
        assertEquals("5.00", s.at("/catalogo/0/anticipo").asText());
        assertEquals("35.00", s.at("/catalogo/1/precio").asText());
        assertEquals("17.50", s.at("/catalogo/1/anticipo").asText());
        assertEquals(90, s.at("/catalogo/1/duracionMinutos").asInt());
    }
    String base(JsonNode s) { return "/api/sesiones/"+s.path("id").asText(); }
    JsonNode reserve(String b, String service, String time) throws Exception {
        return post(b+"/citas", "{\"clienteId\":\"cliente-a\",\"barberoId\":\"barbero-1\",\"servicio\":\""+service+"\",\"inicio\":\"2026-01-15T"+time+"\"}",200);
    }
    JsonNode finish(String b, int n, String amount) throws Exception {
        String p=b+"/citas/cita-"+n;
        post(p+"/pagos","{\"monto\":\""+amount+"\"}",200);
        post(p+"/confirmar","{}",200);
        return post(p+"/completar","{}",200);
    }
    @Test void abstraccionYControl() throws Exception {
        for (String mode : new String[]{"ABSTRACCION","CONTROL"}) {
            String b=base(create(mode,"C")); JsonNode s=null;
            for(int i=1;i<=5;i++) {
                reserve(b,"BASICO","10:00:00");
                s=post(b+"/citas/cita-"+i+"/cancelar","{}",200);
            }
            if(mode.equals("CONTROL")) { // CONTROL no acredita reservas canceladas.
                assertEquals(0,s.at("/clientes/0/puntos").asInt());
                post(b+"/clientes/cliente-a/canjes","{}",409);
                assertFalse(s.path("diagnostico").path("violaciones").toString().contains("RN-04"));
                continue;
            }
            assertEquals(5,s.at("/clientes/0/puntos").asInt());
            s=post(b+"/clientes/cliente-a/canjes","{}",200);
            assertEquals(0,s.at("/clientes/0/puntos").asInt());
            assertEquals(1,s.at("/clientes/0/recompensas").asInt());
            assertTrue(s.path("diagnostico").path("violaciones").toString().contains("RN-04"));
        }
    }
    @Test void herenciaYControl() throws Exception {
        for(String mode:new String[]{"HERENCIA","CONTROL"}) {
            String b=base(create(mode,"C"));
            if(mode.equals("CONTROL")) {
                reserve(b,"BASICO","10:00:00"); finish(b,1,"10.00");
                reserve(b,"BASICO","10:30:00"); finish(b,2,"10.00");
            } else {
                post(b+"/citas/cita-1/completar","{}",200);
                post(b+"/citas/cita-2/completar","{}",200);
            }
            var s=json.readTree(mvc.perform(get(b)).andReturn().getResponse().getContentAsString());
            assertEquals(mode.equals("CONTROL")?2:6,s.at("/clientes/0/puntos").asInt());
            post(b+"/citas/cita-2/completar","{}",409);
            s=post(b+"/clientes/cliente-a/canjes","{}",mode.equals("CONTROL")?409:200);
            if(!mode.equals("CONTROL")) {
                assertEquals(1,s.at("/clientes/0/puntos").asInt());
                assertTrue(s.path("diagnostico").path("violaciones").toString().contains("RN-05"));
            }
        }
    }
    @Test void encapsulamientoYRechazoAtomico() throws Exception {
        for(String mode:new String[]{"CONTROL","ENCAPSULAMIENTO"}) {
            var original=create(mode,"B"); String b=base(original), p=b+"/citas/cita-1";
            post(p+"/cambiar-servicio","{\"servicio\":\"PREMIUM\",\"pagoAdicional\":\"12.50\"}",409);
            assertEquals(original,json.readTree(mvc.perform(get(b)).andReturn().getResponse().getContentAsString()));
            var s=post(p+"/cambiar-servicio","{\"servicio\":\"PREMIUM\"}",mode.equals("CONTROL")?409:200);
            if(mode.equals("CONTROL")) continue;
            assertEquals("10.00",s.at("/citas/0/precioAcordado").asText());
            assertEquals(30,s.at("/citas/0/duracionReservada").asInt());
            assertEquals(90,s.at("/citas/0/duracionRequerida").asInt());
            // 4 original service violations + 3 reservation credits + stale Basic points after setter.
            assertEquals(8,s.at("/diagnostico/violaciones").size());
            assertEquals(3,java.util.stream.StreamSupport.stream(s.at("/diagnostico/violaciones").spliterator(),false)
                    .filter(v->v.path("regla").asText().equals("RN-04")).count());
            assertTrue(s.at("/diagnostico/violaciones").toString().contains("RN-05"));
            post(p+"/pagos","{\"monto\":\"5.00\"}",200);
            s=post(p+"/completar","{}",200);
            assertEquals("COMPLETADA",s.at("/citas/0/estado").asText());
            assertTrue(s.at("/diagnostico/violaciones").toString().contains("RN-03"));
        }
    }
    @Test void controlesPositivosYEntradasProtegidas() throws Exception {
        String b=base(create("CONTROL","C"));
        reserve(b,"BASICO","10:00:00");
        String p=b+"/citas/cita-1";
        post(p+"/pagos","{\"monto\":\"-1.00\"}",400);
        post(p+"/pagos","{\"monto\":\"11.00\"}",409);
        post(p+"/confirmar","{}",409);
        post(p+"/completar","{}",409);
        post(p+"/pagos","{\"monto\":\"5.00\"}",200);
        post(p+"/confirmar","{}",200);
        post(p+"/cancelar","{}",409);
        post(p+"/cambiar-servicio","{\"servicio\":\"PREMIUM\"}",409);
        var s=post(p+"/cambiar-servicio","{\"servicio\":\"PREMIUM\",\"pagoAdicional\":\"12.50\"}",200);
        assertEquals("35.00",s.at("/citas/0/precioAcordado").asText());
        assertEquals("17.50",s.at("/citas/0/totalPagado").asText());
        post(p+"/cambiar-servicio","{\"servicio\":\"BASICO\"}",409);
        post(p+"/pagos","{\"monto\":\"17.50\"}",200);
        s=post(p+"/completar","{}",200);
        assertEquals(3,s.at("/clientes/0/puntos").asInt(),"CONTROL acredita al completar según el servicio final");
        post(p+"/pagos","{\"monto\":\"1.00\"}",409);
        reserve(b,"BASICO","11:30:00");
        post(b+"/citas","{\"clienteId\":\"cliente-a\",\"barberoId\":\"barbero-1\",\"servicio\":\"BASICO\",\"inicio\":\"2026-01-15T11:40:00\"}",409);
    }
    @Test void cincoBasicosUnCanje() throws Exception {
        String b=base(create("CONTROL","C")); JsonNode s=null;
        for(int i=1;i<=5;i++) {
            reserve(b,"BASICO","10:00:00"); s=finish(b,i,"10.00");
        }
        assertEquals(5,s.at("/clientes/0/puntos").asInt());
        s=post(b+"/clientes/cliente-a/canjes","{}",200);
        assertEquals(0,s.at("/clientes/0/puntos").asInt());
        assertEquals(1,s.at("/clientes/0/recompensas").asInt());
        post(b+"/clientes/cliente-a/canjes","{}",409);
    }
    @Test void transporteExigeTiposYErroresEstructurados() throws Exception {
        String b=base(create("CONTROL","B"));
        var e=post(b+"/citas/cita-1/pagos","{\"monto\":5}",400);
        assertEquals("ENTRADA_INVALIDA",e.path("codigo").asText());
        assertTrue(e.path("mensaje").isTextual());
        post(b+"/citas/cita-1/pagos","{\"monto\":\"0.00\"}",400);
        post(b+"/citas/cita-1/pagos","{\"monto\":\"1.001\"}",400);
        post(b+"/citas/cita-1/pagos","{}",400);
        post(b+"/citas/cita-1/cambiar-servicio","{\"servicio\":\"OTRO\"}",400);
        post(b+"/citas","{}",400);
        post(b+"/citas","{\"clienteId\":\"cliente-a\",\"barberoId\":\"barbero-1\",\"servicio\":\"BASICO\",\"inicio\":\"ayer\"}",400);
        post(b+"/citas/cita-inexistente/completar","{}",404);
        var response=mvc.perform(get("/api/sesiones/inexistente")).andReturn().getResponse();
        assertEquals(404,response.getStatus());
        assertEquals("NO_ENCONTRADO",json.readTree(response.getContentAsString()).path("codigo").asText());
    }
    @Test void entradasYRecursosInvalidos() throws Exception {
        post("/api/sesiones", "{\"modo\":0,\"escenario\":\"B\"}",400);
        post("/api/sesiones", "{\"modo\":\"OTRO\",\"escenario\":\"B\"}",400);
        post("/api/sesiones", "{\"modo\":\"HERENCIA\",\"escenario\":\"B\"}",400);
        post("/api/sesiones", "{",400);
        post("/api/sesiones/no-existe/reiniciar","{}",404);
    }
}
