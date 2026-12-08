# Filo · barbería — aplicación del cliente

Aplicación React de una barbería ficticia de Quito donde la clienta `cliente-a` reserva turnos, paga, cambia de servicio, consulta sus puntos y canjea regalos. React 19.1.0, TypeScript 5.8.3, Vite 6.4.6 y Vitest 4.1.12; versiones exactas en `package.json` y resolución en `package-lock.json`. Node 22.x (validado con 22.16.0), npm 10.9.2. CSS local y fuentes del sistema, sin servicios externos.

## Ejecutar

Con Node 22 en PATH, desde `frontend/`:

```sh
npm ci
npm test
npm run build
npm run dev
```

El backend debe ejecutarse en `127.0.0.1:8080`; Vite escucha solo en loopback y reenvía `/api` al backend. Contrato: `../docs/API.md` (sección «Aplicación del cliente»).

## Cómo funciona

- La cabecera tiene el selector «Ambiente: Control | Experimento» (`SelectorAmbiente`, `aria-pressed`). Experimento usa `APLICACION/UNICO` (`barberbooking.sesion`); Control usa `CONTROL/UNICO` (`barberbooking.sesion.control`). La elección se guarda en `barberbooking.ambiente`; cada ambiente conserva su propia sesión y «Restablecer» solo afecta al activo.
- Solo en Control, «Cambiar servicio» muestra cuánto falta por pagar del servicio elegido (anticipo y total vienen del backend en `catalogo[].anticipo`/`precio`; React solo resta) con los botones «Pagar anticipo y cambiar» y «Pagar todo y cambiar»; Experimento no lo muestra.
- Al cargar lee `localStorage["barberbooking.sesion"]` y consulta esa sesión; si falta o responde 404, crea una sesión nueva en el backend y guarda su id (`src/api.ts`, único adaptador de red).
- Secciones: **Reservar** (servicio → día → horario en la «pizarra de turnos»), **Mis citas** (pagar anticipo, cancelar, pagar saldo, cambiar servicio, simular la atención de la barbería) y **Mis puntos** (canje). En móvil se cambia de sección con la barra inferior; desde 960 px se muestran en dos columnas.
- El frontend no calcula reglas de negocio: precios, puntos, importes y autorización los decide el backend. Los horarios «Ocupado» solo reflejan las citas pendientes/confirmadas del estado recibido. Los rechazos se muestran como «No se pudo <acción>: <mensaje>» y van seguidos de un GET de refresco; las mutaciones no se reintentan.
- El pie ofrece «Restablecer datos de demostración» con confirmación en línea.
- Código: `App` (sesión, acciones, avisos), `Reservar` + `PizarraTurnos`, `MisCitas`, `MisPuntos`, `format.ts` (solo formato de texto), `types.ts` (contrato de la API).

## Pruebas

- `src/api.test.ts`: importes como cadenas, errores HTTP con su estado, caída de red.
- `src/App.test.tsx` (fetch simulado con `src/test-utils.ts`): sesión guardada reutilizada y creación tras 404, reinicio con confirmación, cuerpo de reserva, horarios ocupados desde el estado, anticipo + confirmación en secuencia y fallo parcial, cancelar, pagar saldo, cambio de servicio con y sin pago adicional, simular atención, canje, rechazo con GET de refresco, error de red, controles deshabilitados durante la acción y ausencia de datos internos en pantalla.
- RED/GREEN en `red-evidence.txt` (RED: 21 de 24 pruebas fallidas; GREEN: 24/24). Después se añadió la prueba de apertura simultánea de sesión (RED: dos `POST`; GREEN: uno), total **25/25**.
- Son pruebas con fetch simulado. El recorrido real contra el backend está en `../scripts/browser-smoke.mjs` (ver README raíz).

## Dependencias y auditoría

Las dependencias no cambiaron en esta versión. `npm audit --json` termina con **0 vulnerabilidades conocidas**, incluyendo dependencias de desarrollo.

- Historial: el primer `npm audit --json` conservado (`audit-before.json`) terminó con exit 1 y **4 paquetes vulnerables (1 moderado, 1 alto, 2 críticos)**; los pins previos Vite 6.4.1/Vitest 3.2.6 aún estaban afectados. Con Vite 6.4.6 y Vitest 4.1.12, lockfile y overrides referenciando esos mismos pins, la auditoría posterior (`audit-after.json`) dio 0 vulnerabilidades, exit 0. No se usaron `audit fix`, `--force`, omisiones de dependencias ni desactivación de auditoría. Ver [diagnóstico completo y evidencia](DEPENDENCY-AUDIT.md).
- Sigue la deprecación no bloqueante de `whatwg-encoding`; una auditoría limpia no garantiza ausencia de vulnerabilidades desconocidas.
- No se realizó una auditoría completa de accesibilidad. Los pares de color de `src/styles.css` se calcularon contra WCAG AA; el texto Fieltro sobre Latón (4.4:1) solo se usa en tamaño grande y negrita.
