import org.springframework.security.crypto.bcrypt.BCrypt;

/** Genera el hash BCrypt (coste 12) de la clave DEMO; la clave solo vive en ACCESOS_DEMO.md (ignorado). */
class HashDemo {
    public static void main(String[] a) { System.out.print(BCrypt.hashpw(a[0], BCrypt.gensalt(12))); }
}
