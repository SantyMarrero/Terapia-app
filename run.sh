#!/bin/bash

echo "🎵 TerapiaApp - Iniciando servidor..."
echo ""

# Instalar dependencias si no existen
if [ ! -d "venv" ]; then
    echo "📦 Creando entorno virtual..."
    python3 -m venv venv
    source venv/bin/activate
    echo "📥 Instalando dependencias..."
    pip install -r requirements.txt
else
    source venv/bin/activate
fi

echo "✅ Iniciando servidor Flask..."
echo "🌐 Accede a http://localhost:3000"
echo "📱 Para móvil en la red local: http://$(hostname -I | awk '{print $1}'):3000"
echo ""
echo "Presiona CTRL+C para detener"
echo ""

python3 app.py
