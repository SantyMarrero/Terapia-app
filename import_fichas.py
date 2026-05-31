#!/usr/bin/env python3
"""
Script para importar fichas musicoterapéuticas desde archivos Markdown de Notion
"""

import os
import sqlite3
from pathlib import Path
import re
from datetime import datetime
from difflib import get_close_matches

DB_PATH = 'terapia.db'
EXPORT_PATH = Path('/Users/santiagomarreromontesdeoca/Downloads/ExportBlock-33cba152-7cf6-4ba3-a6a7-f22b26416695-Part-1/PACIENTES/Pacientes')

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

# Mapeos de secciones
PASADO_ITEMS = [
    'Ambiente Sonoro Musical Durante La Gestación',
    'Ambiente Sonoro Musical Durante los Primeros días de Vida',
    'Canciones De Cuna',
    '¿Cómo Se Dormía?',
    'Sonoridades particulares',
    'Canciones Que Le Gustaba Cantar',
    'Otras particularidades de la infancia',
    'Música que prefería',
    'Música que rechazaba',
    'Gustos Instrumentales',
    'Sonidos gratificantes',
    'Sonidos displacenteros'
]

ETAPAS_ITEMS = [
    'Música que prefería',
    'Música que rechazaba',
    'Indiferencia hacia la música',
    'Instrumentos que le interesaban',
    'Sonidos gratificantes',
    'Sonidos displacenteros'
]

HISTORIA_ITEMS = [
    'Ambiente Sonoro Musical Actual del Hogar',
    'Sonidos y músicas que prefiere',
    'Sonidos y músicas que rechaza',
    'Instrumentos que acepta o rechaza',
    'Ruidos que acepta o rechaza',
    'Particularidades ante la ausencia de sonido o el silencio',
    'Ambiente sonoro actual del Hospital',
    'Sonidos y ruidos que se perciben'
]

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def extract_nombre_from_filename(filename):
    """Extrae el nombre del paciente del nombre del archivo"""
    # Formato: "NOMBRE APELLIDO HEXID.md"
    # Quitar la extensión y el ID hex al final
    nombre_sin_ext = filename.replace('.md', '')
    # Buscar el último espacio seguido de hex
    match = re.match(r'^(.+?)\s+[a-f0-9]{32}$', nombre_sin_ext)
    if match:
        return match.group(1).strip()
    return nombre_sin_ext

def find_paciente_id(nombre, conn):
    """Busca el ID del paciente por nombre con múltiples estrategias"""
    c = conn.cursor()

    # Estrategia 1: Búsqueda exacta con LIKE
    c.execute('SELECT id FROM pacientes WHERE nombre LIKE ?', (f'%{nombre}%',))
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

def parse_experiencia_musical(content):
    """Parsea la sección de Experiencia Musical"""
    data = {}

    # Patrones para cada familia
    familias = [
        ('Paciente', 'pac'),
        ('Padre', 'padre'),
        ('Madre', 'madre'),
        ('Hermanos', 'hermanos'),
        ('Hijos', 'hijos'),
        ('Cónyuge', 'conyuge')
    ]

    for familia_name, familia_key in familias:
        # Buscar la sección de esta familia
        patron = rf'- \*\*{familia_name}\*\*\s*\n(.*?)(?=- \*\*|##|$)'
        match = re.search(patron, content, re.DOTALL)

        if match:
            section = match.group(1)
            # Buscar checkboxes de forma más precisa
            sistematica = 1 if re.search(r'\[x\]\s+Experiencia Musical Sistemática', section) else 0
            asistematica = 1 if re.search(r'\[x\]\s+Experiencia Musical Asistemática', section) else 0
            ninguna = 1 if re.search(r'\[x\]\s+Ninguna Experiencia Musical', section) else 0

            data[f'{familia_key}_exp_sistematica'] = sistematica
            data[f'{familia_key}_exp_asistematica'] = asistematica
            data[f'{familia_key}_ninguna_exp'] = ninguna

    return data

def parse_pasado_del_paciente(content):
    """Parsea la sección de Pasado Del Paciente"""
    data = {}

    # Buscar la sección
    patron = r'## Pasado Del Paciente\s*\n(.*?)(?=##|$)'
    match = re.search(patron, content, re.DOTALL)

    if not match:
        return data

    section = match.group(1)

    # Patrón: "N. **Título: Contenido**" o "N. **Título:** Contenido"
    # Captura número, todo entre ** (incluyendo contenido después de :), y cualquier cosa extra
    patron_items = r'^\d+\.\s*\*\*([^*]+)\*\*(.*?)(?=^\d+\.|$)'
    items = re.findall(patron_items, section, re.MULTILINE | re.DOTALL)

    for i, (title_content, extra) in enumerate(items[:12], 1):
        # title_content = "Título: Contenido" o "Título:"
        content_cleaned = None

        if ':' in title_content:
            # Dividir por el primer :
            parts = title_content.split(':', 1)
            content_cleaned = parts[1].strip()

        # Si no hay contenido después de :, intenta obtener de extra
        if not content_cleaned and extra.strip():
            content_cleaned = extra.strip().split('\n')[0].strip()

        data[f'pasado_item{i}'] = content_cleaned if content_cleaned else None

    return data

def parse_influencia_etapas(content):
    """Parsea la sección de Influencia Sonoro-Musical"""
    data = {}

    # Buscar la sección
    patron = r'## Influencia Sonoro-Musical En Las Diferentes Etapas Evolutivas\s*\n(.*?)(?=##|$)'
    match = re.search(patron, content, re.DOTALL)

    if not match:
        return data

    section = match.group(1)

    # Para cada etapa
    etapas = ['Primera Infancia', 'Adolescencia', 'Juventud']
    etapa_keys = ['primera_infancia', 'adolescencia', 'juventud']

    for etapa_name, etapa_key in zip(etapas, etapa_keys):
        # Buscar la sección de esta etapa
        patron_etapa = rf'- \*\*{etapa_name}\*\*\s*\n(.*?)(?=- \*\*|$)'
        match_etapa = re.search(patron_etapa, section, re.DOTALL)

        if match_etapa:
            etapa_section = match_etapa.group(1)

            # Patrón: "    N. **Título: Contenido**"
            patron_items = r'^\s+\d+\.\s*\*\*([^*]+)\*\*(.*?)(?=^\s+\d+\.|$)'
            items = re.findall(patron_items, etapa_section, re.MULTILINE | re.DOTALL)

            for i, (title_content, extra) in enumerate(items[:6], 1):
                content_cleaned = None

                if ':' in title_content:
                    parts = title_content.split(':', 1)
                    content_cleaned = parts[1].strip()

                if not content_cleaned and extra.strip():
                    content_cleaned = extra.strip().split('\n')[0].strip()

                data[f'{etapa_key}_item{i}'] = content_cleaned if content_cleaned else None

    return data

def parse_historia_actual(content):
    """Parsea la sección de Historia Actual Del Paciente"""
    data = {}

    # Buscar la sección
    patron = r'## Historia Actual Del Paciente\s*\n(.*?)(?=##|\[|$)'
    match = re.search(patron, content, re.DOTALL)

    if not match:
        return data

    section = match.group(1)

    # Patrón: "N. **Título: Contenido**"
    patron_items = r'^\d+\.\s*\*\*([^*]+)\*\*(.*?)(?=^\d+\.|^\[|$)'
    items = re.findall(patron_items, section, re.MULTILINE | re.DOTALL)

    for i, (title_content, extra) in enumerate(items[:8], 1):
        content_cleaned = None

        if ':' in title_content:
            parts = title_content.split(':', 1)
            content_cleaned = parts[1].strip()

        if not content_cleaned and extra.strip():
            content_cleaned = extra.strip().split('\n')[0].strip()

        data[f'historia_actual_item{i}'] = content_cleaned if content_cleaned else None

    return data

def parse_ficha_file(filepath):
    """Parsea un archivo de ficha completo"""
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    nombre = extract_nombre_from_filename(filepath.name)

    ficha_data = {
        'nombre': nombre,
    }

    # Parsear cada sección
    ficha_data.update(parse_experiencia_musical(content))
    ficha_data.update(parse_pasado_del_paciente(content))
    ficha_data.update(parse_influencia_etapas(content))
    ficha_data.update(parse_historia_actual(content))

    return ficha_data

def save_ficha_to_db(ficha_data, conn):
    """Guarda los datos de ficha en la base de datos"""
    paciente_id = find_paciente_id(ficha_data['nombre'], conn)

    if not paciente_id:
        print(f"⚠️  Paciente no encontrado: {ficha_data['nombre']}")
        return False

    c = conn.cursor()

    # Verificar si existe la ficha
    c.execute('SELECT id FROM ficha_musicoterapeutica WHERE paciente_id = ?', (paciente_id,))
    existe = c.fetchone()

    # Preparar campos (excluyendo 'nombre')
    campos = []
    valores = []

    for key, value in ficha_data.items():
        if key != 'nombre':
            campos.append(key)
            valores.append(value)

    try:
        if existe:
            # UPDATE
            placeholders = ', '.join([f'{campo} = ?' for campo in campos])
            query = f'UPDATE ficha_musicoterapeutica SET {placeholders}, fecha_actualizacion = ? WHERE paciente_id = ?'
            c.execute(query, valores + [datetime.now().isoformat(), paciente_id])
            print(f"✅ Actualizada: {ficha_data['nombre']} (ID: {paciente_id})")
        else:
            # INSERT
            campos_str = 'paciente_id, ' + ', '.join(campos) + ', fecha_creacion, fecha_actualizacion'
            placeholders = ', '.join(['?' for _ in range(len(valores) + 3)])
            query = f'INSERT INTO ficha_musicoterapeutica ({campos_str}) VALUES ({placeholders})'
            c.execute(query, [paciente_id] + valores + [datetime.now().isoformat(), datetime.now().isoformat()])
            print(f"✅ Creada: {ficha_data['nombre']} (ID: {paciente_id})")

        conn.commit()
        return True
    except Exception as e:
        print(f"❌ Error al guardar {ficha_data['nombre']}: {e}")
        return False

def main():
    print("🎵 Importador de Fichas Musicoterapéuticas")
    print(f"📁 Leyendo desde: {EXPORT_PATH}")

    conn = get_db()

    # Obtener lista de archivos
    archivos = sorted([f for f in EXPORT_PATH.glob('*.md')])
    print(f"📄 Encontrados {len(archivos)} archivos\n")

    exitos = 0
    errores = 0

    for archivo in archivos:
        try:
            ficha_data = parse_ficha_file(archivo)
            if save_ficha_to_db(ficha_data, conn):
                exitos += 1
            else:
                errores += 1
        except Exception as e:
            print(f"❌ Error procesando {archivo.name}: {e}")
            errores += 1

    conn.close()

    print(f"\n📊 Resumen:")
    print(f"✅ Exitosas: {exitos}")
    print(f"❌ Errores: {errores}")
    print(f"📊 Total: {exitos + errores}")

if __name__ == '__main__':
    main()
