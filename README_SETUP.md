# Terapia-App - Setup Rápido

## 🔧 En tu Mac Mini (ya está hecho)

```bash
cd /Users/santiagomarreromontesdeoca/terapia-app
bash SETUP_GITHUB.sh
```

Sigue las instrucciones para crear el repositorio en GitHub.

---

## 💻 En tu Portátil (Mac)

### Paso 1: Clonar el proyecto
```bash
git clone https://github.com/TU_USUARIO/terapia-app.git
cd terapia-app
```

### Paso 2: Setup automático
```bash
bash SETUP_LAPTOP.sh
```

### Paso 3: Ejecutar la app
```bash
source venv/bin/activate
python3 app.py
```

Abre en el navegador: **http://localhost:3000**

---

## 📱 Lo que ya está hecho

✅ Gradiente animado que cubre toda la pantalla  
✅ Navegación con paneles completos (Pacientes, Proyectos, Tareas, etc.)  
✅ Integración con Notion  
✅ Base de datos SQLite  
✅ Lazy loading de pacientes  
✅ Diseño visual con colores brillantes y eléctricos  

---

## 🚀 Para actualizar desde otro Mac

1. Haces cambios en tu portátil
2. Haces commit: `git commit -m "tu mensaje"`
3. Haces push: `git push origin main`
4. En el otro Mac: `git pull origin main`

**NO vuelvas a preguntar setup. Ya está todo aquí.**
