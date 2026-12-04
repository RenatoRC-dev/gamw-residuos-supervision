package bo.gob.warnes.gamw.residuos.modules.historial.api;
import bo.gob.warnes.gamw.residuos.modules.historial.aplicacion.*;
import static bo.gob.warnes.gamw.residuos.modules.historial.aplicacion.PrepararDocumentoServicio.*;
import java.time.Instant;
import java.util.*;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;
class ExportarDocumentoServicioTest {
 @Test void pdfMultipaginaRepiteEncabezadosConservaUltimaFilaYNumera()throws Exception{
  var filas=new ArrayList<List<String>>();for(int i=1;i<=150;i++)filas.add(List.of("Servicio "+i,"Responsable con nombre extenso · "+"Observación y evidencia conservada. ".repeat(12)));
  var d=new Documento("Prueba documental", "SERVICIO",Instant.parse("2026-12-04T04:00:00Z"),"America/La_Paz",true,List.of("Escenario sintético"),List.of(new Seccion("Registros",List.of("Servicio","Observación"),filas)),List.of("No implica cumplimiento."));
  try(var p=Loader.loadPDF(new ExportarDocumentoServicio().pdf(d))){assertThat(p.getNumberOfPages()).isGreaterThan(3);var stripper=new PDFTextStripper();String t=stripper.getText(p);assertThat(t).contains("Servicio 150","Página "+p.getNumberOfPages()+" de "+p.getNumberOfPages());stripper.setStartPage(2);stripper.setEndPage(2);assertThat(stripper.getText(p)).contains("Servicio","Observación","DEMO");}
 }
}
