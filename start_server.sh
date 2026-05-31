#!/bin/bash
cd ~/terapia-app
source venv/bin/activate
nohup python3 app.py > ~/terapia-app/server.log 2>&1 &
echo $! > ~/terapia-app/server.pid
echo "✅ Servidor iniciado (PID: $(cat ~/terapia-app/server.pid))"
echo "📍 Accede a: http://localhost:3000"
echo "📋 Logs: tail -f ~/terapia-app/server.log"
