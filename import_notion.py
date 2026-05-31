import sqlite3
from datetime import datetime

print("""
╔════════════════════════════════════════════════════════════════════════════╗
║                    IMPORTADOR DE PACIENTES - OPCIONES                      ║
╚════════════════════════════════════════════════════════════════════════════╝

Para importar tus pacientes de Notion, tienes dos opciones:

OPCIÓN 1: Usar Notion Integration API
  ┌─────────────────────────────────────────────────────────────────────┐
  │ 1. Ve a https://www.notion.so/my-integrations                       │
  │ 2. Crea una nueva integración o usa una existente                   │
  │ 3. Copia el "Internal Integration Token" (comienza con "ntn_")      │
  │ 4. Ejecuta: python3 import_notion.py --api [TU_TOKEN] [DATABASE_ID] │
  └─────────────────────────────────────────────────────────────────────┘

OPCIÓN 2: Exportar CSV desde Notion e importar
  ┌─────────────────────────────────────────────────────────────────────┐
  │ 1. Abre tu base de datos de pacientes en Notion                     │
  │ 2. Haz clic en los "..." (más opciones)                             │
  │ 3. Selecciona "Export" → "CSV"                                      │
  │ 4. Ejecuta: python3 import_notion.py --csv pacientes.csv            │
  └─────────────────────────────────────────────────────────────────────┘

OPCIÓN 3: Agregar pacientes manualmente en la app
  ┌─────────────────────────────────────────────────────────────────────┐
  │ 1. Abre http://localhost:3000                                       │
  │ 2. Ve a la sección Pacientes                                        │
  │ 3. Usa el formulario para agregar pacientes uno por uno             │
  └─────────────────────────────────────────────────────────────────────┘

════════════════════════════════════════════════════════════════════════════

Por ahora, voy a crear algunos pacientes de ejemplo para que puedas probar la app.
Luego podrás reemplazarlos con tus datos reales.
""")

# Crear algunos pacientes de ejemplo
DB_PATH = '/Users/santiagomarreromontesdeoca/terapia-app/terapia.db'
conn = sqlite3.connect(DB_PATH)
c = conn.cursor()

# Pacientes de ejemplo
pacientes_ejemplo = [
    ("María García López", 28, "Ansiedad generalizada", "Musicalidad moderada", "Puerto", "Activo", "Cliente responsive, buena progresión en musicoterapia"),
    ("Carlos Martín Pérez", 35, "Depresión", "Musicalidad baja", "Gran Tarajal", "Activo", "Necesita refuerzo positivo, mejoría lenta pero constante"),
    ("Ana Rodríguez González", 22, "Trastorno del espectro autista", "Musicalidad alta", "Adisfuer", "Activo", "Excelente respuesta a ritmos predecibles"),
    ("Juan López Fernández", 45, "Estrés crónico", "Musicalidad moderada", "Puerto", "Activo", "Mejora significativa con técnicas de relajación"),
    ("Teresa Sánchez Ruiz", 31, "Baja autoestima", "Musicalidad moderada", "Gran Tarajal", "Activo", "Progresión notable en expresión emocional"),
]

agregados = 0
for nombre, edad, diagnostico, perfil, centro, estado, notas in pacientes_ejemplo:
    try:
        c.execute('''INSERT INTO pacientes
            (nombre, edad, diagnostico, perfil, centro, estado, fecha_ingreso, notas)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)''',
            (nombre, edad, diagnostico, perfil, centro, estado, datetime.now().isoformat(), notas))
        agregados += 1
        print(f"✅ {nombre} agregado")
    except sqlite3.IntegrityError:
        print(f"⚠️  {nombre} ya existe")

conn.commit()
conn.close()

print(f"""
{'='*80}
✅ {agregados} paciente(s) de ejemplo agregado(s)

Próximos pasos:
  1. Abre http://localhost:3000
  2. Navega a 'Pacientes' para ver los pacientes importados
  3. Cuando tengas tu API key de Notion, ejecuta:
     python3 import_notion.py --api [TOKEN] [DATABASE_ID]
{'='*80}
""")

