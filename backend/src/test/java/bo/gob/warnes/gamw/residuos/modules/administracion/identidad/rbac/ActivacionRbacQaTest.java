package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.rbac;

import com.zaxxer.hikari.HikariDataSource;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import static org.assertj.core.api.Assertions.*;

class ActivacionRbacQaTest {
    MockEnvironment entorno(String bd) {
        var e=new MockEnvironment().withProperty("gamw.rbac.qa-habilitado","true").withProperty("spring.datasource.url","jdbc:postgresql://127.0.0.1:55433/"+bd).withProperty("server.address","127.0.0.1");
        e.setActiveProfiles("qa-rbac-local");return e;
    }
    @Test void apagadoPorDefectoIgnoraHerenciaSintetica() {
        var ds=new HikariDataSource();ActivacionRbacQa.conexionesRbacQa(new MockEnvironment()).postProcessBeforeInitialization(ds,"test");
        assertThat(ds.getConnectionInitSql()).isEqualTo("SET gamw.rbac_qa='off'");ds.close();
    }
    @Test void soloPerfilLoopbackYBaseQaPermitida() {
        assertThatThrownBy(()->ActivacionRbacQa.conexionesRbacQa(entorno("gamw_desarrollo"))).isInstanceOf(IllegalStateException.class);
        var perfil=entorno("gamw_qa_local");perfil.setActiveProfiles("produccion");assertThatThrownBy(()->ActivacionRbacQa.conexionesRbacQa(perfil)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(()->ActivacionRbacQa.conexionesRbacQa(entorno("gamw_qa_local").withProperty("server.address","0.0.0.0"))).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(()->ActivacionRbacQa.conexionesRbacQa(entorno("gamw_qa_local").withProperty("spring.datasource.url","jdbc:postgresql://10.0.0.1:5432/gamw_qa_local"))).isInstanceOf(IllegalStateException.class);
        var ds=new HikariDataSource();ActivacionRbacQa.conexionesRbacQa(entorno("gamw_qa_local")).postProcessBeforeInitialization(ds,"qa");assertThat(ds.getConnectionInitSql()).endsWith("'on'");ds.close();
    }
}
