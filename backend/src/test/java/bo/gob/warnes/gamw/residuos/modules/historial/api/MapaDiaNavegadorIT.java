package bo.gob.warnes.gamw.residuos.modules.historial.api;

import bo.gob.warnes.gamw.residuos.shared.config.IntegracionPostgresV8;
import java.net.*;
import java.net.http.*;
import java.nio.file.Path;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import tools.jackson.databind.ObjectMapper;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Aceptación con navegador real + REST real + PostgreSQL/PostGIS aislados y JWT: mapa del día multijornada (plan frente a GPS registrado),
 * selección de vehículo con la persona de la asignación histórica, navegación desde el panel principal conservando el rango y aislamiento
 * por empresa/período. Reutiliza el fixture de ReportesServicioIT y añade una segunda jornada del mismo día (otro vehículo y otra persona)
 * y una jornada de otra empresa. Solo lecturas: la huella de datos no cambia.
 */
@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT,properties={
        "spring.config.import=","server.address=127.0.0.1","debug=false","logging.level.root=ERROR"})
class MapaDiaNavegadorIT extends IntegracionPostgresV8 {
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder codificador;
    @Autowired ObjectMapper json;
    @Value("${local.server.port}") int puerto;
    private final HttpClient http=HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(Duration.ofSeconds(5)).build();
    private final String clave=UUID.randomUUID().toString();

    /** Segunda jornada del 10/03 con vehículo y persona propios, en la empresa indicada; devuelve [jornada, placa]. */
    private String[] jornadaConRecursos(UUID empresa,UUID periodo,UUID version,String inicio,String persona,int muestras) {
        UUID vehiculo=UUID.randomUUID(),vv=UUID.randomUUID(),idPersona=UUID.randomUUID(),vp=UUID.randomUUID();
        String placa=("MD"+vehiculo).substring(0,10).toUpperCase();
        jdbc.update("INSERT INTO vehiculo(id,placa,activo,creado_en,actualizado_en) VALUES (?,?,true,now(),now())",vehiculo,placa);
        jdbc.update("INSERT INTO vinculo_vehiculo_empresa VALUES (?,?,?,DATE '2026-01-01',NULL,true,now(),now())",vv,vehiculo,empresa);
        jdbc.update("INSERT INTO persona_natural VALUES (?,?,?,NULL,NULL,NULL,true,now(),now())",idPersona,"MD-"+idPersona,persona);
        jdbc.update("INSERT INTO vinculo_persona_empresa VALUES (?,?,?,DATE '2026-01-01',NULL,true,now(),now())",vp,idPersona,empresa);
        UUID jornada=ReportesServicioIT.jornada(jdbc,periodo,version,inicio,null,true);
        UUID asignacion=ReportesServicioIT.asignar(jdbc,jornada,vv,vp);
        UUID conductor=ReportesServicioIT.usuario(jdbc,codificador,"md-cond-"+vehiculo.toString().substring(0,8),clave);
        for(int i=0;i<muestras;i++) ReportesServicioIT.gps(jdbc,jornada,asignacion,conductor,inicio.replace(":00:00Z",":0"+i+":00Z"));
        return new String[]{jornada.toString(),placa};
    }

    @Test @Timeout(value=5,unit=TimeUnit.MINUTES)
    void mapaDelDiaMultijornadaConResponsableHistoricoFiltrosConservadosYAislamiento() throws Exception {
        var f=ReportesServicioIT.sembrar(jdbc,codificador,clave);
        String s=f.empresa().toString().substring(0,8);
        UUID version=jdbc.queryForObject("SELECT ruta_version_id FROM jornada WHERE periodo_servicio_id=? LIMIT 1",UUID.class,f.periodo());
        UUID j1=jdbc.queryForObject("SELECT id FROM jornada WHERE periodo_servicio_id=? AND inicio_programado='2026-03-10T12:00:00Z'",UUID.class,f.periodo());
        String placa1=jdbc.queryForObject("SELECT v.placa FROM asignacion_jornada a JOIN vinculo_vehiculo_empresa vv ON vv.id=a.vinculo_vehiculo_empresa_id JOIN vehiculo v ON v.id=vv.vehiculo_id WHERE a.jornada_id=?",String.class,j1);
        // Segunda jornada del mismo día (otro vehículo y otra persona responsable) en la misma empresa y período.
        String[] j2=jornadaConRecursos(f.empresa(),f.periodo(),version,"2026-03-10T14:00:00Z","Conductora histórica B",3);
        // Otra empresa con jornada el mismo día: el filtro por empresa la excluye.
        UUID otra=UUID.randomUUID(),periodoOtra=UUID.randomUUID();
        jdbc.update("INSERT INTO empresa_operadora VALUES (?,NULL,?,NULL,true,now(),now())",otra,"Mapa otra empresa "+s);
        jdbc.update("INSERT INTO periodo_servicio VALUES (?,?,DATE '2026-01-01',DATE '2026-12-31',true,now(),now())",periodoOtra,otra);
        String[] jOtra=jornadaConRecursos(otra,periodoOtra,version,"2026-03-10T16:00:00Z","Persona de otra empresa",2);
        String huella="SELECT (SELECT count(*) FROM jornada)||'|'||(SELECT count(*) FROM posicion_gps)||'|'||(SELECT count(*) FROM asignacion_jornada)";
        String antes=jdbc.queryForObject(huella,String.class);
        int web;
        try(var disponible=new ServerSocket(0,1,InetAddress.getByName("127.0.0.1"))) { web=disponible.getLocalPort(); }
        Path directorio=Path.of("..","apps","web").toAbsolutePath().normalize();
        var vite=new ProcessBuilder("node","node_modules/vite/bin/vite.js","--host","127.0.0.1","--port",Integer.toString(web),"--strictPort")
                .directory(directorio.toFile()).redirectErrorStream(true).redirectOutput(ProcessBuilder.Redirect.DISCARD);
        vite.environment().put("GAMW_WEB_INTEGRACION","true");
        vite.environment().put("VITE_API_BASE_URL","/api");
        vite.environment().put("BACKEND_PROXY_TARGET","http://127.0.0.1:"+puerto);
        Process servidor=vite.start();
        try {
            long limite=System.nanoTime()+Duration.ofSeconds(25).toNanos(); boolean listo=false;
            while(System.nanoTime()<limite && servidor.isAlive()) {
                try {
                    var h=http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+web+"/acceso")).header("Accept","text/html").timeout(Duration.ofSeconds(1)).GET().build(),HttpResponse.BodyHandlers.discarding());
                    if(h.statusCode()==200) { listo=true; break; }
                } catch(java.io.IOException error) { /* arranque del proceso propio */ }
                Thread.sleep(100);
            }
            assertThat(listo).as("Vite nuevo en puerto aislado").isTrue();
            var payload=Map.ofEntries(Map.entry("clave",clave),Map.entry("completo","rp-adm-"+s),Map.entry("operador","rp-op-"+s),
                    Map.entry("empresa",f.empresa().toString()),Map.entry("periodo",f.periodo().toString()),Map.entry("j1",j1.toString()),Map.entry("placa1",placa1),
                    Map.entry("j2",j2[0]),Map.entry("placa2",j2[1]),Map.entry("jOtra",jOtra[0]),Map.entry("otraEmpresa","Mapa otra empresa "+s));
            var prueba=new ProcessBuilder("node","--test","e2e/flujo-mapa-dia.test.mjs").directory(directorio.toFile()).redirectErrorStream(true);
            var env=prueba.environment();
            env.put("GAMW_WEB_INTEGRACION","true"); env.put("GAMW_WEB_TEST_BASE","http://127.0.0.1:"+web); env.put("GAMW_WEB_TEST_DATOS",json.writeValueAsString(payload));
            Process proceso=prueba.start();
            var salida=new java.io.ByteArrayOutputStream();
            var lector=Thread.ofVirtual().start(() -> { try { proceso.getInputStream().transferTo(salida); } catch(java.io.IOException error) { /* validar exit code */ } });
            try {
                assertThat(proceso.waitFor(150,TimeUnit.SECONDS)).as("Tiempo del E2E web").isTrue();
                lector.join(1000);
                String diagnostico=salida.toString(java.nio.charset.StandardCharsets.UTF_8).replace(clave,"[REDACTADO]");
                assertThat(proceso.exitValue()).as("E2E mapa del día: %s",diagnostico).isZero();
            } finally { proceso.descendants().forEach(ProcessHandle::destroy); proceso.destroy(); }
        } finally {
            servidor.descendants().forEach(ProcessHandle::destroy); servidor.destroy();
        }
        assertThat(jdbc.queryForObject(huella,String.class)).as("La consulta por la interfaz no escribe").isEqualTo(antes);
    }
}
