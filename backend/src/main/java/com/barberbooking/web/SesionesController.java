package com.barberbooking.web;

import com.barberbooking.application.*;
import com.barberbooking.domain.*;
import com.barberbooking.experiment.ModoExperimento;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDateTime;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/sesiones")
public class SesionesController {
    private final ConcurrentHashMap<String,SesionExperimento> sesiones = new ConcurrentHashMap<>();
    public record Crear(ModoExperimento modo, String escenario) {}
    public record Reserva(String clienteId, String barberoId, String servicio, LocalDateTime inicio) {}
    public record PagoRequest(String monto) {}
    public record Cambio(String servicio, String pagoAdicional) {}
    private SesionExperimento sesion(String id) {
        var s=sesiones.get(id);
        if(s==null) throw new Regla(404,"Sesión inexistente");
        return s;
    }
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public Snapshot crear(@RequestBody Crear r) {
        String id=UUID.randomUUID().toString();
        var s=new SesionExperimento(id,r.modo(),r.escenario());
        sesiones.put(id,s); return s.snapshot();
    }
    @GetMapping("/{id}")
    public Snapshot consultar(@PathVariable String id) { return sesion(id).snapshot(); }
    @PostMapping("/{id}/reiniciar")
    public Snapshot reiniciar(@PathVariable String id) { return sesion(id).reiniciar(); }
    @PostMapping("/{id}/citas")
    public Snapshot reservar(@PathVariable String id, @RequestBody Reserva r) {
        if(r.clienteId()==null || r.barberoId()==null || r.servicio()==null || r.inicio()==null)
            throw new Regla(400,"Reserva incompleta");
        return sesion(id).reservar(r.clienteId(),r.barberoId(),r.servicio(),r.inicio());
    }
    @PostMapping("/{id}/citas/{citaId}/pagos")
    public Snapshot pagar(@PathVariable String id, @PathVariable String citaId, @RequestBody PagoRequest r) {
        return sesion(id).pagar(citaId,Dinero.leer(r.monto()));
    }
    @PostMapping("/{id}/citas/{citaId}/confirmar")
    public Snapshot confirmar(@PathVariable String id, @PathVariable String citaId) {
        return sesion(id).confirmar(citaId);
    }
    @PostMapping("/{id}/citas/{citaId}/cancelar")
    public Snapshot cancelar(@PathVariable String id, @PathVariable String citaId) {
        return sesion(id).cancelar(citaId);
    }
    @PostMapping("/{id}/citas/{citaId}/completar")
    public Snapshot completar(@PathVariable String id, @PathVariable String citaId) {
        return sesion(id).completar(citaId);
    }
    @PostMapping("/{id}/citas/{citaId}/cambiar-servicio")
    public Snapshot cambiar(@PathVariable String id, @PathVariable String citaId, @RequestBody Cambio r) {
        return sesion(id).cambiar(citaId,r.servicio(),
                r.pagoAdicional()==null?Dinero.cero():Dinero.leer(r.pagoAdicional()));
    }
    @PostMapping("/{id}/clientes/{clienteId}/canjes")
    public Snapshot canjear(@PathVariable String id, @PathVariable String clienteId) {
        return sesion(id).canjear(clienteId);
    }
}
