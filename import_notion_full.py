#!/usr/bin/env python3
"""
Script para importar pacientes desde Notion a la app terapéutica.
Soporta importación desde API de Notion o desde archivos CSV.

Uso:
  python3 import_notion_full.py --api [TOKEN] [DATABASE_ID]
  python3 import_notion_full.py --csv archivo.csv
"""

import sys
import sqlite3
import csv
import json
from datetime import datetime
from pathlib import Path

DB_PATH = './terapia.db'

def import_from_csv(csv_file):
    """Importa pacientes desde un archivo CSV exportado de Notion"""
    print(f"📂 Leyendo archivo: {csv_file}")
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    try:
        with open(csv_file, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            
            # Mapear columnas de Notion a campos de la app
            column_map = {
                'Nombre': 'nombre',
                'Centro': 'centro',
                'Estado': 'estado',
                'Pertenece A': 'perfil',
                'Name': 'nombre',  # Alternativa
            }
            
            agregados = 0
            for row in reader:
                # Obtener datos del CSV
                nombre = row.get('Nombre', '').strip()
                centro = row.get('Centro', '').strip()
                estado = row.get('Estado', 'Activo').strip()
                perfil = row.get('Pertenece A', '').strip()
                
                if not nombre:
                    continue
                
                # Mapear estado de Notion a la app
                if estado not in ['Activo', 'No Activo', 'Vacaciones']:
                    estado = 'Activo'
                
                try:
                    c.execute('''INSERT INTO pacientes
                        (nombre, diagnostico, perfil, centro, estado, fecha_ingreso)
                        VALUES (?, ?, ?, ?, ?, ?)''',
                        (nombre, centro, perfil, centro, estado, datetime.now().isoformat()))
                    agregados += 1
                    print(f"  ✅ {nombre}")
                except sqlite3.IntegrityError:
                    print(f"  ⚠️  {nombre} - ya existe")
                except Exception as e:
                    print(f"  ❌ {nombre} - Error: {e}")
            
            conn.commit()
            print(f"\n{'='*70}")
            print(f"✅ {agregados} paciente(s) importado(s) desde CSV")
            print(f"{'='*70}\n")
            
    except FileNotFoundError:
        print(f"❌ Error: No se encontró el archivo {csv_file}")
        sys.exit(1)
    except Exception as e:
        print(f"❌ Error al importar desde CSV: {e}")
        sys.exit(1)
    finally:
        conn.close()

def import_from_notion_api(api_key, database_id):
    """Importa pacientes desde Notion usando la API oficial"""
    try:
        import requests
    except ImportError:
        print("❌ Error: requests no está instalado")
        print("Instala con: pip install requests")
        sys.exit(1)
    
    print(f"🔄 Conectando a Notion...")
    
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Notion-Version": "2022-06-28",
        "Content-Type": "application/json"
    }
    
    try:
        url = f"https://api.notion.com/v1/databases/{database_id}/query"
        response = requests.post(url, headers=headers)
        
        if response.status_code != 200:
            print(f"❌ Error de Notion: {response.json()}")
            sys.exit(1)
        
        data = response.json()
        
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        
        agregados = 0
        
        for page in data.get('results', []):
            properties = page.get('properties', {})
            
            # Extraer datos de Notion
            nombre = ''
            if 'Nombre' in properties:
                nombre_data = properties['Nombre'].get('title', [])
                if nombre_data:
                    nombre = nombre_data[0].get('text', {}).get('content', '')
            
            if not nombre:
                continue
            
            centro = properties.get('Centro', {}).get('select', {}).get('name', '')
            estado = properties.get('Estado', {}).get('status', {}).get('name', 'Activo')
            
            # Obtener multi_select
            pertenece_a = properties.get('Pertenece A', {}).get('multi_select', [])
            perfil = pertenece_a[0].get('name', '') if pertenece_a else ''
            
            try:
                c.execute('''INSERT INTO pacientes
                    (nombre, diagnostico, perfil, centro, estado, fecha_ingreso)
                    VALUES (?, ?, ?, ?, ?, ?)''',
                    (nombre, centro, perfil, centro, estado, datetime.now().isoformat()))
                agregados += 1
                print(f"  ✅ {nombre}")
            except sqlite3.IntegrityError:
                print(f"  ⚠️  {nombre} - ya existe")
            except Exception as e:
                print(f"  ❌ {nombre} - Error: {e}")
        
        conn.commit()
        conn.close()
        
        print(f"\n{'='*70}")
        print(f"✅ {agregados} paciente(s) importado(s) desde Notion")
        print(f"{'='*70}\n")
        
    except Exception as e:
        print(f"❌ Error: {e}")
        sys.exit(1)

def show_help():
    print("""
╔════════════════════════════════════════════════════════════════════════════╗
║               IMPORTADOR DE PACIENTES - NOTION A TERAPIA APP               ║
╚════════════════════════════════════════════════════════════════════════════╝

OPCIONES DE IMPORTACIÓN:

1. Desde API de Notion (automático):
   $ python3 import_notion_full.py --api [TOKEN] [DATABASE_ID]
   
   Ejemplo:
   $ python3 import_notion_full.py --api ntn_abc123def456 cbe76b6fd4d549a6ac3126c961e6be19

2. Desde archivo CSV (exportado de Notion):
   $ python3 import_notion_full.py --csv pacientes.csv

   Para exportar desde Notion:
   - Abre tu base de datos en Notion
   - Haz clic en "..." (más opciones)
   - Selecciona "Export"
   - Elige formato CSV
   - Guarda el archivo como pacientes.csv

PASOS PARA OBTENER TU API KEY:

1. Ve a https://www.notion.so/my-integrations
2. Haz clic en "New integration"
3. Escribe un nombre para tu integración (ej: "Terapia App")
4. Selecciona el workspace
5. Haz clic en "Submit"
6. Copia el "Internal Integration Token" (comienza con "ntn_")
7. En Notion, abre tu base de datos de pacientes
8. Haz clic en "..." → "Connections" y conecta tu integración
9. Copia el ID de la base de datos de la URL:
   https://www.notion.so/[DATABASE_ID]?v=...

════════════════════════════════════════════════════════════════════════════
    """)

if __name__ == '__main__':
    if len(sys.argv) < 2:
        show_help()
    elif sys.argv[1] == '--csv' and len(sys.argv) >= 3:
        import_from_csv(sys.argv[2])
    elif sys.argv[1] == '--api' and len(sys.argv) >= 4:
        import_from_notion_api(sys.argv[2], sys.argv[3])
    elif sys.argv[1] in ['-h', '--help']:
        show_help()
    else:
        print("❌ Argumentos inválidos")
        show_help()
        sys.exit(1)

