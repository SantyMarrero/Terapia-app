# -*- coding: utf-8 -*-
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
import sqlite3
import json
from datetime import datetime
import os
import base64
from werkzeug.utils import secure_filename

app = Flask(__name__, static_folder='static', static_url_path='')
CORS(app)

DB_PATH = 'terapia.db'

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    c = conn.cursor()

    # PACIENTES (maestro)
    c.execute('''CREATE TABLE IF NOT EXISTS pacientes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        edad INTEGER,
        diagnostico TEXT,
        perfil TEXT,
        centro TEXT,
        estado TEXT,
        foto LONGBLOB,
        fecha_ingreso TEXT,
        notas TEXT
    )''')

    # PROYECTOS (contenedores alto nivel)
    c.execute('''CREATE TABLE IF NOT EXISTS proyectos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        categoria TEXT,
        estado TEXT,
        fecha_inicio TEXT,
        fecha_limite TEXT,
        persona_responsable TEXT,
        logo LONGBLOB,
        descripcion TEXT,
        fecha_creacion TEXT
    )''')

    # TAREAS (operativas, vinculadas a proyectos)
    c.execute('''CREATE TABLE IF NOT EXISTS tareas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        titulo TEXT NOT NULL,
        descripcion TEXT,
        estado TEXT,
        categoria TEXT,
        fecha_inicio TEXT,
        fecha_hora TEXT,
        responsable TEXT,
        proyecto_id INTEGER,
        sesion_id INTEGER,
        hecho INTEGER DEFAULT 0,
        prioridad TEXT,
        FOREIGN KEY(proyecto_id) REFERENCES proyectos(id),
        FOREIGN KEY(sesion_id) REFERENCES sesiones(id)
    )''')

    # SESIONES (registros clínicos, vinculadas a pacientes y tareas)
    c.execute('''CREATE TABLE IF NOT EXISTS sesiones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        numero_sesion TEXT,
        paciente_id INTEGER NOT NULL,
        tarea_id INTEGER,
        sesion_anterior_id INTEGER,
        estado TEXT,
        programada TEXT,
        realizada INTEGER DEFAULT 0,
        diagnostico TEXT,
        perfil TEXT,
        tipo_sesion TEXT,
        duracion INTEGER,
        tema TEXT,
        notas TEXT,
        notas_apple TEXT,
        notas_apple_url TEXT,
        foto LONGBLOB,
        fecha_creacion TEXT,
        FOREIGN KEY(paciente_id) REFERENCES pacientes(id),
        FOREIGN KEY(tarea_id) REFERENCES tareas(id),
        FOREIGN KEY(sesion_anterior_id) REFERENCES sesiones(id)
    )''')

    # SESIONES MUSICOTERAPIA (librería de sesiones tipo)
    c.execute('''CREATE TABLE IF NOT EXISTS sesiones_musicoterapia (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        descripcion TEXT,
        tipo TEXT NOT NULL,
        contenido TEXT,
        fecha_creacion TEXT
    )''')

    # INFORMES (vinculados a pacientes)
    c.execute('''CREATE TABLE IF NOT EXISTS informes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        paciente_id INTEGER NOT NULL,
        titulo TEXT,
        contenido TEXT,
        centro TEXT,
        fecha_creacion TEXT,
        FOREIGN KEY(paciente_id) REFERENCES pacientes(id)
    )''')

    # REUNIONES (auxiliar)
    c.execute('''CREATE TABLE IF NOT EXISTS reuniones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        titulo TEXT,
        fecha TEXT,
        participantes TEXT,
        notas TEXT
    )''')

    conn.commit()
    conn.close()

# ==================== PACIENTES ====================
@app.route('/api/pacientes', methods=['GET', 'POST'])
def pacientes():
    conn = get_db()
    c = conn.cursor()

    if request.method == 'GET':
        c.execute('SELECT * FROM pacientes ORDER BY nombre')
        rows = c.fetchall()
        conn.close()
        return jsonify([dict(row) for row in rows])

    elif request.method == 'POST':
        data = request.json
        c.execute('''INSERT INTO pacientes
            (nombre, edad, diagnostico, perfil, centro, estado, foto, fecha_ingreso, notas)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)''',
            (data['nombre'], data.get('edad'), data.get('diagnostico'),
             data.get('perfil'), data.get('centro'), 'Activo',
             data.get('foto'), datetime.now().isoformat(), data.get('notas')))
        conn.commit()
        paciente_id = c.lastrowid
        conn.close()
        return jsonify({'id': paciente_id}), 201

@app.route('/api/pacientes/<int:id>', methods=['GET'])
def get_paciente(id):
    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT * FROM pacientes WHERE id = ?', (id,))
    paciente = c.fetchone()

    if paciente:
        paciente = dict(paciente)
        # Obtener sesiones del paciente
        c.execute('SELECT * FROM sesiones WHERE paciente_id = ? ORDER BY fecha_creacion DESC', (id,))
        paciente['sesiones'] = [dict(row) for row in c.fetchall()]

        # Obtener informes de sesiones
        c.execute('SELECT * FROM informes_sesiones WHERE paciente_id = ? ORDER BY fecha_sesion DESC', (id,))
        paciente['informes'] = [dict(row) for row in c.fetchall()]

    conn.close()
    return jsonify(paciente) if paciente else ('', 404)

@app.route('/api/pacientes/<int:id>', methods=['PUT'])
def update_paciente(id):
    data = request.json
    conn = get_db()
    c = conn.cursor()

    c.execute('''UPDATE pacientes
        SET nombre = ?, edad = ?, diagnostico = ?, perfil = ?,
            centro = ?, estado = ?, notas = ?, foto = ?
        WHERE id = ?''',
        (data.get('nombre'), data.get('edad'), data.get('diagnostico'),
         data.get('perfil'), data.get('centro'), data.get('estado'),
         data.get('notas'), data.get('foto'), id))

    conn.commit()
    conn.close()
    return jsonify({'success': True}), 200

# ==================== FICHA MUSICOTERAPÉUTICA ====================
@app.route('/api/ficha-musicoterapeutica/<int:paciente_id>', methods=['GET'])
def get_ficha_musicoterapeutica(paciente_id):
    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT * FROM ficha_musicoterapeutica WHERE paciente_id = ?', (paciente_id,))
    ficha = c.fetchone()
    conn.close()

    if ficha:
        return jsonify(dict(ficha))
    else:
        # Crear ficha vacía si no existe
        ficha_vacia = {
            'id': None,
            'paciente_id': paciente_id,
            'pac_exp_sistematica': 0, 'pac_exp_asistematica': 0, 'pac_ninguna_exp': 0,
            'padre_exp_sistematica': 0, 'padre_exp_asistematica': 0, 'padre_ninguna_exp': 0,
            'madre_exp_sistematica': 0, 'madre_exp_asistematica': 0, 'madre_ninguna_exp': 0,
            'hermanos_exp_sistematica': 0, 'hermanos_exp_asistematica': 0, 'hermanos_ninguna_exp': 0,
            'hijos_exp_sistematica': 0, 'hijos_exp_asistematica': 0, 'hijos_ninguna_exp': 0,
            'conyuge_exp_sistematica': 0, 'conyuge_exp_asistematica': 0, 'conyuge_ninguna_exp': 0,
        }
        for i in range(1, 13):
            ficha_vacia['pasado_item' + str(i)] = None
        for etapa in ['primera_infancia', 'adolescencia', 'juventud']:
            for i in range(1, 7):
                ficha_vacia[etapa + '_item' + str(i)] = None
        for i in range(1, 9):
            ficha_vacia['historia_actual_item' + str(i)] = None
        return jsonify(ficha_vacia)

@app.route('/api/ficha-musicoterapeutica/<int:paciente_id>', methods=['PUT', 'POST'])
def save_ficha_musicoterapeutica(paciente_id):
    data = request.json
    conn = get_db()
    c = conn.cursor()

    # Verificar si existe
    c.execute('SELECT id FROM ficha_musicoterapeutica WHERE paciente_id = ?', (paciente_id,))
    existe = c.fetchone()

    if existe:
        # Actualizar - construir dinámicamente
        campos = [
            'pac_exp_sistematica', 'pac_exp_asistematica', 'pac_ninguna_exp',
            'padre_exp_sistematica', 'padre_exp_asistematica', 'padre_ninguna_exp',
            'madre_exp_sistematica', 'madre_exp_asistematica', 'madre_ninguna_exp',
            'hermanos_exp_sistematica', 'hermanos_exp_asistematica', 'hermanos_ninguna_exp',
            'hijos_exp_sistematica', 'hijos_exp_asistematica', 'hijos_ninguna_exp',
            'conyuge_exp_sistematica', 'conyuge_exp_asistematica', 'conyuge_ninguna_exp',
        ]
        # Agregar campos de Pasado
        for i in range(1, 13):
            campos.append('pasado_item' + str(i) + '')
        # Agregar campos de Influencia
        for etapa in ['primera_infancia', 'adolescencia', 'juventud']:
            for i in range(1, 7):
                campos.append('' + str(etapa) + '_item{i}')
        # Agregar campos de Historia Actual
        for i in range(1, 9):
            campos.append('historia_actual_item' + str(i) + '')

        valores = [data.get(campo) for campo in campos] + [datetime.now().isoformat(), paciente_id]
        placeholders = ', '.join(['' + str(campo) + ' = ?' for campo in campos])

        query = 'UPDATE ficha_musicoterapeutica SET ' + str(placeholders) + ', fecha_actualizacion = ? WHERE paciente_id = ?'
        c.execute(query, valores)
    else:
        # Crear nueva - construir dinámicamente
        campos = [
            'pac_exp_sistematica', 'pac_exp_asistematica', 'pac_ninguna_exp',
            'padre_exp_sistematica', 'padre_exp_asistematica', 'padre_ninguna_exp',
            'madre_exp_sistematica', 'madre_exp_asistematica', 'madre_ninguna_exp',
            'hermanos_exp_sistematica', 'hermanos_exp_asistematica', 'hermanos_ninguna_exp',
            'hijos_exp_sistematica', 'hijos_exp_asistematica', 'hijos_ninguna_exp',
            'conyuge_exp_sistematica', 'conyuge_exp_asistematica', 'conyuge_ninguna_exp',
        ]
        # Agregar campos de Pasado
        for i in range(1, 13):
            campos.append('pasado_item' + str(i) + '')
        # Agregar campos de Influencia
        for etapa in ['primera_infancia', 'adolescencia', 'juventud']:
            for i in range(1, 7):
                campos.append('' + str(etapa) + '_item{i}')
        # Agregar campos de Historia Actual
        for i in range(1, 9):
            campos.append('historia_actual_item' + str(i) + '')

        valores = [paciente_id] + [data.get(campo) for campo in campos] + [datetime.now().isoformat(), datetime.now().isoformat()]
        placeholders = ', '.join(['?' for _ in range(len(valores))])
        campos_str = 'paciente_id, ' + ', '.join(campos) + ', fecha_creacion, fecha_actualizacion'

        query = 'INSERT INTO ficha_musicoterapeutica (' + str(campos_str) + ') VALUES ({placeholders})'
        c.execute(query, valores)

    conn.commit()
    conn.close()
    return jsonify({'success': True}), 200

# ==================== INFORMES DE SESIONES ====================
@app.route('/api/informes-sesiones/<int:paciente_id>', methods=['GET'])
def get_informes_sesiones(paciente_id):
    """Obtiene todos los informes de sesiones de un paciente"""
    conn = get_db()
    c = conn.cursor()

    c.execute('''SELECT
        id, numero_sesion, fecha_sesion, estado, diagnostico, perfil,
        pregunta_1_contenido, pregunta_2_contenido, pregunta_3_contenido,
        pregunta_4_contenido, pregunta_5_contenido,
        lenguaje, comprension, atencion, actitud, estado_animo, contenido,
        impresion_clinica, valoracion_directa, identificacion_sonora, regulacion_sonora, proyeccion_sonora,
        notas_adicionales, seguimiento, fecha_creacion, audio_filename, audio_mime_type
    FROM informes_sesiones
    WHERE paciente_id = ?
    ORDER BY fecha_sesion DESC
    ''', (paciente_id,))

    informes = []
    for row in c.fetchall():
        informes.append({
            'id': row['id'],
            'numero_sesion': row['numero_sesion'],
            'fecha_sesion': row['fecha_sesion'],
            'estado': row['estado'],
            'diagnostico': row['diagnostico'],
            'perfil': row['perfil'],
            'preguntas': {
                '1': row['pregunta_1_contenido'],
                '2': row['pregunta_2_contenido'],
                '3': row['pregunta_3_contenido'],
                '4': row['pregunta_4_contenido'],
                '5': row['pregunta_5_contenido'],
            },
            'valoracion': {
                'lenguaje': row['lenguaje'],
                'comprension': row['comprension'],
                'atencion': row['atencion'],
                'actitud': row['actitud'],
                'estado_animo': row['estado_animo'],
                'contenido': row['contenido'],
            },
            'valoracion_directa': row['valoracion_directa'] if 'valoracion_directa' in row.keys() else None,
            'impresion_clinica': row['impresion_clinica'],
            'canal_sonoro': {
                'identificacion': row['identificacion_sonora'],
                'regulacion': row['regulacion_sonora'],
                'proyeccion': row['proyeccion_sonora'],
            },
            'notas_adicionales': row['notas_adicionales'],
            'seguimiento': row['seguimiento'],
            'fecha_creacion': row['fecha_creacion'],
            'audio_filename': row['audio_filename'],
            'audio_mime_type': row['audio_mime_type'],
        })

    conn.close()
    return jsonify(informes), 200

@app.route('/api/informes-sesiones/item/<int:informe_id>', methods=['GET'])
def get_informe_by_id(informe_id):
    """Obtiene un informe específico por su ID"""
    conn = get_db()
    c = conn.cursor()

    c.execute('''SELECT
        id, paciente_id, numero_sesion, fecha_sesion, estado, diagnostico, perfil,
        pregunta_1_contenido, pregunta_2_contenido, pregunta_3_contenido,
        pregunta_4_contenido, pregunta_5_contenido,
        lenguaje, comprension, atencion, actitud, estado_animo, contenido,
        impresion_clinica, valoracion_directa, identificacion_sonora, regulacion_sonora, proyeccion_sonora,
        notas_adicionales, seguimiento, fecha_creacion, audio_filename, audio_mime_type
    FROM informes_sesiones
    WHERE id = ?
    ''', (informe_id,))

    row = c.fetchone()
    conn.close()

    if not row:
        return jsonify({'error': 'Informe no encontrado'}), 404

    informe = {
        'id': row['id'],
        'paciente_id': row['paciente_id'],
        'numero_sesion': row['numero_sesion'],
        'fecha_sesion': row['fecha_sesion'],
        'estado': row['estado'],
        'diagnostico': row['diagnostico'],
        'perfil': row['perfil'],
        'preguntas': {
            '1': row['pregunta_1_contenido'],
            '2': row['pregunta_2_contenido'],
            '3': row['pregunta_3_contenido'],
            '4': row['pregunta_4_contenido'],
            '5': row['pregunta_5_contenido'],
        },
        'valoracion': {
            'lenguaje': row['lenguaje'],
            'comprension': row['comprension'],
            'atencion': row['atencion'],
            'actitud': row['actitud'],
            'estado_animo': row['estado_animo'],
            'contenido': row['contenido'],
        },
        'valoracion_directa': row['valoracion_directa'],
        'impresion_clinica': row['impresion_clinica'],
        'canal_sonoro': {
            'identificacion': row['identificacion_sonora'],
            'regulacion': row['regulacion_sonora'],
            'proyeccion': row['proyeccion_sonora'],
        },
        'notas_adicionales': row['notas_adicionales'],
        'seguimiento': row['seguimiento'],
        'fecha_creacion': row['fecha_creacion'],
        'audio_filename': row['audio_filename'],
        'audio_mime_type': row['audio_mime_type'],
    }

    return jsonify(informe), 200

@app.route('/api/informes-sesiones', methods=['POST'])
def create_informe_sesion():
    """Crea un nuevo informe de sesión y sincroniza diagnóstico/perfil del paciente"""
    data = request.json
    paciente_id = data.get('paciente_id')
    diagnostico = data.get('diagnostico')
    perfil = data.get('perfil')

    conn = get_db()
    c = conn.cursor()

    try:
        # Insertar informe
        c.execute('''INSERT INTO informes_sesiones (
            paciente_id, numero_sesion, fecha_sesion, estado, diagnostico, perfil,
            pregunta_1_contenido, pregunta_2_contenido, pregunta_3_contenido,
            pregunta_4_contenido, pregunta_5_contenido,
            lenguaje, comprension, atencion, actitud, estado_animo, contenido,
            impresion_clinica, identificacion_sonora, regulacion_sonora, proyeccion_sonora,
            notas_adicionales, seguimiento
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            paciente_id,
            data.get('numero_sesion'),
            data.get('fecha_sesion'),
            data.get('estado'),
            diagnostico,
            perfil,
            data.get('pregunta_1_contenido'),
            data.get('pregunta_2_contenido'),
            data.get('pregunta_3_contenido'),
            data.get('pregunta_4_contenido'),
            data.get('pregunta_5_contenido'),
            data.get('lenguaje'),
            data.get('comprension'),
            data.get('atencion'),
            data.get('actitud'),
            data.get('estado_animo'),
            data.get('contenido'),
            data.get('impresion_clinica'),
            data.get('identificacion_sonora'),
            data.get('regulacion_sonora'),
            data.get('proyeccion_sonora'),
            data.get('notas_adicionales'),
            data.get('seguimiento')
        ))

        # Sincronizar diagnóstico y perfil del paciente si han cambiado
        if diagnostico or perfil:
            update_query = 'UPDATE pacientes SET '
            update_values = []

            if diagnostico:
                update_query += 'diagnostico = ? '
                update_values.append(diagnostico)

            if perfil:
                if diagnostico:
                    update_query += ', perfil = ? '
                else:
                    update_query += 'perfil = ? '
                update_values.append(perfil)

            update_query += 'WHERE id = ?'
            update_values.append(paciente_id)

            c.execute(update_query, update_values)

        conn.commit()
        informe_id = c.lastrowid
        conn.close()

        return jsonify({
            'success': True,
            'informe_id': informe_id,
            'diagnostico_actualizado': diagnostico,
            'perfil_actualizado': perfil
        }), 201

    except Exception as e:
        conn.close()
        return jsonify({'success': False, 'error': str(e)}), 400

@app.route('/api/informes-sesiones/<int:informe_id>/campo', methods=['PATCH'])
def update_informe_campo(informe_id):
    """Actualiza un solo campo de un informe (edición inline)"""
    data = request.json
    campo = data.get('campo')
    valor = data.get('valor')

    # Whitelist de campos editables para seguridad
    CAMPOS_PERMITIDOS = {
        'pregunta_1_contenido', 'pregunta_2_contenido', 'pregunta_3_contenido',
        'pregunta_4_contenido', 'pregunta_5_contenido',
        'valoracion_directa', 'impresion_clinica',
        'lenguaje', 'comprension', 'atencion', 'actitud', 'estado_animo', 'contenido',
        'identificacion_sonora', 'regulacion_sonora', 'proyeccion_sonora',
        'notas_adicionales', 'seguimiento', 'diagnostico', 'perfil',
        'numero_sesion', 'fecha_sesion', 'estado'
    }
    if campo not in CAMPOS_PERMITIDOS:
        return jsonify({'success': False, 'error': 'Campo no permitido: ' + str(campo) + ''}), 400

    conn = get_db()
    c = conn.cursor()
    try:
        c.execute('UPDATE informes_sesiones SET ' + str(campo) + ' = ?, fecha_actualizacion = ? WHERE id = ?',
                  (valor, datetime.now().isoformat(), informe_id))
        conn.commit()
        conn.close()
        return jsonify({'success': True}), 200
    except Exception as e:
        conn.close()
        return jsonify({'success': False, 'error': str(e)}), 400

@app.route('/api/informes-sesiones/<int:informe_id>', methods=['PUT'])
def update_informe_sesion(informe_id):
    """Actualiza un informe de sesión existente (edición completa)"""
    data = request.json

    conn = get_db()
    c = conn.cursor()

    try:
        # Actualizar todos los campos del informe
        c.execute('''UPDATE informes_sesiones SET
            numero_sesion = ?,
            fecha_sesion = ?,
            estado = ?,
            diagnostico = ?,
            perfil = ?,
            pregunta_1_contenido = ?,
            pregunta_2_contenido = ?,
            pregunta_3_contenido = ?,
            pregunta_4_contenido = ?,
            pregunta_5_contenido = ?,
            lenguaje = ?,
            comprension = ?,
            atencion = ?,
            actitud = ?,
            estado_animo = ?,
            contenido = ?,
            impresion_clinica = ?,
            valoracion_directa = ?,
            identificacion_sonora = ?,
            regulacion_sonora = ?,
            proyeccion_sonora = ?,
            notas_adicionales = ?,
            seguimiento = ?,
            fecha_actualizacion = ?
        WHERE id = ?
        ''', (
            data.get('numero_sesion'),
            data.get('fecha_sesion'),
            data.get('estado'),
            data.get('diagnostico'),
            data.get('perfil'),
            data.get('pregunta_1_contenido'),
            data.get('pregunta_2_contenido'),
            data.get('pregunta_3_contenido'),
            data.get('pregunta_4_contenido'),
            data.get('pregunta_5_contenido'),
            data.get('lenguaje'),
            data.get('comprension'),
            data.get('atencion'),
            data.get('actitud'),
            data.get('estado_animo'),
            data.get('contenido'),
            data.get('impresion_clinica'),
            data.get('valoracion_directa'),
            data.get('identificacion_sonora'),
            data.get('regulacion_sonora'),
            data.get('proyeccion_sonora'),
            data.get('notas_adicionales'),
            data.get('seguimiento'),
            datetime.now().isoformat(),
            informe_id
        ))

        # Sincronizar diagnóstico y perfil del paciente si cambiaron
        diagnostico = data.get('diagnostico')
        perfil = data.get('perfil')

        if diagnostico or perfil:
            # Primero obtener el paciente_id del informe
            c.execute('SELECT paciente_id FROM informes_sesiones WHERE id = ?', (informe_id,))
            result = c.fetchone()
            if result:
                paciente_id = result['paciente_id']

                update_query = 'UPDATE pacientes SET '
                update_values = []

                if diagnostico:
                    update_query += 'diagnostico = ? '
                    update_values.append(diagnostico)

                if perfil:
                    if diagnostico:
                        update_query += ', perfil = ? '
                    else:
                        update_query += 'perfil = ? '
                    update_values.append(perfil)

                update_query += 'WHERE id = ?'
                update_values.append(paciente_id)

                c.execute(update_query, update_values)

        conn.commit()
        conn.close()

        return jsonify({
            'success': True,
            'informe_id': informe_id,
            'message': 'Informe actualizado correctamente'
        }), 200

    except Exception as e:
        conn.close()
        return jsonify({'success': False, 'error': str(e)}), 400

@app.route('/api/informes-sesiones/<int:informe_id>/audio', methods=['POST'])
def upload_audio_sesion(informe_id):
    """Sube un archivo de audio a un informe de sesión"""
    if 'audio' not in request.files:
        return jsonify({'success': False, 'error': 'No audio file provided'}), 400

    file = request.files['audio']
    if file.filename == '':
        return jsonify({'success': False, 'error': 'No file selected'}), 400

    # Validar que sea un archivo de audio
    allowed_audio = {'mp3', 'm4a', 'wav', 'ogg', 'webm', 'aac'}
    if '.' not in file.filename or file.filename.rsplit('.', 1)[1].lower() not in allowed_audio:
        return jsonify({'success': False, 'error': 'File type not allowed. Use: mp3, m4a, wav, ogg, webm, aac'}), 400

    try:
        # Leer el archivo como bytes
        audio_data = file.read()
        filename = secure_filename(file.filename)

        # Determinar mime type
        ext = filename.rsplit('.', 1)[1].lower()
        mime_types = {
            'mp3': 'audio/mpeg',
            'm4a': 'audio/mp4',
            'wav': 'audio/wav',
            'ogg': 'audio/ogg',
            'webm': 'audio/webm',
            'aac': 'audio/aac'
        }
        mime_type = mime_types.get(ext, 'audio/mpeg')

        # Convertir a base64
        audio_b64 = base64.b64encode(audio_data).decode('utf-8')

        # Guardar en BD
        conn = get_db()
        c = conn.cursor()

        c.execute('''UPDATE informes_sesiones
                     SET audio_filename = ?, audio_data = ?, audio_mime_type = ?
                     WHERE id = ?''',
                  (filename, audio_b64, mime_type, informe_id))

        conn.commit()
        conn.close()

        return jsonify({
            'success': True,
            'informe_id': informe_id,
            'filename': filename,
            'size': len(audio_data),
            'message': 'Audio "' + str(filename) + '" uploaded successfully'
        }), 201

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 400

@app.route('/api/informes-sesiones/<int:informe_id>/audio', methods=['GET'])
def get_audio_sesion(informe_id):
    """Devuelve el archivo de audio de un informe de sesión"""
    try:
        conn = get_db()
        c = conn.cursor()

        c.execute('SELECT audio_data, audio_filename, audio_mime_type FROM informes_sesiones WHERE id = ?', (informe_id,))
        result = c.fetchone()
        conn.close()

        if not result or not result['audio_data']:
            return jsonify({'error': 'No audio found'}), 404

        # Decodificar base64 a bytes
        audio_bytes = base64.b64decode(result['audio_data'])

        # Devolver como archivo binario
        from flask import Response
        return Response(
            audio_bytes,
            mimetype=result['audio_mime_type'] or 'audio/mp4',
            headers={
                'Content-Disposition': 'inline; filename="' + str(result["audio_filename"]) + '"'
            }
        )
    except Exception as e:
        return jsonify({'error': str(e)}), 400

# ==================== PROYECTOS ====================
@app.route('/api/proyectos', methods=['GET', 'POST'])
def proyectos():
    conn = get_db()
    c = conn.cursor()

    if request.method == 'GET':
        c.execute('SELECT * FROM proyectos ORDER BY nombre')
        rows = c.fetchall()
        conn.close()
        return jsonify([dict(row) for row in rows])

    elif request.method == 'POST':
        data = request.json
        c.execute('''INSERT INTO proyectos
            (nombre, categoria, estado, fecha_inicio, fecha_limite, persona_responsable, logo, descripcion, fecha_creacion)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)''',
            (data['nombre'], data.get('categoria'), data.get('estado', 'En Proceso'),
             data.get('fecha_inicio'), data.get('fecha_limite'),
             data.get('persona_responsable'), data.get('logo'), data.get('descripcion'),
             datetime.now().isoformat()))
        conn.commit()
        proyecto_id = c.lastrowid
        conn.close()
        return jsonify({'id': proyecto_id}), 201

@app.route('/api/proyectos/<int:id>', methods=['GET'])
def get_proyecto(id):
    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT * FROM proyectos WHERE id = ?', (id,))
    proyecto = c.fetchone()

    if proyecto:
        proyecto = dict(proyecto)
        # Obtener tareas del proyecto
        c.execute('SELECT * FROM tareas WHERE proyecto_id = ? ORDER BY fecha_hora', (id,))
        proyecto['tareas'] = [dict(row) for row in c.fetchall()]

    conn.close()
    return jsonify(proyecto) if proyecto else ('', 404)

# ==================== TAREAS ====================
@app.route('/api/tareas', methods=['GET', 'POST'])
def tareas():
    conn = get_db()
    c = conn.cursor()

    if request.method == 'GET':
        c.execute('SELECT * FROM tareas ORDER BY fecha_hora DESC')
        rows = c.fetchall()
        conn.close()
        return jsonify([dict(row) for row in rows])

    elif request.method == 'POST':
        data = request.json
        c.execute('''INSERT INTO tareas
            (titulo, descripcion, estado, categoria, fecha_inicio, fecha_hora, responsable, proyecto_id, prioridad)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)''',
            (data['titulo'], data.get('descripcion'), data.get('estado', 'En Espera'),
             data.get('categoria'), data.get('fecha_inicio'), data.get('fecha_hora'),
             data.get('responsable'), data.get('proyecto_id'), data.get('prioridad', 'Normal')))
        conn.commit()
        tarea_id = c.lastrowid
        conn.close()
        return jsonify({'id': tarea_id}), 201

# ==================== SESIONES ====================
@app.route('/api/sesiones', methods=['GET', 'POST'])
def sesiones():
    conn = get_db()
    c = conn.cursor()

    if request.method == 'GET':
        c.execute('SELECT * FROM sesiones ORDER BY fecha_creacion DESC')
        rows = c.fetchall()
        conn.close()
        return jsonify([dict(row) for row in rows])

    elif request.method == 'POST':
        data = request.json
        c.execute('''INSERT INTO sesiones
            (numero_sesion, paciente_id, tarea_id, sesion_anterior_id, estado, programada,
             diagnostico, perfil, tipo_sesion, duracion, tema, notas, notas_apple, fecha_creacion)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)''',
            (data.get('numero_sesion'), data['paciente_id'], data.get('tarea_id'),
             data.get('sesion_anterior_id'), data.get('estado', 'Planificada'),
             data.get('programada'), data.get('diagnostico'), data.get('perfil'),
             data.get('tipo_sesion'), data.get('duracion'), data.get('tema'),
             data.get('notas'), data.get('notas_apple'), datetime.now().isoformat()))
        conn.commit()
        sesion_id = c.lastrowid
        conn.close()
        return jsonify({'id': sesion_id}), 201

# ==================== SESIONES MUSICOTERAPIA ====================
@app.route('/api/sesiones-musicoterapia', methods=['GET'])
def sesiones_musicoterapia():
    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT * FROM sesiones_musicoterapia ORDER BY tipo, nombre')
    rows = c.fetchall()
    conn.close()
    return jsonify([dict(row) for row in rows])

@app.route('/api/sesiones-musicoterapia/<tipo>', methods=['GET'])
def sesiones_por_tipo(tipo):
    tipo_map = {
        'convencional': 'Convencional',
        'benenzon': 'Benenzon',
        'intervencion': 'Intervencion_Verbal'
    }
    tipo_bd = tipo_map.get(tipo.lower(), tipo)

    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT * FROM sesiones_musicoterapia WHERE tipo = ? ORDER BY nombre', (tipo_bd,))
    rows = c.fetchall()
    conn.close()
    return jsonify([dict(row) for row in rows])

@app.route('/api/sesiones-musicoterapia/detalle/<int:sesion_id>', methods=['GET'])
def sesion_detalle(sesion_id):
    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT * FROM sesiones_musicoterapia WHERE id = ?', (sesion_id,))
    row = c.fetchone()
    conn.close()

    if not row:
        return jsonify({'error': 'Sesión no encontrada'}), 404

    return jsonify(dict(row))

@app.route('/api/sesiones-musicoterapia/<int:sesion_id>', methods=['PUT'])
def actualizar_sesion(sesion_id):
    data = request.get_json()

    if not data or 'contenido' not in data:
        return jsonify({'error': 'Contenido no proporcionado'}), 400

    conn = get_db()
    c = conn.cursor()
    c.execute('UPDATE sesiones_musicoterapia SET contenido = ? WHERE id = ?',
             (data['contenido'], sesion_id))
    conn.commit()
    conn.close()

    return jsonify({'success': True, 'message': 'Sesión actualizada correctamente'})

# ==================== GUIONES ====================
@app.route('/api/guiones/<tipo>', methods=['GET'])
def generar_guion(tipo):
    guiones = {
        'benenzon': generar_guion_benenzon(),
        'terapia_individual': generar_guion_terapia(),
        'musicoterapia': generar_guion_musicoterapia(),
        'relajacion': generar_guion_relajacion()
    }
    return jsonify(guiones.get(tipo, {}))

def generar_guion_benenzon():
    return {
        'titulo': 'Sesión de Musicoterapia Benenzon',
        'estructura': [
            {'fase': 'Bienvenida y presentación', 'duracion': '5-10 min'},
            {'fase': 'Escucha de sonoridades', 'duracion': '15-20 min'},
            {'fase': 'Exploración sonora grupal', 'duracion': '15-20 min'},
            {'fase': 'Cierre y despedida', 'duracion': '5-10 min'}
        ],
        'observaciones': 'Registra respuestas individuales, movimiento, expresión emocional',
        'materiales': 'Instrumentos Orff, grabadora, espacio seguro'
    }

def generar_guion_terapia():
    return {
        'titulo': 'Sesión de Terapia Individual',
        'fases': [
            {'fase': 'Acogida', 'duracion': '5 min', 'puntos': ['Establecer rapport', 'Conocer estado del día']},
            {'fase': 'Trabajo del tema', 'duracion': '40 min', 'puntos': ['Explorar problemática', 'Identificar emociones', 'Trabajar recursos']},
            {'fase': 'Cierre', 'duracion': '5 min', 'puntos': ['Resumen', 'Tareas/compromisos']}
        ]
    }

def generar_guion_musicoterapia():
    return {
        'titulo': 'Sesión de Musicoterapia Convencional',
        'enfoques': {
            'autoestima': ['Canción sobre fortalezas personales', 'Movimiento expresivo', 'Creación musical compartida'],
            'ansiedad': ['Técnicas de respiración con música lenta', 'Progresiva musical', 'Relajación guiada'],
            'emociones': ['Expresión a través del movimiento', 'Improvisación instrumental', 'Vocalización emocional']
        }
    }

def generar_guion_relajacion():
    return {
        'titulo': 'Relajación Guiada Narrativa',
        'escenarios': {
            'playa': '''Cierra los ojos. Imagina una hermosa playa al atardecer. Siente la calidez del sol en tu piel, el suave sonido de las olas, la brisa marina. Camina lentamente por la arena. Con cada paso, tus hombros se relajan más. Busca una roca cómoda y siéntate. Observa cómo el horizonte se tiñe de naranjas y rosas. Eres libre, estás seguro, completamente en paz...''',
            'bosque': '''Imagina que entras en un bosque tranquilo. Rodeado de árboles altos y verdes. Escuchas el canto de los pájaros, el suave susurro de las hojas. El aire es fresco y puro. Con cada respiración, te sientes más conectado con la naturaleza. Encuentras un claro con luz dorada. Aquí todo es paz, seguridad y tranquilidad...'''
        },
        'duracion': '15-20 minutos',
        'elementos': 'Música ambiental suave, voz calmada, pausas respiratorias'
    }

@app.route('/')
def index():
    return send_from_directory('static', 'index.html')

if __name__ == '__main__':
    init_db()
    app.run(debug=True, port=3000)
