package bo.gob.warnes.gamw.residuos.shared.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Set;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * V26: mientras la cuenta conserve una credencial temporal, la sesión solo puede consultar su identidad,
 * cambiar la contraseña o cerrar sesión. Cualquier otra operación de la API responde 403 con código explícito.
 * La condición se lee del Usuario persistido en cada petición (ConvertidorJwtUsuario), no del cliente.
 */
public class FiltroPrimerAcceso extends OncePerRequestFilter {
    private static final Set<String> PERMITIDAS = Set.of("GET /api/autenticacion/actual", "POST /api/autenticacion/contrasena", "POST /api/autenticacion/cierre");

    @Override
    protected void doFilterInternal(HttpServletRequest peticion, HttpServletResponse respuesta, FilterChain cadena) throws ServletException, IOException {
        var autenticacion = SecurityContextHolder.getContext().getAuthentication();
        String ruta = peticion.getRequestURI().substring(peticion.getContextPath().length());
        if (autenticacion instanceof AutenticacionUsuario a && a.cambioContrasenaRequerido() && !PERMITIDAS.contains(peticion.getMethod() + " " + ruta)) {
            respuesta.setStatus(403);
            respuesta.setContentType("application/problem+json");
            respuesta.getWriter().write("{\"type\":\"about:blank\",\"title\":\"Forbidden\",\"status\":403,\"codigo\":\"CAMBIO_CONTRASENA_REQUERIDO\",\"detail\":\"Debe cambiar la contraseña temporal antes de continuar.\"}");
            return;
        }
        cadena.doFilter(peticion, respuesta);
    }
}
