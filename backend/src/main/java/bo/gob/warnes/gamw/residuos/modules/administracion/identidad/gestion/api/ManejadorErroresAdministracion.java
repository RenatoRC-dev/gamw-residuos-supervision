package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.api;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestControllerAdvice(assignableTypes=AdministracionIdentidadController.class)
public class ManejadorErroresAdministracion {
    @ExceptionHandler(DataIntegrityViolationException.class) public ProblemDetail conflicto() { return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,"Nombre/concesión ya existentes o referencia incompatible. La operación no deja cambios parciales."); }
    /** Fallo de persistencia no clasificado: la transacción se revirtió; no se confirma la actuación ni se informa como falta de facultad. */
    @ExceptionHandler(org.springframework.dao.DataAccessException.class) public ProblemDetail persistencia() { return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE,"No se pudo guardar; la operación se revirtió sin cambios parciales ni auditoría. Reintente."); }
    @ExceptionHandler({IllegalArgumentException.class,org.springframework.http.converter.HttpMessageNotReadableException.class})
    public ProblemDetail invalido() { return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,"Contrato administrativo inválido; no se admiten campos adicionales ni autoridad suministrada por el cliente."); }
}
