package bo.gob.warnes.gamw.residuos.modules.historial.api;

import bo.gob.warnes.gamw.residuos.shared.config.IntegracionPostgresV8;
import bo.gob.warnes.gamw.residuos.shared.security.EmisorTokensJwt;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import java.io.ByteArrayInputStream;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

@SpringBootTest(properties={"spring.config.import=","gamw.reportes.entorno-demo=true"})
@AutoConfigureMockMvc
class DocumentosServicioIT extends IntegracionPostgresV8 {
 @Autowired MockMvc mvc;@Autowired JdbcTemplate db;@Autowired PasswordEncoder encoder;@Autowired EmisorTokensJwt emisor;
 ReportesServicioIT.Fixture f;UUID servicio,colectiva;
 @BeforeEach void datos(){
  f=ReportesServicioIT.sembrar(db,encoder,"solo-prueba-aislada");
  servicio=db.queryForObject("SELECT j.id FROM jornada j JOIN posicion_gps g ON g.jornada_id=j.id WHERE j.periodo_servicio_id=? ORDER BY j.inicio_programado LIMIT 1",UUID.class,f.periodo());
  colectiva=UUID.randomUUID();db.update("INSERT INTO jornada_colectiva(id,codigo,nombre,fecha_operativa,inicio_general,fin_general,creado_por,creado_en) VALUES (?,?,?,'2026-03-10','2026-03-10T12:00:00Z','2026-03-10T18:00:00Z',?,now())",colectiva,"DOC-"+colectiva,"Plan sintético de documentos",f.completo());
  UUID hijo=UUID.randomUUID();db.update("INSERT INTO jornada(id,periodo_servicio_id,ruta_version_id,inicio_programado,fin_programado,vigente,creado_en,actualizado_en,jornada_colectiva_id) SELECT ?,periodo_servicio_id,ruta_version_id,inicio_programado,fin_programado,true,now(),now(),? FROM jornada WHERE id=?",hijo,colectiva,servicio);
  db.update("INSERT INTO asignacion_jornada(id,jornada_id,vinculo_vehiculo_empresa_id,vinculo_persona_empresa_id,vigente_desde,creado_en) SELECT ?,?,vinculo_vehiculo_empresa_id,vinculo_persona_empresa_id,vigente_desde,now() FROM asignacion_jornada WHERE jornada_id=? LIMIT 1",UUID.randomUUID(),hijo,servicio);
 }
 String token(UUID u){return emisor.emitir(u,UUID.randomUUID(),"no-confiable").token();}
 String q(String tipo){return "tipo="+tipo+"&desde=2026-03-01&hasta=2026-03-31&empresaId="+f.empresa()+(tipo.equals("COLECTIVA")?"&colectivaId="+colectiva:tipo.equals("CONSOLIDADO")?"":"&servicioId="+servicio);}
 @Test void consolidadoMensualSuperaDoscientosSinTruncarNiAmpliarLaTablaWeb()throws Exception{
  for(int i=0;i<205;i++)db.update("INSERT INTO jornada(id,periodo_servicio_id,ruta_version_id,inicio_programado,fin_programado,vigente,creado_en,actualizado_en) SELECT ?,periodo_servicio_id,ruta_version_id,?::timestamptz,?::timestamptz,true,now(),now() FROM jornada WHERE id=?",UUID.randomUUID(),"2026-03-"+String.format("%02d",1+i%31)+"T10:00:00-04:00","2026-03-"+String.format("%02d",1+i%31)+"T14:00:00-04:00",servicio);
  long total=db.queryForObject("SELECT count(*) FROM jornada j JOIN periodo_servicio ps ON ps.id=j.periodo_servicio_id WHERE ps.empresa_operadora_id=? AND (j.inicio_programado AT TIME ZONE 'America/La_Paz')::date BETWEEN DATE '2026-03-01' AND DATE '2026-03-31'",Long.class,f.empresa());
  var vista=mvc.perform(get("/api/reportes-servicio/documento?"+q("CONSOLIDADO")).header("Authorization","Bearer "+token(f.completo()))).andReturn().getResponse();
  assertThat(vista.getStatus()).as(vista.getContentAsString()).isEqualTo(200);assertThat(vista.getContentAsString()).contains("[\"Servicios individuales\",\""+total+"\"]","Directorio de servicios del rango");
  var tabla=mvc.perform(get("/api/reportes-servicio/jornadas?desde=2026-03-01&hasta=2026-03-31&empresaId="+f.empresa()).header("Authorization","Bearer "+token(f.completo()))).andReturn().getResponse();assertThat(tabla.getStatus()).isEqualTo(200);assertThat(tabla.getContentAsString()).contains("\"truncada\":true");
  var pdf=mvc.perform(get("/api/reportes-servicio/documento/pdf?"+q("CONSOLIDADO")).header("Authorization","Bearer "+token(f.completo()))).andReturn().getResponse();assertThat(pdf.getStatus()).as(pdf.getContentAsString()).isEqualTo(200);
  try(var d=Loader.loadPDF(pdf.getContentAsByteArray())){assertThat(d.getNumberOfPages()).isGreaterThan(1);assertThat(new PDFTextStripper().getText(d).replaceAll("\\s+"," ")).contains("Directorio de servicios",String.valueOf(total));}
  var word=mvc.perform(get("/api/reportes-servicio/documento/docx?"+q("CONSOLIDADO")).header("Authorization","Bearer "+token(f.completo()))).andReturn().getResponse();assertThat(word.getStatus()).as(word.getContentAsString()).isEqualTo(200);try(var d=new XWPFDocument(new ByteArrayInputStream(word.getContentAsByteArray()))){assertThat(d.getTables().stream().mapToInt(t->t.getRows().size()).sum()).isGreaterThan(205);}
 }
 @Test void cincoPlantillasProducenPdfYWordValidosConContenidoReal()throws Exception{
  for(var tipo:List.of("COLECTIVA","SERVICIO","FISCALIZACION","CORRECTIVAS","CONSOLIDADO")){
   String consulta=q(tipo),t=token(f.completo());
   var vista=mvc.perform(get("/api/reportes-servicio/documento?"+consulta).header("Authorization","Bearer "+t)).andReturn().getResponse();
   assertThat(vista.getStatus()).as(vista.getContentAsString()).isEqualTo(200);assertThat(vista.getContentAsString()).contains("America/La_Paz","Ruta sintética","\"demo\":true");
   var pdf=mvc.perform(get("/api/reportes-servicio/documento/pdf?"+consulta).header("Authorization","Bearer "+t)).andReturn().getResponse();
   assertThat(pdf.getStatus()).as(pdf.getContentAsString()).isEqualTo(200);assertThat(pdf.getContentType()).isEqualTo("application/pdf");
   try(var d=Loader.loadPDF(pdf.getContentAsByteArray())){assertThat(new PDFTextStripper().getText(d).replaceAll("\\s+"," ")).contains("CiviTraza","DEMO","America/La_Paz","Ruta sintética","Página");}
   var word=mvc.perform(get("/api/reportes-servicio/documento/docx?"+consulta).header("Authorization","Bearer "+t)).andReturn().getResponse();
   assertThat(word.getStatus()).as(word.getContentAsString()).isEqualTo(200);assertThat(word.getHeader("Content-Disposition")).contains("attachment",".docx");
   try(var d=new XWPFDocument(new ByteArrayInputStream(word.getContentAsByteArray()))){assertThat(d.getTables()).isNotEmpty();assertThat(d.getParagraphs().stream().map(p->p.getText()).toList().toString()).contains("America/La_Paz");assertThat(d.getTables().getFirst().getRow(0).isRepeatHeader()).isTrue();var cell=d.getTables().getFirst().getRow(1).getCell(0);cell.setText("Edición comprobada");assertThat(cell.getText()).contains("Edición comprobada");}
  }
 }
 @Test void autorizacionSeRevalidaEnCadaVistaYDescargaConJwtVigente()throws Exception{
  for(var u:List.of(f.operador(),f.sinPermiso()))for(var suf:List.of("","/pdf","/docx"))assertThat(mvc.perform(get("/api/reportes-servicio/documento"+suf+"?"+q("CONSOLIDADO")).header("Authorization","Bearer "+token(u))).andReturn().getResponse().getStatus()).isEqualTo(403);
  String t=token(f.completo());db.update("UPDATE concesion_permiso SET revocado_en=now(),revocado_por_local='prueba',motivo_revocacion='prueba aislada' WHERE usuario_id=? AND permiso='JORNADAS_CONSULTAR'",f.completo());
  assertThat(mvc.perform(get("/api/reportes-servicio/documento/pdf?"+q("CONSOLIDADO")).header("Authorization","Bearer "+t)).andReturn().getResponse().getStatus()).isEqualTo(403);
 }
 @Test void filtrosInvalidosYFuentesNoAutorizadasNoSeConviertenEnCero()throws Exception{
  var r=mvc.perform(get("/api/reportes-servicio/documento?"+q("CONSOLIDADO")).header("Authorization","Bearer "+token(f.basico()))).andReturn().getResponse();assertThat(r.getStatus()).isEqualTo(200);assertThat(r.getContentAsString()).contains("Información no autorizada");
  assertThat(mvc.perform(get("/api/reportes-servicio/documento/pdf?"+q("FISCALIZACION")).header("Authorization","Bearer "+token(f.basico()))).andReturn().getResponse().getStatus()).isEqualTo(403);
  assertThat(mvc.perform(get("/api/reportes-servicio/documento?tipo=CONSOLIDADO&desde=2026-01-01&hasta=2026-12-31").header("Authorization","Bearer "+token(f.completo()))).andReturn().getResponse().getStatus()).isEqualTo(400);
  assertThat(mvc.perform(get("/api/reportes-servicio/documento?"+q("CONSOLIDADO")+"&periodoId="+UUID.randomUUID()).header("Authorization","Bearer "+token(f.completo()))).andReturn().getResponse().getStatus()).isEqualTo(404);
 }
 @Test void busquedaColectivaPorNombreEmpresaPlacaYResponsableValidaPermisosAntesDePaginar()throws Exception{
  assertThat(mvc.perform(get("/api/jornadas-colectivas/busqueda").param("desde","2026-03-10").param("hasta","2026-03-10").param("buscar","DOC-"+colectiva).header("Authorization","Bearer "+token(f.completo()))).andReturn().getResponse().getStatus()).isEqualTo(200);
  String placa=db.queryForObject("SELECT v.placa FROM vehiculo v JOIN vinculo_vehiculo_empresa vv ON vv.vehiculo_id=v.id JOIN asignacion_jornada a ON a.vinculo_vehiculo_empresa_id=vv.id WHERE a.jornada_id=? LIMIT 1",String.class,servicio);
  for(String buscar:List.of("DOC-"+colectiva,"Plan sintético",placa,"Conductor sintético")){
   var r=mvc.perform(get("/api/jornadas-colectivas/busqueda").param("desde","2026-03-10").param("hasta","2026-03-10").param("empresaId",f.empresa().toString()).param("buscar",buscar).header("Authorization","Bearer "+token(f.completo()))).andReturn().getResponse();
   assertThat(r.getStatus()).as(r.getContentAsString()).isEqualTo(200);assertThat(r.getContentAsString()).contains(colectiva.toString());
  }
  assertThat(mvc.perform(get("/api/jornadas-colectivas/busqueda?desde=2026-03-10&hasta=2026-03-10&gps=true").header("Authorization","Bearer "+token(f.basico()))).andReturn().getResponse().getStatus()).isEqualTo(403);
  assertThat(mvc.perform(get("/api/jornadas-colectivas/busqueda?desde=2026-03-10&hasta=2026-03-10").header("Authorization","Bearer "+token(f.operador()))).andReturn().getResponse().getStatus()).isEqualTo(403);
 }
}
