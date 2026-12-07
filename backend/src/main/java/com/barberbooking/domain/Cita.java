package com.barberbooking.domain;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import static com.barberbooking.domain.Regla.exigir;

public class Cita {
    private final String id, clienteId, barberoId;
    private final LocalDateTime inicio;
    protected Servicio servicio;
    private BigDecimal precio;
    private int duracion;
    private EstadoCita estado = EstadoCita.PENDIENTE;
    private final List<Pago> pagos = new ArrayList<>();

    private final java.util.function.Function<Servicio,BigDecimal> anticipo;

    public Cita(String id, String clienteId, String barberoId, Servicio servicio, LocalDateTime inicio) {
        this(id,clienteId,barberoId,servicio,inicio,Servicio::anticipo);
    }
    public Cita(String id, String clienteId, String barberoId, Servicio servicio, LocalDateTime inicio,
                java.util.function.Function<Servicio,BigDecimal> anticipo) {
        this.anticipo=java.util.Objects.requireNonNull(anticipo);
        this.id=id; this.clienteId=clienteId; this.barberoId=barberoId; this.inicio=inicio;
        this.servicio=servicio; precio=servicio.precio(); duracion=servicio.duracion();
    }
    public String id() { return id; }
    public String clienteId() { return clienteId; }
    public String barberoId() { return barberoId; }
    public LocalDateTime inicio() { return inicio; }
    public Servicio servicio() { return servicio; }
    public BigDecimal precio() { return precio; }
    public int duracion() { return duracion; }
    public EstadoCita estado() { return estado; }
    public List<Pago> pagos() { return List.copyOf(pagos); }
    public BigDecimal total() { return pagos.stream().map(Pago::monto).reduce(Dinero.cero(), BigDecimal::add); }
    public Intervalo reservado() { return new Intervalo(inicio, inicio.plusMinutes(duracion)); }
    public Intervalo requerido() { return new Intervalo(inicio, inicio.plusMinutes(servicio.duracion())); }
    public boolean activa() { return estado==EstadoCita.PENDIENTE || estado==EstadoCita.CONFIRMADA; }
    public void modificable() { exigir(activa(), "Cita terminal"); }
    public void pagar(BigDecimal monto) {
        modificable();
        Pago pago = new Pago(monto);
        exigir(total().add(monto).compareTo(precio)<=0, "Pago excede precio registrado");
        pagos.add(pago);
    }
    public BigDecimal anticipoRequerido() { return anticipo.apply(servicio); }
    public void confirmar() {
        exigir(estado==EstadoCita.PENDIENTE, "Solo pendiente puede confirmarse");
        exigir(total().compareTo(anticipoRequerido())>=0, "Anticipo insuficiente");
        estado=EstadoCita.CONFIRMADA;
    }
    public void cancelar() {
        exigir(estado==EstadoCita.PENDIENTE && pagos.isEmpty(), "Solo pendiente sin pagos puede cancelarse");
        estado=EstadoCita.CANCELADA;
    }
    public void completar() {
        exigir(estado==EstadoCita.CONFIRMADA && total().compareTo(precio)==0,
                "Completar requiere confirmación y pago total");
        estado=EstadoCita.COMPLETADA;
    }
    public void validarCambio(Servicio nuevo, BigDecimal adicional) {
        Dinero.normalizar(adicional);
        exigir(estado==EstadoCita.CONFIRMADA, "Cambio requiere cita confirmada");
        BigDecimal propuesto=total().add(adicional);
        exigir(propuesto.compareTo(nuevo.precio())<=0, "Cambio no admite reembolso ni sobrepago");
        exigir(propuesto.compareTo(nuevo.anticipo())>=0, "Anticipo nuevo insuficiente");
    }
    /** La agenda ya fue validada por el coordinador antes de esta mutación. */
    public void cambiar(Servicio nuevo, BigDecimal adicional) {
        validarCambio(nuevo, adicional);
        servicio=nuevo; precio=nuevo.precio(); duracion=nuevo.duracion();
        if(adicional.signum()>0) pagos.add(new Pago(adicional));
    }
}
