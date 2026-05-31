#!/bin/bash
set -e

echo "🚀 Subiendo terapia-app a GitHub..."
echo ""

# Instalar Homebrew si no existe
if ! command -v brew &> /dev/null; then
    echo "📦 Instalando Homebrew..."
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
fi

# Instalar GitHub CLI si no existe
if ! command -v gh &> /dev/null; then
    echo "📦 Instalando GitHub CLI..."
    brew install gh
fi

# Autenticar con GitHub
echo "🔐 Autenticándote en GitHub..."
gh auth login --web --skip-ssh

# Crear el repositorio
echo "📝 Creando repositorio en GitHub..."
gh repo create terapia-app --public --source=. --remote=origin --push

echo ""
echo "✅ ¡LISTO!"
echo ""
echo "Tu proyecto está en GitHub:"
gh repo view --web
