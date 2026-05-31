#!/bin/bash
if [ -f ~/terapia-app/server.pid ]; then
    kill $(cat ~/terapia-app/server.pid)
    rm ~/terapia-app/server.pid
    echo "✅ Servidor detenido"
else
    pkill -f "python3 app.py"
    echo "✅ Servidor detenido"
fi
