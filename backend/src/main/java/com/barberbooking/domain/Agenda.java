package com.barberbooking.domain;

import java.util.Collection;
import static com.barberbooking.domain.Regla.exigir;

public final class Agenda {
    public void disponible(Collection<Cita> citas, String barbero, String excluir, Intervalo intervalo) {
        exigir(citas.stream().noneMatch(c -> c.activa() && c.barberoId().equals(barbero)
                && !c.id().equals(excluir) && c.reservado().solapa(intervalo)), "Horario ocupado");
    }
}
