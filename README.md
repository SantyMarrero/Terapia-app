# TerapiaApp - Gestión Integral de Sesiones Terapéuticas

App PWA (Progressive Web App) para gestionar sesiones terapéuticas, pacientes, tareas y generar guiones automáticos.

## Características

✅ **Gestión de Pacientes** - 3 contextos: Centro Pto, Centro G. Tarajal, ADISFUER (40 personas)
✅ **4 Tipos de Sesiones** - Benenzon grupal, Terapia individual, Musicoterapia convencional, Relajación guiada
✅ **Generador de Guiones** - Automático según tipo de sesión y objetivo
✅ **Calendario** - Visualizar sesiones programadas
✅ **Tareas Recurrentes** - Actividades y recordatorios
✅ **Modo Offline (PWA)** - Funciona sin internet, sincroniza cuando hay conexión
✅ **Responsive** - Desktop, tablet y móvil

## Instalación

### Requisitos
- Python 3.7+
- Navegador moderno (Chrome, Firefox, Safari, Edge)

### Pasos

1. **Instalar dependencias de Python:**
```bash
cd terapia-app
pip install -r requirements.txt
```

2. **Ejecutar el servidor:**
```bash
python app.py
```

3. **Acceder a la app:**
- Abre http://localhost:5000 en tu navegador

## Cómo Usar

### Dashboard
- Vista rápida de próximas sesiones y tareas pendientes

### Gestión de Pacientes
- Agrega pacientes con nombre, edad, diagnóstico, contexto
- Organizados por Centro Pto, Centro G. Tarajal, ADISFUER o Otra ubicación

### Crear Sesiones
Selecciona tipo:
- **Benenzon**: Sesiones grupales (hasta 10 personas, por nivel cognitivo)
- **Terapia Individual ADISFUER**: Sesiones 1-a-1 con generador de guiones
- **Musicoterapia Convencional**: Enfocada a objetivos (autoestima, ansiedad, etc.)
- **Relajación Guiada**: Historias narrativas inmersivas

### Calendario
- Visualiza sesiones por día
- Haz clic en un día para ver detalles

### Tareas
- Crea tareas recurrentes (diarias, semanales, mensuales)
- Establece prioridad y seguimiento

### Generador de Guiones
- Selecciona tipo de sesión
- Opcionalmente añade tema/objetivo
- Recibe guión estructurado listo para usar

## Importar Datos desde Notion

1. En Notion, exporta tus pacientes a CSV
2. En la app, entra en "Pacientes"
3. Usa el botón "Importar CSV" (próximamente)
4. Todos tus datos se cargarán

## Funciona sin Internet

La app es una **PWA (Progressive Web App)**:
- Instálala en tu móvil (añadir a pantalla de inicio)
- Funciona completamente offline
- Los cambios se sincronizan cuando recuperas conexión

## Estructura de Datos

```
Pacientes
├── ID
├── Nombre
├── Edad
├── Diagnóstico
├── Contexto (Centro Pto / Centro G. Tarajal / ADISFUER / Otra)
├── Nivel Cognitivo
├── Contacto
└── Fecha de ingreso

Sesiones
├── ID
├── Tipo (benenzon/terapia_individual/musicoterapia/relajacion)
├── Paciente ID
├── Grupo ID
├── Fecha
├── Duración
├── Tema
├── Notas
├── Guión
└── Estado

Tareas
├── ID
├── Título
├── Descripción
├── Tipo (personal/sesion/administración)
├── Frecuencia (única/diaria/semanal/mensual)
├── Fecha de vencimiento
├── Prioridad
└── Estado
```

## API Endpoints

```
GET/POST  /api/pacientes
GET/POST  /api/sesiones
GET/POST  /api/tareas
GET       /api/guiones/<tipo>
```

## Notas

- Base de datos SQLite (terapia.db)
- Datos almacenados localmente en el navegador (IndexedDB) para offline
- Interfaz responsive para móvil, tablet y desktop

## Soporte

Para agregar pacientes, sesiones o ajustar guiones, edita directamente en la app o contacta al desarrollador.
