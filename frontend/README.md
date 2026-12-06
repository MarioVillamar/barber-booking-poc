# Laboratorio React — BarberBooking

React 19.1.0, TypeScript 5.8.3, Vite 6.4.6 y Vitest 4.1.12; versiones exactas en `package.json` y resolución en `package-lock.json`. Node 22.x (validado con 22.16.0), npm 10.9.2. CSS local, sin servicios externos.

## Ejecutar

Con Node 22 en PATH, desde `frontend/`:

```sh
npm ci
npm test
npm run build
npm run dev
```

El backend debe ejecutarse en `127.0.0.1:8080`; Vite escucha solo en loopback y reenvía `/api` al backend. No se modifica el contrato de `../docs/API.md`.

## Reproducción

1. Seleccionar modo y crear sesión. La configuración superior corresponde a la **próxima** sesión; el encabezado inferior identifica la sesión activa.
2. Seguir la guía del modo usando formularios y operaciones públicas. Toda autorización, cálculo de importes/puntos y diagnóstico proviene de Java.
3. Consultar catálogo, agenda, condiciones económicas, saldos, pagos y diagnóstico. Las hipótesis y los resultados observados se identifican por separado.
4. Para comparar, seleccionar CONTROL y el mismo escenario, crear una sesión nueva y repetir las operaciones. CONTROL/C empieza vacío: para reproducir herencia/polimorfismo, reservar dos básicos contiguos, pagar `10.00` y confirmar cada uno, antes de completarlos y solicitar canje. No se construyen resultados mediante código de UI.
5. Reiniciar restaura el fixture de la sesión activa; crear otra sesión no elimina la evidencia visual anterior.

Cada solicitud conserva el snapshot anterior y el posterior. Tras cualquier fallo HTTP o de red se intenta GET de la sesión conocida. Si GET también falla, no se fabrica un snapshot posterior: el panel declara que el estado visible es el último conocido. No se reintentan mutaciones automáticamente.

## Comprobaciones y límites

- `src/api.test.ts`: cadenas decimales, errores HTTP y caída de red.
- `src/App.test.tsx`: cuerpos públicos de todas las acciones, creación por modo/escenario, ausencia de filtrado por elegibilidad, rechazo seguido de GET, fallo del refresco, conservación de evidencia y visualización de múltiples violaciones.
- RED observado: 6 pruebas fallidas con implementaciones pendientes; salida completa de `npm test` en `red-evidence.txt` (exit 1). La primera ejecución previa a los stubs falló por módulos aún inexistentes.
- GREEN final: 9/9 pruebas; `tsc -b && vite build` exitoso. Son pruebas con fetch simulado, **no evidencia de un recorrido real en navegador/API**. La integración real se verificó por separado: `node scripts/browser-smoke.mjs` desde la raíz completó 11 comprobaciones y 92 respuestas API mediante Chromium141/Vite/API, sin mocks, exit0. El verificador independiente también aprobó9/9 pruebas,build y audit0 en una copia aislada.
- Auditoría corregida: el primer `npm audit --json` conservado terminó con exit 1 y **4 paquetes vulnerables (1 moderado, 1 alto, 2 críticos)**. Los pins previos Vite 6.4.1/Vitest 3.2.6 aún estaban afectados. Ahora Vite 6.4.6 y Vitest 4.1.12, con lockfile y overrides referenciando esos mismos pins, terminan con **0 vulnerabilidades conocidas**, exit 0, incluyendo dependencias de desarrollo. `npm ci` limpio, 9/9 pruebas y build también terminaron con exit 0. No se usaron `audit fix`, `--force`, omisiones de dependencias ni desactivación de auditoría. Ver [diagnóstico completo y evidencia](DEPENDENCY-AUDIT.md). Sigue la deprecación no bloqueante de `whatwg-encoding`; una auditoría limpia no garantiza ausencia de vulnerabilidades desconocidas.
- La primera descarga y un comando combinado de instalación/pruebas/build excedieron el límite de 30 s. Se preservó el lockfile y se repitieron instalación limpia y validaciones separadas exitosamente.
- Historial de evidencia en memoria de React, sin persistencia entre recargas; no contiene datos reales. El backend conserva la autoridad de estado. No se introducen helpers compartidos ni cambios históricos: diferencial histórico no aplicable.

## Trazabilidad de revisión

- **S4 / PRD §8:** todas las acciones públicas, CONTROL B/C manual en sesión separada, snapshots antes/después y diagnósticos completos. No se calcula elegibilidad ni se ocultan operaciones por estado de negocio.
- **S6:** sin cambios backend, persistencia, autenticación, pagos reales, reglas nuevas o observaciones prefabricadas. Formularios solo transportan datos al contrato fijo.
- **S5 frontend:** instalación limpia, pruebas, build, auditoría y recorrido real de navegador/proxy ejecutados. Ver [README raíz](../README.md) para reproducir el probe, evidencia y límites.
- **Revisión nativa:** el commit `ff07814` superó el presupuesto de contexto antes de crear autoridad o ejecutar revisores. Por decisión explícita del usuario se conserva sin revisión nativa; no se afirma aprobación. RDD global no se desactivó. La verificación funcional e independiente sí pasó.
- No se realizó una auditoría completa de accesibilidad ni explotación de vulnerabilidades. Se comprobó visualmente la captura desktop y mediante navegador el acceso a diez controles esenciales a375/1440px sin desbordamiento de documento.
