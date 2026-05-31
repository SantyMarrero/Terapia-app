#!/usr/bin/env python3
"""
Importador de pacientes desde Notion CSV CON FOTOS
Convierte imágenes a base64 y las guarda en la BD
"""

import sqlite3
import csv
import os
import base64
from datetime import datetime
from pathlib import Path

DB_PATH = './terapia.db'
CSV_FILE = './pacientes_export.csv'
PHOTOS_DIR = './PACIENTES_FOTOS'

def encode_image_to_base64(image_path):
    """Convierte una imagen a base64"""
    try:
        with open(image_path, 'rb') as img_file:
            return base64.b64encode(img_file.read()).decode('utf-8')
    except Exception as e:
        print(f"  ⚠️  Error leyendo foto {image_path}: {e}")
        return None

def import_pacientes_with_photos():
    """Importa pacientes con fotos desde CSV"""
    
    print(f"""
╔════════════════════════════════════════════════════════════════╗
║         IMPORTADOR DE PACIENTES CON FOTOS                      ║
╚════════════════════════════════════════════════════════════════╝
    """)
    
    if not os.path.exists(CSV_FILE):
        print(f"❌ No encontré {CSV_FILE}")
        return
    
    if not os.path.exists(PHOTOS_DIR):
        print(f"⚠️  No encontré carpeta {PHOTOS_DIR}")
        print("   Las fotos no se importarán, pero los datos sí")
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    agregados = 0
    con_foto = 0
    sin_foto = 0
    
    print(f"📂 Leyendo: {CSV_FILE}\n")
    
    with open(CSV_FILE, 'r', encoding='utf-8') as csvfile:
        reader = csv.DictReader(csvfile)
        
        for row in reader:
            nombre = row.get('Nombre', '').strip()
            centro = row.get('Centro', '').strip()
            estado = row.get('Estado', 'Activo').strip()
            foto_ruta = row.get('foto', '').strip()
            
            if not nombre:
                continue
            
            # Buscar la foto
            foto_base64 = None
            if foto_ruta:
                # La ruta viene como "PACIENTES/IMG_5229.jpeg"
                full_path = os.path.join(PHOTOS_DIR, Path(foto_ruta).name)
                
                if os.path.exists(full_path):
                    foto_base64 = encode_image_to_base64(full_path)
                    if foto_base64:
                        con_foto += 1
                        print(f"  ✅ {nombre} (con foto)")
                    else:
                        sin_foto += 1
                        print(f"  ✅ {nombre} (sin foto - error al leer)")
                else:
                    sin_foto += 1
                    print(f"  ✅ {nombre} (sin foto - no encontrada)")
            else:
                sin_foto += 1
                print(f"  ✅ {nombre} (sin foto)")
            
            try:
                c.execute('''INSERT INTO pacientes
                    (nombre, diagnostico, perfil, centro, estado, fecha_ingreso, foto)
                    VALUES (?, ?, ?, ?, ?, ?, ?)''',
                    (nombre, centro, centro, centro, estado, datetime.now().isoformat(), foto_base64))
                agregados += 1
            except sqlite3.IntegrityError:
                print(f"  ⚠️  {nombre} - ya existe")
            except Exception as e:
                print(f"  ❌ {nombre} - Error: {e}")
    
    conn.commit()
    conn.close()
    
    print(f"""
{'='*64}
✅ IMPORTACIÓN COMPLETADA

Resultados:
  • Pacientes importados: {agregados}
  • Con foto: {con_foto}
  • Sin foto: {sin_foto}
  • Total en BD: {agregados}

{'='*64}

Los pacientes están listos en http://localhost:3000

Abre la app y ve a "Pacientes" para verlos todos con sus fotos! 📸
""")

if __name__ == '__main__':
    import_pacientes_with_photos()

