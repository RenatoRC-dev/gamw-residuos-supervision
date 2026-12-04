"""Configuración común de los entornos LOCALES QA/DEMO de CiviTraza (nunca producción).

Fuentes versionadas en scripts/; estado de ejecución (secretos generados, SQL generado, PID, logs) en <raíz>/.local (ignorado).
"""
import json
import os
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
LOCAL = Path(os.environ['GAMW_LOCAL_DIR']).resolve() if os.environ.get('GAMW_LOCAL_DIR') else RAIZ / '.local'
QA = LOCAL / 'qa'
DEMO = LOCAL / 'demo'

DEFECTOS = {'contenedor': 'gamw-qa-local-db', 'proyecto': 'gamw-qa-local', 'volumen': 'gamw_qa_local_datos', 'red': 'gamw_qa_local_red',
            'puertoBd': 55433, 'qaApi': 18080, 'qaWeb': 15173, 'demoApi': 18081, 'demoWeb': 15174}
VARIABLES = {'contenedor': 'GAMW_DB_CONTENEDOR', 'proyecto': 'GAMW_COMPOSE_PROYECTO', 'volumen': 'GAMW_DB_VOLUMEN', 'red': 'GAMW_DB_RED',
             'puertoBd': 'GAMW_DB_PUERTO', 'qaApi': 'GAMW_QA_API_PUERTO', 'qaWeb': 'GAMW_QA_WEB_PUERTO',
             'demoApi': 'GAMW_DEMO_API_PUERTO', 'demoWeb': 'GAMW_DEMO_WEB_PUERTO'}


def instancia():
    """Lee .local/qa/instancia.json; la primera vez la crea con los valores por defecto o las variables GAMW_* indicadas."""
    archivo = QA / 'instancia.json'
    if archivo.exists():
        return {**DEFECTOS, **json.loads(archivo.read_text(encoding='utf-8-sig'))}
    datos = dict(DEFECTOS)
    for clave, variable in VARIABLES.items():
        if os.environ.get(variable):
            datos[clave] = int(os.environ[variable]) if isinstance(DEFECTOS[clave], int) else os.environ[variable]
    QA.mkdir(parents=True, exist_ok=True)
    archivo.write_text(json.dumps(datos, indent=1), encoding='utf-8')
    return datos
