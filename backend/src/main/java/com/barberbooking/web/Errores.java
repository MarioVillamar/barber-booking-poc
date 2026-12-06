package com.barberbooking.web;

import com.barberbooking.domain.Regla;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.*;

@RestControllerAdvice
public class Errores {
    public record ErrorDto(String codigo, String mensaje) {}
    @ExceptionHandler(Regla.class)
    public ResponseEntity<ErrorDto> regla(Regla e) {
        String codigo=switch(e.estado()) { case 400 -> "ENTRADA_INVALIDA"; case 404 -> "NO_ENCONTRADO"; default -> "REGLA_NEGOCIO"; };
        return ResponseEntity.status(e.estado()).body(new ErrorDto(codigo,e.getMessage()));
    }
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorDto> entrada(HttpMessageNotReadableException e) {
        return ResponseEntity.badRequest().body(new ErrorDto("ENTRADA_INVALIDA","JSON o valores inválidos"));
    }
}
