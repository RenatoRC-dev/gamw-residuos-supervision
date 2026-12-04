import java.nio.file.*;
import java.io.*;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
public class ValidarTerritorial {
 public static void main(String[] args)throws Exception{
  Path dir=Path.of(args[0]);
  for(String nombre:new String[]{"colectiva","servicio","fiscalizacion","correctivas","consolidado"}){
   String texto;
   try(var pdf=Loader.loadPDF(dir.resolve(nombre+".pdf").toFile())){
    texto=new PDFTextStripper().getText(pdf);if(!texto.contains("DEMO")||!texto.contains("America/La_Paz"))throw new AssertionError("Marca/zona "+nombre);
    if(nombre.equals("colectiva"))for(String placa:new String[]{"2841-KDF","2842-KDF","3105-LBR","3106-LBR","4210-KPA","4211-KPA","4518-LGT"})if(!texto.contains(placa))throw new AssertionError("Falta vehiculo "+placa);
    if(nombre.equals("consolidado")&&pdf.getNumberOfPages()<3)throw new AssertionError("Falta paginacion");
    for(int i=1;i<=pdf.getNumberOfPages();i++){var lector=new PDFTextStripper();lector.setStartPage(i);lector.setEndPage(i);if(!lector.getText(pdf).contains("DEMO"))throw new AssertionError("Pagina sin DEMO");}
    System.out.print(nombre+": PDF "+pdf.getNumberOfPages()+" paginas; ");
   }
   try(var word=new XWPFDocument(Files.newInputStream(dir.resolve(nombre+".docx")))){
    if(word.getTables().isEmpty())throw new AssertionError("Sin tablas editables");
    for(var t:word.getTables())if(!t.getRow(0).isRepeatHeader())throw new AssertionError("Sin encabezado repetido");
    if(nombre.equals("consolidado")&&word.getTables().stream().mapToInt(t->t.getNumberOfRows()).sum()<404)throw new AssertionError("Directorio truncado");
    var celda=word.getTables().getFirst().getRow(1).getCell(0);celda.setText("Edicion territorial comprobada");var bytes=new ByteArrayOutputStream();word.write(bytes);
    try(var abierto=new XWPFDocument(new ByteArrayInputStream(bytes.toByteArray()))){if(!abierto.getTables().getFirst().getRow(1).getCell(0).getText().contains("Edicion territorial comprobada"))throw new AssertionError("Edicion perdida");}
    System.out.println("DOCX "+word.getTables().size()+" tablas, edicion/serializacion/reapertura correctas.");
   }
  }
 }
}
