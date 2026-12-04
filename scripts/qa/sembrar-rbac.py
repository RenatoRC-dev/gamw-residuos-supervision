"""Aplica .local/qa/seed-rbac.sql (generado por preparar-rbac.py) solo en el contenedor QA local etiquetado."""
from pathlib import Path
import subprocess, json, sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'comun'))
from entorno import QA as qa, instancia  # noqa: E402

contenedor = instancia()['contenedor']
datos = json.loads(subprocess.check_output(['docker', 'inspect', contenedor]))[0]
assert datos['Config']['Labels'].get('bo.gob.warnes.gamw.environment') == 'synthetic-qa-local', 'Contenedor sin propiedad QA verificada'
subprocess.run(['docker', 'exec', '-i', contenedor, 'psql', '-X', '-U', 'postgres', '-d', 'gamw_qa_local', '-v', 'ON_ERROR_STOP=1'],
               input=(qa / 'seed-rbac.sql').read_bytes(), check=True)
