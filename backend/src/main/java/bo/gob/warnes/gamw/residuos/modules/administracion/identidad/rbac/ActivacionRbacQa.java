package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.rbac;

import com.zaxxer.hikari.HikariDataSource;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

/**
 * Bandera apagada por defecto y triple frontera: perfil explícito, loopback y BD aislada conocida
 * (QA, pruebas o DEMO local). Producción no cumple ninguna de las tres condiciones.
 */
@Configuration(proxyBeanMethods=false)
public class ActivacionRbacQa {
    @Bean static BeanPostProcessor conexionesRbacQa(Environment env) {
        boolean activa=env.getProperty("gamw.rbac.qa-habilitado",Boolean.class,false);
        if(activa && (!env.acceptsProfiles(Profiles.of("qa-rbac-local"))
          || !env.getProperty("spring.datasource.url","").matches("jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/(gamw_qa_local|gamw_v8_clean|gamw_demo_local)")
          || !env.getProperty("server.address","127.0.0.1").equals("127.0.0.1")))
            throw new IllegalStateException("RBAC QA requiere perfil qa-rbac-local, loopback y base QA aislada permitida.");
        return new BeanPostProcessor() {
            @Override public Object postProcessBeforeInitialization(Object bean,String nombre) {
                if(bean instanceof HikariDataSource ds) ds.setConnectionInitSql("SET gamw.rbac_qa="+(activa?"'on'":"'off'"));
                return bean;
            }
        };
    }
}
