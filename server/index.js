import express from 'express';
import cors from 'cors';
import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

const db = new sqlite3.Database(join(__dirname, 'terapia.db'), (err) => {
  if (err) console.error('DB error:', err);
  else console.log('DB connected');
});

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS pacientes (
    id INTEGER PRIMARY KEY,
    nombre TEXT NOT NULL,
    edad INTEGER,
    diagnostico TEXT,
    centro TEXT,
    contexto TEXT,
    nivel_cognitivo TEXT,
    contacto TEXT,
    fecha_ingreso TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS grupos (
    id INTEGER PRIMARY KEY,
    nombre TEXT NOT NULL,
    centro TEXT,
    nivel_cognitivo TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS sesiones (
    id INTEGER PRIMARY KEY,
    paciente_id INTEGER,
    grupo_id INTEGER,
    tipo TEXT,
    fecha TEXT,
    duracion INTEGER,
    contexto TEXT,
    tema TEXT,
    notas TEXT,
    estado TEXT,
    FOREIGN KEY(paciente_id) REFERENCES pacientes(id),
    FOREIGN KEY(grupo_id) REFERENCES grupos(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS tareas (
    id INTEGER PRIMARY KEY,
    titulo TEXT NOT NULL,
    descripcion TEXT,
    tipo TEXT,
    frecuencia TEXT,
    fecha_inicio TEXT,
    fecha_vencimiento TEXT,
    estado TEXT,
    prioridad TEXT
  )`);
});

app.get('/api/pacientes', (req, res) => {
  db.all('SELECT * FROM pacientes ORDER BY nombre', (err, rows) => {
    if (err) res.status(500).json({ error: err.message });
    else res.json(rows);
  });
});

app.post('/api/pacientes', (req, res) => {
  const { nombre, edad, diagnostico, centro, contexto, nivel_cognitivo, contacto } = req.body;
  db.run(
    'INSERT INTO pacientes (nombre, edad, diagnostico, centro, contexto, nivel_cognitivo, contacto, fecha_ingreso) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [nombre, edad, diagnostico, centro, contexto, nivel_cognitivo, contacto, new Date().toISOString()],
    function(err) {
      if (err) res.status(500).json({ error: err.message });
      else res.json({ id: this.lastID });
    }
  );
});

app.get('/api/sesiones', (req, res) => {
  db.all('SELECT * FROM sesiones ORDER BY fecha DESC', (err, rows) => {
    if (err) res.status(500).json({ error: err.message });
    else res.json(rows);
  });
});

app.post('/api/sesiones', (req, res) => {
  const { paciente_id, grupo_id, tipo, fecha, duracion, contexto, tema, notas } = req.body;
  db.run(
    'INSERT INTO sesiones (paciente_id, grupo_id, tipo, fecha, duracion, contexto, tema, notas, estado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [paciente_id, grupo_id, tipo, fecha, duracion, contexto, tema, notas, 'completada'],
    function(err) {
      if (err) res.status(500).json({ error: err.message });
      else res.json({ id: this.lastID });
    }
  );
});

app.get('/api/tareas', (req, res) => {
  db.all('SELECT * FROM tareas ORDER BY fecha_vencimiento', (err, rows) => {
    if (err) res.status(500).json({ error: err.message });
    else res.json(rows);
  });
});

app.post('/api/tareas', (req, res) => {
  const { titulo, descripcion, tipo, frecuencia, fecha_inicio, fecha_vencimiento, prioridad } = req.body;
  db.run(
    'INSERT INTO tareas (titulo, descripcion, tipo, frecuencia, fecha_inicio, fecha_vencimiento, estado, prioridad) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [titulo, descripcion, tipo, frecuencia, fecha_inicio, fecha_vencimiento, 'pendiente', prioridad],
    function(err) {
      if (err) res.status(500).json({ error: err.message });
      else res.json({ id: this.lastID });
    }
  );
});

app.listen(PORT, () => {
  console.log(`Servidor en http://localhost:${PORT}`);
});
