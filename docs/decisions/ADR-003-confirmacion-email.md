# ADR-003 — Confirmación de email activada (DP-03)

- **Fecha**: 2026-06-12
- **Estado**: Aceptada
- **Decisión del propietario del producto** · Cierra la decisión pendiente DP-03 del roadmap y la tarea T-04.

## Contexto

Supabase Auth permite exigir o no la confirmación del email tras el registro. La elección condiciona el flujo de la UI: con confirmación activa, `signUp` (vía `auth-register`) no devuelve sesión y el usuario no puede iniciar sesión hasta confirmar; sin ella, el registro inicia sesión inmediatamente.

## Decisión

La confirmación de email queda **activada** en el proyecto Supabase. Razones: verifica la propiedad del email (importante porque la cuenta custodia datos de salud y será el canal de recuperación de contraseña) a cambio de una fricción única en el registro.

## Consecuencias

1. **Registro** (`/register`): `auth-register` responde sin sesión → la UI muestra la pantalla "Revisa tu correo" con el email enviado. **Ya implementado** en T-08 (`needsEmailConfirmation` en `src/app/register/page.tsx`).
2. **Login antes de confirmar**: Supabase devuelve error (`Email not confirmed`); la pantalla de login lo muestra como credenciales/estado inválido. Mejora opcional futura: mensaje específico "Confirma tu email antes de entrar".
3. **Plantillas de email**: las plantillas de confirmación de Supabase deben revisarse (idioma español, nombre "Gessalud") antes del release (añadir a It-7).
4. **Deep link de confirmación**: el enlace de confirmación abre por defecto el `Site URL` del proyecto Supabase. Para la app Android habrá que configurar el redirect (App Link/custom scheme de Capacitor) cuando se trabaje el flujo completo en dispositivo; mientras tanto, confirmar desde el navegador es suficiente.
5. Los tests de auth (T-11) deben cubrir el caso "registro sin sesión".
