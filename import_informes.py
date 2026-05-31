#!/usr/bin/env python3
"""
Script para importar informes de sesiones desde archivos Markdown
"""

import os
import sqlite3
import re
import unicodedata
from pathlib import Path
from datetime import datetime
from difflib import get_close_matches

DB_PATH = 'terapia.db'
INFORMES_PATH = Path.home() / 'Downloads'  # Carpeta de descargas por defecto

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def find_paciente_by_name(nombre, conn):
    """Busca el ID del paciente por nombre con múltiples estrategias"""
    c = conn.cursor()

    # Estrategia 1: LIKE
    c.execute('SELECT id FROM pacientes WHERE nombre LIKE ?', (f'%{nombre}%',))
    result = c.fetchone()
    if result:
        return result['id']

    # Estrategia 2: Fuzzy matching
    c.execute('SELECT id, nombre FROM pacientes')
    todos_pacientes = c.fetchall()
    nombres_db = [p['nombre'] for p in todos_pacientes]

    matches = get_close_matches(nombre, nombres_db, n=1, cutoff=0.6)
    if matches:
        for p in todos_pacientes:
            if p['nombre'] == matches[0]:
                return p['id']

    return None

def extract_field(content, field_name):
    """Extrae un campo del contenido markdown"""
    # Buscar "Field: contenido" o "**Field:** contenido"
    patron = rf'^[\*\*]*{re.escape(field_name)}[\*\*]*:?\s*(.+?)$'
    match = re.search(patron, content, re.MULTILINE | re.IGNORECASE)
    if match:
        return match.group(1).strip()
    return None

def parse_sesion_file(filepath):
    """Parsea un archivo de sesión"""
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # Extraer nombre del paciente del nombre del archivo
    # Formato: "NombrePaciente-Sesión N xxxxx.md"
    filename = filepath.stem  # Sin extensión
    # Normalizar para evitar problemas con acentos
    normalized_filename = unicodedata.normalize('NFC', filename)
    match = re.match(r'^(.+?)-\s*Sesión\s+(\d+)', normalized_filename, re.IGNORECASE)

    if not match:
        print(f"❌ Formato de archivo no reconocido: {filepath.name}")
        return None

    nombre_paciente = match.group(1).strip()
    numero_sesion = f"Sesión {match.group(2)}"

    # Extraer datos básicos
    diagnostico = extract_field(content, 'Diagnostico|Diagnóstico|Perfil')
    perfil = extract_field(content, 'Perfil|TEA|TDAH|Asperger')
    estado = 'Realizada' if 'Realizada: Yes' in content else 'Pendiente'
    fecha_match = re.search(r'Programada:\s*(.+?)(?:\n|$)', content)
    fecha_sesion = fecha_match.group(1).strip() if fecha_match else None

    # Extraer respuestas de preguntas (buscar secciones con ##)
    preguntas = {}
    preguntas_patrondes = [
        r'^##\s*¿Qué es lo primero que has pensado al despertarte hoy\??(.+?)(?=^##|$)',
        r'^##\s*¿Hay algo que te preocupe.+?(?=^##|$)',
        r'^##\s*¿Qué es lo que más te gusta de venir.+?(?=^##|$)',
        r'^##\s*Si tu alegría fuera un color.+?(?=^##|$)',
        r'^##\s*¿De qué te sientes orgulloso.+?(?=^##|$)',
    ]

    for i, patron in enumerate(preguntas_patrondes, 1):
        match = re.search(patron, content, re.MULTILINE | re.DOTALL | re.IGNORECASE)
        if match:
            texto = match.group(1).strip()
            # Tomar primeras líneas significativas
            lineas = [l.strip() for l in texto.split('\n') if l.strip() and not l.startswith('-')]
            preguntas[str(i)] = ' '.join(lineas[:3]) if lineas else None
        else:
            preguntas[str(i)] = None

    # Extraer Valoración Directa - Guardar la sección completa exactamente como aparece
    # La sección está entre el header y la línea "---" que la separa de IMPRESIÓN CLÍNICA
    valoracion_patron = r'#\s*\*\*📝\s*VALORACIÓN DIRECTA\*\*\n(.+?)\n---'
    valoracion_match = re.search(valoracion_patron, content, re.MULTILINE | re.DOTALL)
    valoracion = {}
    valoracion_directa_full = None

    if valoracion_match:
        # Incluir el header en el contenido completo
        header = '# **📝 VALORACIÓN DIRECTA**'
        body = valoracion_match.group(1).strip()
        valoracion_directa_full = f"{header}\n\n{body}"

        # Extraer también los campos individuales para compatibilidad con BD
        lineas = body.split('\n')
        campos_bd = ['lenguaje', 'comprensión', 'atención', 'actitud', 'estado de ánimo', 'contenido']
        campo_index = 0

        for linea in lineas:
            linea_strip = linea.strip()
            if linea_strip.startswith('- **') and ':' in linea_strip and campo_index < 6:
                campo_match = re.match(r'^-\s*\*\*([^*]+)\*\*:\s*(.+)$', linea_strip)
                if campo_match:
                    contenido_completo = campo_match.group(2).strip()
                    valoracion[campos_bd[campo_index]] = contenido_completo
                    campo_index += 1

    # Extraer Impresión Clínica - Guardar la sección completa exactamente como aparece
    # La sección es desde el header hasta el siguiente # o el final del archivo
    impresion_patron = r'#\s*\*\*📝\s*IMPRESIÓN\s+CLÍNICA\s+DE\s+LA\s+SESIÓN\*\*\n(.+?)(?=\n#\s*🎼|$)'
    impresion_match = re.search(impresion_patron, content, re.MULTILINE | re.DOTALL)
    impresion_clinica = None
    if impresion_match:
        header = '# **📝 IMPRESIÓN CLÍNICA DE LA SESIÓN**'
        body = impresion_match.group(1).strip()
        impresion_clinica = f"{header}\n\n{body}"

    # Extraer Canal Sonoro
    canal_patron = r'^#\s*🎼 CANAL DE COMUNICACIÓN SONORA.+?(?=^#|$)'
    canal_match = re.search(canal_patron, content, re.MULTILINE | re.DOTALL)
    canal_sonoro = {}
    if canal_match:
        canal_text = canal_match.group(0)
        # Buscar patterns como "- **Identificación:** ... responde a esto con esta musica :"
        id_match = re.search(r'**Identificación:**\s*¿.+?\?\s*\(Instrumento.+?\)?:?\s*(.+?)(?=^-|$)', canal_text, re.DOTALL | re.IGNORECASE)
        reg_match = re.search(r'**Regulación:**\s*¿.+?\?\s*(.+?)(?=^-|$)', canal_text, re.DOTALL | re.IGNORECASE)
        proy_match = re.search(r'**Proyección:**\s*¿.+?\?\s*(.+?)(?=^-|$)', canal_text, re.DOTALL | re.IGNORECASE)

        if id_match:
            canal_sonoro['identificacion'] = id_match.group(1).strip()[:200]
        if reg_match:
            canal_sonoro['regulacion'] = reg_match.group(1).strip()[:200]
        if proy_match:
            canal_sonoro['proyeccion'] = proy_match.group(1).strip()[:200]

    # Extraer Notas Adicionales (después de impresión clínica)
    notas_patron = r'^-\s+(.+?)(?=^#|^-\s+\[|$)'
    notas_match = re.search(notas_patron, content[content.find('IMPRESIÓN'):], re.MULTILINE | re.DOTALL)
    notas_adicionales = None
    if notas_match:
        notas_text = notas_match.group(1).strip()
        notas_adicionales = notas_text[:500]

    return {
        'nombre_paciente': nombre_paciente,
        'numero_sesion': numero_sesion,
        'fecha_sesion': fecha_sesion,
        'estado': estado,
        'diagnostico': diagnostico,
        'perfil': perfil,
        'preguntas': preguntas,
        'valoracion': valoracion,
        'valoracion_directa_full': valoracion_directa_full,
        'impresion_clinica': impresion_clinica,
        'canal_sonoro': canal_sonoro,
        'notas_adicionales': notas_adicionales,
    }

def main():
    print("📋 Importador de Informes de Sesiones")

    # Permitir especificar ruta
    ruta = input(f"📁 Ruta de informes (por defecto: {INFORMES_PATH}): ").strip()
    if not ruta:
        ruta = INFORMES_PATH

    informes_path = Path(ruta)

    if not informes_path.exists():
        print(f"❌ Ruta no existe: {informes_path}")
        return

    conn = get_db()

    # Buscar archivos markdown de sesiones (con manejo de Unicode)
    archivos = []
    for archivo in informes_path.glob('*.md'):
        # Normalizar nombre del archivo para evitar problemas con acentos combinados
        normalized_name = unicodedata.normalize('NFC', archivo.name)
        if re.search(r'-\s*Sesión\s+\d+', normalized_name, re.IGNORECASE):
            archivos.append(archivo)

    archivos = sorted(archivos)

    if not archivos:
        print(f"⚠️  No se encontraron archivos de sesiones en {informes_path}")
        return

    print(f"📄 Encontrados {len(archivos)} archivos\n")

    exitos = 0
    errores = 0

    for archivo in archivos:
        try:
            informe_data = parse_sesion_file(archivo)
            if not informe_data:
                errores += 1
                continue

            # Buscar paciente
            paciente_id = find_paciente_by_name(informe_data['nombre_paciente'], conn)
            if not paciente_id:
                print(f"⚠️  Paciente no encontrado: {informe_data['nombre_paciente']}")
                errores += 1
                continue

            # Insertar informe
            c = conn.cursor()
            c.execute('''INSERT INTO informes_sesiones (
                paciente_id, numero_sesion, fecha_sesion, estado, diagnostico, perfil,
                pregunta_1_contenido, pregunta_2_contenido, pregunta_3_contenido,
                pregunta_4_contenido, pregunta_5_contenido,
                lenguaje, comprension, atencion, actitud, estado_animo, contenido,
                impresion_clinica, valoracion_directa, identificacion_sonora, regulacion_sonora, proyeccion_sonora,
                notas_adicionales
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (
                paciente_id,
                informe_data['numero_sesion'],
                informe_data['fecha_sesion'],
                informe_data['estado'],
                informe_data['diagnostico'],
                informe_data['perfil'],
                informe_data['preguntas'].get('1'),
                informe_data['preguntas'].get('2'),
                informe_data['preguntas'].get('3'),
                informe_data['preguntas'].get('4'),
                informe_data['preguntas'].get('5'),
                informe_data['valoracion'].get('lenguaje'),
                informe_data['valoracion'].get('comprensión'),
                informe_data['valoracion'].get('atención'),
                informe_data['valoracion'].get('actitud'),
                informe_data['valoracion'].get('estado de ánimo'),
                informe_data['valoracion'].get('contenido'),
                informe_data['impresion_clinica'],
                informe_data['valoracion_directa_full'],
                informe_data['canal_sonoro'].get('identificacion'),
                informe_data['canal_sonoro'].get('regulacion'),
                informe_data['canal_sonoro'].get('proyeccion'),
                informe_data['notas_adicionales']
            ))

            # Sincronizar diagnóstico y perfil
            if informe_data['diagnostico'] or informe_data['perfil']:
                update_query = 'UPDATE pacientes SET '
                update_values = []

                if informe_data['diagnostico']:
                    update_query += 'diagnostico = ? '
                    update_values.append(informe_data['diagnostico'])

                if informe_data['perfil']:
                    if informe_data['diagnostico']:
                        update_query += ', perfil = ? '
                    else:
                        update_query += 'perfil = ? '
                    update_values.append(informe_data['perfil'])

                update_query += 'WHERE id = ?'
                update_values.append(paciente_id)
                c.execute(update_query, update_values)

            conn.commit()
            print(f"✅ {informe_data['nombre_paciente']} - {informe_data['numero_sesion']}")
            exitos += 1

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
