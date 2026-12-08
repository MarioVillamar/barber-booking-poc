package com.barberbooking.application;

import java.util.List;

/** DTOs profundamente inmutables: nunca se entregan entidades del dominio al transporte. */
public record Snapshot(String id, String modo, String escenario, List<ServicioDto> catalogo,
        List<ClienteDto> clientes, List<BarberoDto> barberos, List<CitaDto> citas, Diagnostico diagnostico) {
    public Snapshot {
        catalogo=List.copyOf(catalogo); clientes=List.copyOf(clientes);
        barberos=List.copyOf(barberos); citas=List.copyOf(citas);
    }
    public record ServicioDto(String codigo, String nombre, String precio, String anticipo, int duracionMinutos, int puntos) {}
    public record ClienteDto(String id, String nombre, int puntos, int recompensas) {}
    public record BarberoDto(String id, String nombre) {}
    public record PagoDto(String monto) {}
    public record CitaDto(String id, String clienteId, String barberoId, String servicio, String estado,
            String inicio, String finReservado, String finRequerido, String precioAcordado, String precioCorrecto,
            int duracionReservada, int duracionRequerida, String totalPagado, String saldoPendiente,
            String anticipoRequerido, List<PagoDto> pagos) {
        public CitaDto { pagos=List.copyOf(pagos); }
    }
    public record Violacion(String regla, String citaId, String detalle) {}
    public record Diagnostico(List<Violacion> violaciones, String esperado, String observado, String impacto) {
        public Diagnostico { violaciones=List.copyOf(violaciones); }
    }
}
