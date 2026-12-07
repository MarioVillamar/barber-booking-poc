package com.barberbooking.application;

import com.barberbooking.domain.*;
import com.barberbooking.experiment.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import static com.barberbooking.domain.Regla.exigir;
import static com.barberbooking.application.Snapshot.*;

/** Monitor por sesión: mutación y captura de respuesta comparten la misma sección crítica. */
public final class SesionExperimento {
    private final String id, escenario;
    private final ModoExperimento modo;
    private final Map<String,Cliente> clientes = new LinkedHashMap<>();
    private final Map<String,Cita> citas = new LinkedHashMap<>();
    private final Barbero barbero = new Barbero("barbero-1", "Barbero ficticio", new Agenda());
    private int contador;

    public SesionExperimento(String id, ModoExperimento modo, String escenario) {
        if(modo==null || !Set.of("B","C","UNICO").contains(escenario==null?"":escenario))
            throw new Regla(400,"Modo y escenario requeridos");
        if((modo==ModoExperimento.APLICACION)!=escenario.equals("UNICO"))
            throw new Regla(400,"Modo incompatible con escenario");
        if(modo!=ModoExperimento.CONTROL && modo!=ModoExperimento.APLICACION &&
                (modo==ModoExperimento.ENCAPSULAMIENTO)!=escenario.equals("B"))
            throw new Regla(400,"Modo incompatible con escenario");
        this.id=id; this.modo=modo; this.escenario=escenario;
        reiniciar();
    }
    public synchronized Snapshot reiniciar() {
        citas.clear(); clientes.clear(); contador=0;
        if(modo==ModoExperimento.APLICACION) { fixtureUnico(); return snapshot(); }
        for(String letra:List.of("a","b","c")) {
            CuentaFidelizacion f=nuevaFidelizacion();
            clientes.put("cliente-"+letra,new Cliente("cliente-"+letra,"Cliente "+letra.toUpperCase(),f));
        }
        int cantidad=escenario.equals("B")?3:(modo==ModoExperimento.HERENCIA?2:0);
        for(int i=0;i<cantidad;i++) {
            Cita c=reservarInterno(escenario.equals("B")?"cliente-"+List.of("a","b","c").get(i):"cliente-a",
                    barbero.id(), "BASICO", LocalDateTime.of(2026,1,15,10,0).plusMinutes(i*30L));
            c.pagar(Dinero.leer(escenario.equals("B")?"5.00":"10.00")); c.confirmar();
        }
        return snapshot();
    }
    private boolean porReserva() {
        return modo==ModoExperimento.ABSTRACCION || modo==ModoExperimento.APLICACION;
    }
    private CuentaFidelizacion nuevaFidelizacion() {
        return porReserva()?new FidelizacionPorReserva():new Fidelizacion();
    }
    private BigDecimal anticipo(Servicio servicio) {
        // La sobrecarga se resuelve por el tipo declarado Servicio, no por el objeto Premium.
        return modo==ModoExperimento.POLIMORFISMO || modo==ModoExperimento.APLICACION?
                new AnticipoSobrecargado().calcular(servicio):servicio.anticipo();
    }
    /** APLICACION compone los cuatro defectos; las variantes aisladas no los mezclan. */
    private void fixtureUnico() {
        Map<String,String> nombres=new LinkedHashMap<>();
        nombres.put("cliente-a","Lucía Andrade"); nombres.put("cliente-b","Mateo Quiroga");
        nombres.put("cliente-c","Valentina Rojas");
        nombres.forEach((id,nombre)->clientes.put(id,new Cliente(id,nombre,nuevaFidelizacion())));
        int i=0;
        for(String otro:List.of("cliente-b","cliente-c")) {
            Cita c=reservarInterno(otro,barbero.id(),"BASICO",LocalDateTime.of(2026,1,15,10,30).plusMinutes(30L*i++));
            c.pagar(Dinero.leer("5.00")); c.confirmar();
        }
    }
    private Servicio servicio(String codigo) {
        Servicio ref=Servicio.referencia(codigo);
        boolean basicoDefectuoso=modo==ModoExperimento.HERENCIA || modo==ModoExperimento.APLICACION;
        return basicoDefectuoso && codigo.equals("BASICO")?new ServicioBasicoDefectuoso():ref;
    }
    private Cliente cliente(String id) {
        Cliente c=clientes.get(id);
        if(c==null) throw new Regla(404,"Cliente inexistente");
        return c;
    }
    private Cita cita(String id) {
        Cita c=citas.get(id);
        if(c==null) throw new Regla(404,"Cita inexistente");
        return c;
    }
    private Cita reservarInterno(String clienteId, String barberoId, String codigo, LocalDateTime inicio) {
        Cliente cliente=cliente(clienteId);
        if(!barbero.id().equals(barberoId)) throw new Regla(404,"Barbero inexistente");
        Servicio s=servicio(codigo);
        if(inicio==null) throw new Regla(400,"Inicio requerido");
        barbero.agenda().disponible(citas.values(),barberoId,"",new Intervalo(inicio,inicio.plusMinutes(s.duracion())));
        String citaId="cita-"+(contador+1);
        Cita c=modo==ModoExperimento.ENCAPSULAMIENTO || modo==ModoExperimento.APLICACION?
                new CitaExpuesta(citaId,clienteId,barberoId,s,inicio,this::anticipo):
                new Cita(citaId,clienteId,barberoId,s,inicio,this::anticipo);
        citas.put(citaId,c); contador++;
        if(cliente.fidelizacion() instanceof FidelizacionPorReserva defectuosa) defectuosa.alReservar(c);
        // Alternativa correcta: no acreditar aquí; alCompletar valida la prestación elegible.
        return c;
    }
    public synchronized Snapshot reservar(String cliente, String barbero, String servicio, LocalDateTime inicio) {
        reservarInterno(cliente,barbero,servicio,inicio);
        return snapshot();
    }
    public synchronized Snapshot pagar(String cita, BigDecimal monto) {
        cita(cita).pagar(monto); return snapshot();
    }
    public synchronized Snapshot confirmar(String cita) { cita(cita).confirmar(); return snapshot(); }
    public synchronized Snapshot cancelar(String cita) { cita(cita).cancelar(); return snapshot(); }
    public synchronized Snapshot completar(String id) {
        Cita c=cita(id); c.completar();
        if(cliente(c.clienteId()).fidelizacion() instanceof Fidelizacion correcta) correcta.alCompletar(c);
        return snapshot();
    }
    public synchronized Snapshot cambiar(String id, String codigo, BigDecimal adicional) {
        Cita c=cita(id); Servicio nuevo=servicio(codigo);
        adicional=Dinero.normalizar(adicional);
        exigir(c.estado()==EstadoCita.CONFIRMADA,"Cambio requiere confirmación");
        if(c instanceof CitaExpuesta expuesta) { // ENCAPSULAMIENTO y APLICACION
            exigir(c.total().add(adicional).compareTo(c.precio())<=0,"Pago excede precio registrado");
            // El setter es la única mutación incoherente, el pago conserva validación habitual.
            if(adicional.signum()>0) c.pagar(adicional);
            expuesta.setServicio(nuevo);
        } else {
            c.validarCambio(nuevo,adicional);
            barbero.agenda().disponible(citas.values(),c.barberoId(),c.id(),
                    new Intervalo(c.inicio(),c.inicio().plusMinutes(nuevo.duracion())));
            c.cambiar(nuevo,adicional);
        }
        return snapshot();
    }
    public synchronized Snapshot canjear(String cliente) { cliente(cliente).fidelizacion().canjear(); return snapshot(); }
    private static String fecha(LocalDateTime fecha) { return fecha.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME); }
    public synchronized Snapshot snapshot() {
        List<ServicioDto> catalogo=List.of(new ServicioBasico(),new ServicioPremium()).stream()
                .map(s->new ServicioDto(s.codigo(),s.codigo().equals("BASICO")?"Básico":"Premium",
                        s.precio().toPlainString(),s.duracion(),s.calcularPuntos())).toList();
        var clientesDto=clientes.values().stream().map(c->new ClienteDto(c.id(),c.nombre(),
                c.fidelizacion().puntos(),c.fidelizacion().recompensas())).toList();
        var citasDto=citas.values().stream().map(c->new CitaDto(c.id(),c.clienteId(),c.barberoId(),
                c.servicio().codigo(),c.estado().name(),fecha(c.inicio()),fecha(c.reservado().fin()),
                fecha(c.requerido().fin()),c.precio().toPlainString(),c.servicio().precio().toPlainString(),
                c.duracion(),c.servicio().duracion(),c.total().toPlainString(),
                c.precio().subtract(c.total()).toPlainString(),c.anticipoRequerido().toPlainString(),
                c.pagos().stream().map(p->new PagoDto(p.monto().toPlainString())).toList())).toList();
        return new Snapshot(id,modo.name(),escenario,catalogo,clientesDto,
                List.of(new BarberoDto(barbero.id(),barbero.nombre())),citasDto,diagnostico());
    }
    private Diagnostico diagnostico() {
        List<Violacion> v=new ArrayList<>();
        BigDecimal potencial=Dinero.cero(), materializado=Dinero.cero();
        int minutos=0;
        for(Cita c:citas.values()) {
            if(c.precio().compareTo(c.servicio().precio())!=0 || c.duracion()!=c.servicio().duracion())
                v.add(new Violacion("RN-01",c.id(),"Precio o duración registrados no corresponden al servicio"));
            if((c.estado()==EstadoCita.CONFIRMADA || c.estado()==EstadoCita.COMPLETADA)
                    && c.total().compareTo(c.servicio().anticipo())<0)
                v.add(new Violacion("RN-02",c.id(),"Anticipo inferior al correcto"));
            if(c.estado()!=EstadoCita.CANCELADA) {
                for(Cita otra:citas.values()) {
                    if(!c.id().equals(otra.id()) && otra.estado()!=EstadoCita.CANCELADA
                            && c.barberoId().equals(otra.barberoId()) && c.requerido().solapa(otra.reservado())
                            && !c.reservado().solapa(otra.reservado()))
                        v.add(new Violacion("RN-03",c.id(),"Duración requerida invade "+otra.id()));
                }
                BigDecimal diferencia=c.servicio().precio().subtract(c.precio()).max(Dinero.cero());
                if(c.estado()==EstadoCita.COMPLETADA) materializado=materializado.add(diferencia);
                else potencial=potencial.add(diferencia);
                minutos+=Math.max(0,c.servicio().duracion()-c.duracion());
            }
        }
        for(Cliente cliente:clientes.values()) {
            for(var registro:cliente.fidelizacion().acreditaciones().entrySet()) {
                Cita c=citas.get(registro.getKey());
                if(porReserva() ||
                        c.estado()!=EstadoCita.COMPLETADA || c.total().compareTo(c.precio())!=0)
                    v.add(new Violacion("RN-04",c.id(),"Acreditación por reserva sin prestación elegible"));
                if(registro.getValue()!=Servicio.referencia(c.servicio().codigo()).calcularPuntos())
                    v.add(new Violacion("RN-05",c.id(),"Puntos acreditados: "+registro.getValue()));
            }
        }
        int puntos=clientes.values().stream().mapToInt(c->c.fidelizacion().puntos()).sum();
        int recompensas=clientes.values().stream().mapToInt(c->c.fidelizacion().recompensas()).sum();
        long completadas=citas.values().stream().filter(c->c.estado()==EstadoCita.COMPLETADA).count();
        BigDecimal pagos=citas.values().stream().map(Cita::total).reduce(Dinero.cero(),BigDecimal::add);
        String esperado=modo==ModoExperimento.APLICACION?
                "Reglas protegidas: acreditar al completar y pagar, cambio coherente, disponibilidad por duración requerida":
                escenario.equals("B")?"Cambio protegido: disponibilidad y anticipo; básico $10/30 min si se rechaza":
                modo==ModoExperimento.POLIMORFISMO?"Premium requiere anticipo $17.50 (50% de $35.00)":
                "Solo prestaciones completadas y pagadas: básico 1, premium 3; canje consume 5";
        return new Diagnostico(v,esperado,"Completadas: "+completadas+"; pagos: $"+pagos+
                "; puntos: "+puntos+"; recompensas: "+recompensas,
                "Ingreso potencial no percibido: $"+potencial+"; diferencia tras completar: $"+materializado+
                "; minutos no reservados: "+minutos+"; valor comercial recompensas: $"+
                new BigDecimal("10.00").multiply(BigDecimal.valueOf(recompensas)));
    }
}
