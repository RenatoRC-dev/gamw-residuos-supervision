package bo.gob.warnes.gamw.residuos.modules.historial.api;

import bo.gob.warnes.gamw.residuos.modules.historial.aplicacion.*;
import bo.gob.warnes.gamw.residuos.modules.historial.aplicacion.PrepararDocumentoServicio.Tipo;
import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/reportes-servicio/documento")
public class DocumentosServicioController {
    private final PrepararDocumentoServicio preparar;private final ExportarDocumentoServicio exportar;
    public DocumentosServicioController(PrepararDocumentoServicio p,ExportarDocumentoServicio e){preparar=p;exportar=e;}
    @GetMapping({"","/{formato}"})
    public ResponseEntity<?> obtener(@AuthenticationPrincipal UsuarioAutenticado actor,
            @PathVariable(required=false) String formato,@RequestParam Tipo tipo,
            @RequestParam(required=false) LocalDate desde,@RequestParam(required=false) LocalDate hasta,
            @RequestParam(required=false) UUID empresaId,@RequestParam(required=false) UUID periodoId,
            @RequestParam(required=false) UUID colectivaId,@RequestParam(required=false) UUID servicioId) {
        if(formato!=null&&!formato.equals("pdf")&&!formato.equals("docx"))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Formato de documento no admitido.");
        var d=preparar.preparar(actor,tipo,desde,hasta,empresaId,periodoId,colectivaId,servicioId);
        var respuesta=ResponseEntity.ok().cacheControl(CacheControl.noStore()).varyBy("Authorization");
        if(formato==null)return respuesta.body(d);
        try{
            byte[] bytes=formato.equals("pdf")?exportar.pdf(d):exportar.docx(d);
            return respuesta.contentType(MediaType.parseMediaType(formato.equals("pdf")?"application/pdf":"application/vnd.openxmlformats-officedocument.wordprocessingml.document"))
                .header(HttpHeaders.CONTENT_DISPOSITION,ContentDisposition.attachment().filename("CiviTraza-"+tipo.name().toLowerCase()+"-"+d.generadoEn().atZone(java.time.ZoneId.of(d.zona())).toLocalDate()+"."+formato).build().toString())
                .header("X-Content-Type-Options","nosniff").body(bytes);
        }catch(java.io.IOException e){throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,"No se pudo generar el documento. Conserve los filtros e intente nuevamente.",e);}
    }
}
