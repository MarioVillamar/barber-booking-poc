package com.barberbooking.domain;

/** Rechazo sin mutación: entrada inválida, recurso ausente o regla de negocio. */
public class Regla extends RuntimeException {
    private final int estado;
    public Regla(int estado, String mensaje) { super(mensaje); this.estado = estado; }
    public int estado() { return estado; }
    public static void exigir(boolean condicion, String mensaje) {
        if (!condicion) throw new Regla(409, mensaje);
    }
}
