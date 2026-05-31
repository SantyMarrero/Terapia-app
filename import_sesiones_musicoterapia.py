#!/usr/bin/env python3
import sqlite3
import csv
from datetime import datetime

DB_PATH = 'terapia.db'

# Datos de las sesiones con categorización
sesiones_data = [
    ("El Viaje de la Pluma de Cristal", "Convencional"),
    ("🎨 PINTAR LA MÚSICA", "Convencional"),
    ("🌈 LA PIEL DEL SONIDO Y EL LIMITE VIBRATORIO (NO VERBAL)", "Benenzon"),
    ("🌈 SESIÓN: EL COSO ME MUEVE", "Benenzon"),
    ("🎭 EL GRAN CARNAVAL DE LOS SENTIDOS", "Convencional"),
    ("🎭 EL ESCENARIO ES TUYO", "Convencional"),
    ("🌟EL CORO QUE ENCENDIÓ LA NAVIDA", "Convencional"),
    ("NO VERBAL – La comunicación a través del ritmo", "Benenzon"),
    ("Sesión De Relajación", "Convencional"),
    ("Sesión Tu canción, tu recuerdo", "Convencional"),
    ("Sesión La Canción Interrumpida", "Convencional"),
    ("Sesión Frases De Cine y Series De Tv en Audio", "Convencional"),
    ("Elige Entre Dos Espacios (Tranquilo y Movido)", "Convencional"),
    ("SESION GRANJA ADISFUER (Con Dani)", "Convencional"),
    ("SESION GRANJA ADISFUER (Sin Dani)", "Convencional"),
    ("Concierto Piano Y Voz", "Convencional"),
    ("Pinto Lo Que Escucho", "Convencional"),
    ("Lo Comparto Por Que Lo Quiero", "Convencional"),
    ("Sesión Guiada De Relajación - El Tren de los Pensamientos Felices", "Convencional"),
    ("Un Viaje Con La Imaginación", "Convencional"),
    ("Sesión No Verbal: Tribu Sonora: El Ritual del Reencuentro", "Benenzon"),
    ("Sesión de Intervención Verbal - Conversación Guiada", "Intervencion_Verbal"),
    ("Sesión de Intervención Verbal - Expresión Emocional", "Intervencion_Verbal"),
    ("Sesión de Intervención Verbal - Narrativa Personal", "Intervencion_Verbal"),
    ("Sesión de Intervención Verbal - Diálogo Terapéutico", "Intervencion_Verbal"),
    ("Sesión de Intervención Verbal - Grupo de Palabra", "Intervencion_Verbal"),
    ("Sesión de Intervención Verbal - Canto y Palabra", "Intervencion_Verbal"),
    ("Sesión de Intervención Verbal - Musicoterapia Analítica", "Intervencion_Verbal"),
    ("Sesión de Intervención Verbal - Creación Colectiva", "Intervencion_Verbal"),
]

conn = sqlite3.connect(DB_PATH)
c = conn.cursor()

print("📥 Importando Sesiones de Musicoterapia...\n")

for nombre, tipo in sesiones_data:
    try:
        c.execute('''INSERT INTO sesiones_musicoterapia
            (nombre, tipo, fecha_creacion)
            VALUES (?, ?, ?)''',
            (nombre, tipo, datetime.now().isoformat()))
        print(f"✅ {nombre} ({tipo})")
    except sqlite3.IntegrityError:
        print(f"⚠️  {nombre} ya existe")

conn.commit()
conn.close()

print(f"\n✅ Importación completada")
