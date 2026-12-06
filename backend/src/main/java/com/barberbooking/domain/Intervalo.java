package com.barberbooking.domain;

import java.time.LocalDateTime;

public record Intervalo(LocalDateTime inicio, LocalDateTime fin) {
    public Intervalo {
        if (inicio == null || fin == null || !fin.isAfter(inicio))
            throw new Regla(400, "Intervalo inválido");
    }
    public boolean solapa(Intervalo otro) {
        return inicio.isBefore(otro.fin) && otro.inicio.isBefore(fin);
    }
}
