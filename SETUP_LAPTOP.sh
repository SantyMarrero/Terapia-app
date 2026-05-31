#!/bin/bash

echo "=== Configurando terapia-app en tu portátil ==="
echo ""

# Crear venv
echo "📦 Creando virtual environment..."
python3 -m venv venv
source venv/bin/activate

# Instalar dependencias
echo "📥 Instalando dependencias..."
pip install --upgrade pip
pip install flask requests python-dotenv

echo ""
echo "✅ LISTO!"
echo ""
echo "Para iniciar la app:"
echo "  1. source venv/bin/activate"
echo "  2. python3 app.py"
echo ""
echo "La app estará en: http://localhost:3000"
