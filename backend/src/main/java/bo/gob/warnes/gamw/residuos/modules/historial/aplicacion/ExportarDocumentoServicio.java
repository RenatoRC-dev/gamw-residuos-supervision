package bo.gob.warnes.gamw.residuos.modules.historial.aplicacion;

import static bo.gob.warnes.gamw.residuos.modules.historial.aplicacion.PrepararDocumentoServicio.*;
import java.io.*;
import java.math.BigInteger;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.awt.Color;
import java.awt.image.BufferedImage;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.*;
import org.apache.poi.xwpf.usermodel.*;
import org.apache.poi.wp.usermodel.HeaderFooterType;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.*;
import org.springframework.stereotype.Service;

/** PDF y Word editables desde el mismo documento filtrado por servidor. Todo en memoria. */
@Service
public class ExportarDocumentoServicio {
    private static final String VERDE="075640";
    private static String fecha(Documento d){return DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss").withZone(ZoneId.of(d.zona())).format(d.generadoEn())+" · "+d.zona();}
    private static void validar(Documento d){
        long caracteres=d.secciones().stream().flatMap(s->s.filas().stream()).flatMap(Collection::stream).mapToLong(String::length).sum();
        if(caracteres>1_000_000||d.secciones().stream().mapToLong(s->s.filas().size()).sum()>5000)throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,"El reporte es demasiado extenso. Reduzca el rango o seleccione un servicio.");
    }
    public byte[] pdf(Documento d) throws IOException {
        validar(d);
        try(var pdf=new PDDocument();var out=new ByteArrayOutputStream()){
            pdf.getDocumentInformation().setTitle(d.titulo());pdf.getDocumentInformation().setCreator("CiviTraza");
            var p=new Compositor(pdf,d.demo());
            p.parrafo(d.titulo(),18,true);p.parrafo(fecha(d),10,false);
            for(var c:d.contexto())p.parrafo(c,11,false);
            int i=1;
            for(var s:d.secciones()){
                p.parrafo((i++)+". "+s.titulo(),13,true);
                if(s.titulo().startsWith("Distribución por"))for(var imagen:graficos(s))p.imagen(imagen);
                p.tabla(s.columnas(),s.filas());
            }
            p.parrafo(i+". Fuentes y limitaciones",13,true);
            for(var l:d.limitaciones())p.parrafo(l,10,false);
            p.cerrar();
            int total=pdf.getNumberOfPages();
            for(int n=0;n<total;n++)try(var cs=new PDPageContentStream(pdf,pdf.getPage(n),PDPageContentStream.AppendMode.APPEND,true,true)){
                cs.beginText();cs.setFont(p.normal,9);cs.newLineAtOffset(42,26);cs.showText("CiviTraza · "+(d.demo()?"DEMO · ":"")+"Documento descriptivo                    Página "+(n+1)+" de "+total);cs.endText();
            }
            pdf.save(out);return out.toByteArray();
        }
    }
    private static class Compositor {
        final PDDocument doc;final boolean demo;final PDFont normal=new PDType1Font(Standard14Fonts.FontName.HELVETICA),negrita=new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
        PDPageContentStream cs;float y;final float ancho=PDRectangle.A4.getWidth()-84;
        Compositor(PDDocument d,boolean demo)throws IOException{doc=d;this.demo=demo;nueva();}
        void nueva()throws IOException{
            cerrar();var page=new PDPage(PDRectangle.A4);doc.addPage(page);cs=new PDPageContentStream(doc,page);y=760;
            cs.setNonStrokingColor(new Color(7,86,64));cs.addRect(0,795,PDRectangle.A4.getWidth(),47);cs.fill();
            texto("CiviTraza"+(demo?"  |  DEMO — datos de demostración":""),42,813,12,true,Color.WHITE);
        }
        void cerrar()throws IOException{if(cs!=null){cs.close();cs=null;}}
        String seguro(String s){var b=new StringBuilder();for(char c:s.replace('\t',' ').toCharArray()){try{normal.encode(String.valueOf(c));b.append(c);}catch(IllegalArgumentException|IOException e){b.append(c=='\u2011'?'-':' ');}}return b.toString();}
        void texto(String s,float x,float yy,float size,boolean bold,Color color)throws IOException{
            cs.beginText();cs.setFont(bold?negrita:normal,size);cs.setNonStrokingColor(color);cs.newLineAtOffset(x,yy);cs.showText(seguro(s));cs.endText();
        }
        List<String> lineas(String s,float width,float size)throws IOException{
            var lines=new ArrayList<String>();StringBuilder actual=new StringBuilder();
            for(String par:seguro(s).split("\\n",-1)){
                actual.setLength(0);
                for(char c:par.toCharArray()){
                    if(normal.getStringWidth(actual.toString()+c)/1000*size>width && !actual.isEmpty()){
                        int espacio=actual.lastIndexOf(" ");
                        if(espacio>actual.length()/2){lines.add(actual.substring(0,espacio));String resto=actual.substring(espacio+1);actual.setLength(0);actual.append(resto);}
                        else {lines.add(actual.toString());actual.setLength(0);}
                    }
                    actual.append(c);
                }lines.add(actual.toString());
            }return lines;
        }
        void parrafo(String s,float size,boolean bold)throws IOException{
            y-=8;for(String line:lineas(s,ancho,size)){if(y<size+48)nueva();texto(line,42,y,size,bold,new Color(20,42,37));y-=size+4;}y-=4;
        }
        void tabla(List<String> cab,List<List<String>> filas)throws IOException{
            float w=ancho/cab.size();cabecera(cab,w);
            for(var fila:filas){
                List<List<String>> c=new ArrayList<>();for(int k=0;k<cab.size();k++)c.add(lineas(k<fila.size()?fila.get(k):"",w-16,10));
                int n=c.stream().mapToInt(List::size).max().orElse(1),offset=0;
                while(offset<n){
                    int libres=(int)((y-60)/14)-1;if(libres<1){nueva();cabecera(cab,w);libres=(int)((y-60)/14)-1;}
                    int cantidad=Math.min(n-offset,libres);float h=cantidad*14+12;
                    cs.setStrokingColor(new Color(220,228,225));cs.setLineWidth(.5f);
                    for(int k=0;k<cab.size();k++){
                        cs.addRect(42+k*w,y-h,w,h);cs.stroke();
                        for(int z=0;z<cantidad;z++)if(offset+z<c.get(k).size())texto(c.get(k).get(offset+z),50+k*w,y-16-z*14,10,false,new Color(20,42,37));
                    }y-=h;offset+=cantidad;if(offset<n){nueva();cabecera(cab,w);}
                }
            }y-=12;
        }
        void cabecera(List<String> cab,float w)throws IOException{
            var lines=new ArrayList<List<String>>();for(var s:cab)lines.add(lineas(s,w-16,10));
            float h=lines.stream().mapToInt(List::size).max().orElse(1)*14+12;if(y<h+80)nueva();
            cs.setNonStrokingColor(new Color(231,242,237));cs.addRect(42,y-h,ancho,h);cs.fill();
            for(int k=0;k<cab.size();k++)for(int z=0;z<lines.get(k).size();z++)texto(lines.get(k).get(z),50+k*w,y-16-z*14,10,true,new Color(7,86,64));y-=h;
        }
        void imagen(BufferedImage imagen)throws IOException{float h=imagen.getHeight()*ancho/imagen.getWidth();if(y<h+60)nueva();cs.drawImage(LosslessFactory.createFromImage(doc,imagen),42,y-h,ancho,h);y-=h+12;}
    }
    public byte[] docx(Documento d)throws IOException{
        validar(d);
        try(var doc=new XWPFDocument();var out=new ByteArrayOutputStream()){
            var sect=doc.getDocument().getBody().addNewSectPr();var size=sect.addNewPgSz();size.setW(BigInteger.valueOf(11906));size.setH(BigInteger.valueOf(16838));
            var mar=sect.addNewPgMar();mar.setTop(BigInteger.valueOf(900));mar.setBottom(BigInteger.valueOf(900));mar.setLeft(BigInteger.valueOf(850));mar.setRight(BigInteger.valueOf(850));
            var header=doc.createHeader(HeaderFooterType.DEFAULT);var hr=header.createParagraph().createRun();hr.setText("CiviTraza"+(d.demo()?" · DEMO — datos de demostración":""));hr.setBold(true);hr.setColor(VERDE);
            var footer=doc.createFooter(HeaderFooterType.DEFAULT);var fp=footer.createParagraph();fp.setAlignment(ParagraphAlignment.RIGHT);fp.createRun().setText("CiviTraza · "+(d.demo()?"DEMO · ":"")+"Página ");fp.getCTP().addNewFldSimple().setInstr("PAGE");fp.createRun().setText(" de ");fp.getCTP().addNewFldSimple().setInstr("NUMPAGES");
            parrafo(doc,d.titulo(),20,true);parrafo(doc,fecha(d),10,false);for(var c:d.contexto())parrafo(doc,c,11,false);
            int i=1;
            for(var s:d.secciones()){
                var titulo=parrafo(doc,(i++)+". "+s.titulo(),14,true);titulo.setKeepNext(true);
                if(s.titulo().startsWith("Distribución por"))for(var imagen:graficos(s)){
                    var png=new ByteArrayOutputStream();javax.imageio.ImageIO.write(imagen,"png",png);
                    try{doc.createParagraph().createRun().addPicture(new ByteArrayInputStream(png.toByteArray()),Document.PICTURE_TYPE_PNG,"Distribución descriptiva de servicios",org.apache.poi.util.Units.toEMU(480),org.apache.poi.util.Units.toEMU(imagen.getHeight()*480d/imagen.getWidth()));}catch(org.apache.poi.openxml4j.exceptions.InvalidFormatException e){throw new IOException("No se pudo incorporar el gráfico.",e);}
                }
                var tabla=doc.createTable(1,s.columnas().size());tabla.setWidth("100%");
                var primera=tabla.getRow(0);primera.setRepeatHeader(true);
                for(int k=0;k<s.columnas().size();k++)celda(primera.getCell(k),s.columnas().get(k),true);
                for(var f:s.filas()){var row=tabla.createRow();for(int k=0;k<s.columnas().size();k++)celda(row.getCell(k),k<f.size()?f.get(k):"",false);}
                parrafo(doc,"",4,false);
            }
            parrafo(doc,i+". Fuentes y limitaciones",14,true);for(var l:d.limitaciones())parrafo(doc,l,10,false);
            doc.getProperties().getCoreProperties().setTitle(d.titulo());doc.getProperties().getCoreProperties().setCreator("CiviTraza");doc.write(out);return out.toByteArray();
        }
    }
    private static XWPFParagraph parrafo(XWPFDocument d,String s,int size,boolean bold){var p=d.createParagraph();p.setSpacingAfter(100);var r=p.createRun();r.setFontFamily("Inter");r.setFontSize(size);r.setBold(bold);r.setColor(bold?VERDE:"142A25");r.setText(s);return p;}
    private static void celda(XWPFTableCell c,String text,boolean header){
        if(header)c.setColor("E7F2ED");var p=c.getParagraphs().getFirst();p.setSpacingAfter(80);var r=p.createRun();r.setFontFamily("Inter");r.setFontSize(10);r.setBold(header);for(String line:text.split("\\n",-1)){if(r.text().length()>0)r.addBreak();r.setText(line);}
    }
    /** Gráficos descriptivos sin porcentajes ni umbrales; misma tabla exacta debajo de la imagen. */
    private static List<BufferedImage> graficos(Seccion s){
        List<BufferedImage> salida=new ArrayList<>();long max=s.filas().stream().mapToLong(r->Long.parseLong(r.get(1))).max().orElse(1);
        for(int desde=0;desde<s.filas().size();desde+=10){var filas=s.filas().subList(desde,Math.min(desde+10,s.filas().size()));var imagen=new BufferedImage(1000,filas.size()*62+30,BufferedImage.TYPE_INT_RGB);var g=imagen.createGraphics();
            g.setColor(Color.WHITE);g.fillRect(0,0,imagen.getWidth(),imagen.getHeight());g.setFont(new java.awt.Font("SansSerif",java.awt.Font.PLAIN,18));
            int y=25;for(var r:filas){g.setColor(new Color(20,42,37));String etiqueta=r.getFirst();if(etiqueta.length()>80)etiqueta=etiqueta.substring(0,77)+"…";g.drawString(etiqueta,12,y);g.setColor(new Color(7,86,64));int w=(int)(850d*Long.parseLong(r.get(1))/Math.max(1,max));g.fillRect(12,y+8,w,18);g.setColor(new Color(20,42,37));g.drawString(r.get(1),Math.max(30,w+25),y+24);y+=62;}
            g.dispose();salida.add(imagen);
        }return salida;
    }
}
