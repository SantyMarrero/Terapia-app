#!/usr/bin/env python3
"""
Script para importar fotos de pacientes desde export de Notion a la base de datos
"""

import os
import sqlite3
import base64
from pathlib import Path
import re
from difflib import get_close_matches

DB_PATH = 'terapia.db'
EXPORT_PATH = Path('/Users/santiagomarreromontesdeoca/Downloads/ExportBlock-33cba152-7cf6-4ba3-a6a7-f22b26416695-Part-1/PACIENTES')
PACIENTES_PATH = EXPORT_PATH / 'Pacientes'
FOTOS_PATH = EXPORT_PATH

# Mapeo manual para nombres problemáticos (nombre_en_archivo -> ID)
MANUAL_MAPPING = {
    'ALFONSO MARTÍNEZ ÁLVAREZ': 12,
    'AYOZE LÓPEZ ROMERO': 42,
    'DAVID JESÚS CABRERA MACHÍN': 30,
    'JULIAN DAVID DUEÑAS PULIDO': 35,
    'LUCIANO FERNÁNDEZ JURADO': 14,
    'NOELIA CABRERA MARTÍN': 24,
    'PEDRO ALONSO HERNÁNDEZ': 23,
    'TOMÁS GONZALEZ VALENCIA': 29,
}

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def extract_nombre_from_filename(filename):
    """Extrae el nombre del paciente del nombre del archivo"""
    nombre_sin_ext = filename.replace('.md', '')
    match = re.match(r'^(.+?)\s+[a-f0-9]{32}$', nombre_sin_ext)
    if match:
        return match.group(1).strip()
    return nombre_sin_ext

def find_paciente_id(nombre, conn):
    """Busca el ID del paciente por nombre con múltiples estrategias"""
    c = conn.cursor()

    # Estrategia 1: Búsqueda exacta con LIKE
    c.execute('SELECT id, nombre FROM pacientes WHERE nombre LIKE ?', (f'%{nombre}%',))
    result = c.fetchone()
    if result:
        return result['id']

    # Estrategia 2: Mapeo manual para casos problemáticos
    if nombre in MANUAL_MAPPING:
        return MANUAL_MAPPING[nombre]

    # Estrategia 3: Búsqueda fuzzy con difflib
    c.execute('SELECT id, nombre FROM pacientes')
    todos_pacientes = c.fetchall()
    nombres_db = [p['nombre'] for p in todos_pacientes]

    # Buscar coincidencias cercanas
    matches = get_close_matches(nombre, nombres_db, n=1, cutoff=0.6)
    if matches:
        # Encontrar el ID del nombre coincidente
        for p in todos_pacientes:
            if p['nombre'] == matches[0]:
                return p['id']

    return None

def extract_foto_reference(md_content):
    """Extrae la referencia a foto del contenido markdown"""
    # Buscar línea: "foto: ../IMG_xxxx.jpeg"
    match = re.search(r'foto:\s*\.\./(IMG_\d+\.jpeg)', md_content)
    if match:
        return match.group(1)
    return None

def load_foto_as_base64(filename):
    """Carga una foto como base64"""
    foto_path = FOTOS_PATH / filename
    if not foto_path.exists():
        return None

    try:
        with open(foto_path, 'rb') as f:
            foto_data = f.read()
            # Convertir a base64
            b64_data = base64.b64encode(foto_data).decode('utf-8')
            # Agregar data URI prefix para JPEG
            return f"data:image/jpeg;base64,{b64_data}"
    except Exception as e:
        print(f"❌ Error leyendo {filename}: {e}")
        return None

def main():
    print("📸 Importador de Fotos de Pacientes")
    print(f"📁 Leyendo desde: {PACIENTES_PATH}")
    print(f"📁 Fotos en: {FOTOS_PATH}\n")

    conn = get_db()
    c = conn.cursor()

    # Obtener lista de archivos markdown
    archivos = sorted([f for f in PACIENTES_PATH.glob('*.md')])
    print(f"📄 Procesando {len(archivos)} archivos\n")

    exitos = 0
    errores = 0
    sin_foto = 0

    for archivo in archivos:
        try:
            with open(archivo, 'r', encoding='utf-8') as f:
                contenido = f.read()

            nombre = extract_nombre_from_filename(archivo.name)
            foto_ref = extract_foto_reference(contenido)

            if not foto_ref:
                print(f"⚠️  {nombre}: No tiene referencia a foto")
                sin_foto += 1
                continue

            paciente_id = find_paciente_id(nombre, conn)
            if not paciente_id:
                print(f"⚠️  {nombre}: Paciente no encontrado")
                errores += 1
                continue

            # Cargar foto como base64
            foto_data = load_foto_as_base64(foto_ref)
            if not foto_data:
                print(f"⚠️  {nombre}: No se pudo cargar la foto {foto_ref}")
                errores += 1
                continue

            # Guardar foto en base de datos
            c.execute('UPDATE pacientes SET foto = ? WHERE id = ?',
                     (foto_data, paciente_id))
            conn.commit()

            print(f"✅ {nombre} (ID: {paciente_id}) - Foto: {foto_ref}")
            exitos += 1

        except Exception as e:
            print(f"❌ Error procesando {archivo.name}: {e}")
            errores += 1

    conn.close()

    print(f"\n📊 Resumen:")
    print(f"✅ Exitosas: {exitos}")
    print(f"⚠️  Sin foto en Notion: {sin_foto}")
    print(f"❌ Errores: {errores}")
    print(f"📊 Total procesado: {exitos + errores + sin_foto}")

if __name__ == '__main__':
    main()
