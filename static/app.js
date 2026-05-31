console.log('🚀 app.js CARGADO v3.8');

const API = 'http://localhost:3000/api';
let pacientes = [];
let proyectos = [];
let tareas = [];
let sesiones = [];
let sectionCovers = {};

// ==================== DETAIL VIEW STATE ====================
let currentDetailView = null;     // "patient", "project", etc.
let currentDetailId = null;       // ID of currently viewed item
let navigationHistory = [];       // Historial de navegación
let currentPanel = 'inicio';      // Panel actual

// ==================== FILTROS DE PACIENTES ====================
let filtroActualCentro = 'todos';
let filtroActualLetra = 'todas';
let botonesYaCreadosPacientes = false; // Flag para evitar recrear botones
let pacientesMostrados = 20; // Cantidad inicial de pacientes a mostrar (lazy loading)

// ==================== CONTROL DE CARGA ====================
let datosYaCargados = false; // Flag para evitar cargar datos múltiples veces

// Función para mostrar/ocultar formulario de paciente
function toggleFormularioPaciente() {
    const form = document.getElementById('form-section-paciente');
    if (form) {
        if (form.style.display === 'none') {
            form.style.display = 'block';
            form.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
            form.style.display = 'none';
        }
    }
}

// Cargar covers de las secciones desde localStorage
function cargarCovers() {
    const sections = ['inicio', 'pacientes', 'proyectos', 'tareas', 'sesiones', 'guiones'];
    sections.forEach(section => {
        const cover = localStorage.getItem(`section-cover-${section}`);
        if (cover) {
            const img = document.getElementById(`${section}-image`);
            const header = document.getElementById(`${section}-header`);
            if (img) {
                img.src = cover;
                img.style.display = 'block';
            }
        }
    });
}

// Cargar todos los datos
async function cargarDatos() {
    // Evitar cargar datos múltiples veces
    if (datosYaCargados) {
        console.warn('⚠️ cargarDatos() ya fue llamado, ignorando llamada duplicada');
        return;
    }

    datosYaCargados = true;
    console.log('🚀 Iniciando carga de datos...');

    const [pac, proy, tar, ses] = await Promise.all([
        fetch(`${API}/pacientes`).then(r => r.json()).catch(() => []),
        fetch(`${API}/proyectos`).then(r => r.json()).catch(() => []),
        fetch(`${API}/tareas`).then(r => r.json()).catch(() => []),
        fetch(`${API}/sesiones`).then(r => r.json()).catch(() => [])
    ]);

    pacientes = pac;
    proyectos = proy;
    tareas = tar;
    sesiones = ses;

    console.log('✅ Datos cargados:', {pacientes: pacientes.length, proyectos: proyectos.length, tareas: tareas.length, sesiones: sesiones.length});
    console.log('🔄 Llamando a renderizarTodo()...');
    renderizarTodo();
}

// ==================== DASHBOARD ====================
function renderDashboard() {
    // Pacientes - Por privacidad, no se muestran en el dashboard
    document.getElementById('dashboard-pacientes').innerHTML = `
        <div style="text-align: center; padding: 20px;">
            <p style="color: #666; margin-bottom: 15px;">Accede a la sección de Pacientes para ver el listado completo</p>
            <div style="display: flex; gap: 10px; justify-content: center;">
                <button onclick="navigateTo('pacientes')" style="padding: 10px 20px; background: #667eea; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: bold;">👥 Ir a Pacientes</button>
                <button onclick="navigateTo('pacientes'); setTimeout(() => toggleFormularioPaciente(), 300)" style="padding: 10px 20px; background: #28a745; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: bold;">➕ Agregar Paciente</button>
            </div>
        </div>
    `;

    // Tareas próximas
    const tareasProximas = tareas
        .filter(t => t.estado !== 'Completado')
        .sort((a, b) => new Date(a.fecha_hora || a.fecha_inicio) - new Date(b.fecha_hora || b.fecha_inicio))
        .slice(0, 3);

    document.getElementById('dashboard-tareas').innerHTML = tareasProximas.map(t => `
        <div class="card">
            <strong>${t.titulo}</strong>
            <p>📅 ${t.fecha_hora || t.fecha_inicio}</p>
            <span class="status-badge status-${t.estado.toLowerCase().replace(' ', '-')}">${t.estado}</span>
        </div>
    `).join('') || '<div class="empty-state">Sin tareas próximas</div>';

    // Sesiones esta semana
    const ahora = new Date();
    const semana = new Date(ahora.getTime() + 7 * 24 * 60 * 60 * 1000);
    const sesionesSemana = sesiones.filter(s => {
        const fecha = new Date(s.programada || s.fecha_creacion);
        return fecha >= ahora && fecha <= semana;
    }).slice(0, 3);

    document.getElementById('dashboard-sesiones').innerHTML = sesionesSemana.map(s => {
        const pac = pacientes.find(p => p.id === s.paciente_id);
        return `
            <div class="card">
                <strong>${pac?.nombre || 'Sin paciente'}</strong>
                <p>🎵 ${s.tipo_sesion || '-'}</p>
                <p>📅 ${s.programada || '-'}</p>
            </div>
        `;
    }).join('') || '<div class="empty-state">Sin sesiones esta semana</div>';

    // Proyectos activos
    const proyActivos = proyectos.filter(p => p.estado !== 'Completado').slice(0, 3);
    document.getElementById('dashboard-proyectos').innerHTML = proyActivos.map(p => `
        <div class="card">
            <strong>${p.nombre}</strong>
            <p>📌 ${p.categoria || '-'}</p>
            <span class="status-badge status-${p.estado.toLowerCase().replace(' ', '-')}">${p.estado}</span>
        </div>
    `).join('') || '<div class="empty-state">Sin proyectos activos</div>';
}

// ==================== PACIENTES ====================
function renderPacientes() {
    // Crear botones solo la primera vez (para optimizar)
    if (!botonesYaCreadosPacientes) {
        crearBotonesCentros();
        crearBotonesAbecedario();
        botonesYaCreadosPacientes = true;
    }

    // Filtrar pacientes según los filtros activos
    let pacientesFiltrados = pacientes;

    // Filtrar por centro
    if (filtroActualCentro !== 'todos') {
        pacientesFiltrados = pacientesFiltrados.filter(p => {
            const centro = p.centro || '';

            if (filtroActualCentro === 'Centro Pto') {
                // Buscar tanto "Centro Pto" como "Puerto"
                return centro === 'Centro Pto' || centro === 'Puerto' || centro.includes('Puerto');
            } else if (filtroActualCentro === 'Gran Tarajal') {
                // Buscar "Gran Tarajal"
                return centro === 'Gran Tarajal' || centro.includes('Tarajal');
            } else if (filtroActualCentro === 'Adisfuer') {
                // Buscar "Adisfuer"
                return centro === 'Adisfuer';
            }
            return true;
        });
    }

    // Filtrar por letra
    if (filtroActualLetra !== 'todas') {
        pacientesFiltrados = pacientesFiltrados.filter(p =>
            p.nombre.charAt(0).toUpperCase() === filtroActualLetra
        );
    }

    // Renderizar pacientes filtrados con lazy loading
    const listaContainer = document.getElementById('lista-pacientes');
    if (pacientesFiltrados.length === 0) {
        listaContainer.innerHTML = '<div class="empty-state" style="grid-column: 1/-1; text-align: center;">Sin pacientes</div>';
    } else {
        // Mostrar solo los primeros pacientesMostrados
        let html = '';
        for (let i = 0; i < Math.min(pacientesMostrados, pacientesFiltrados.length); i++) {
            const p = pacientesFiltrados[i];
            const fotoHtml = p.foto
                ? `<img src="${p.foto}" alt="${p.nombre}">`
                : '<div style="width:100%; height:200px; background: #f0f0f0; display: flex; align-items: center; justify-content: center; color: #999; font-size: 12px;">Sin foto</div>';
            html += `
                <div class="card" onclick="openPatientDetail(${p.id})" style="cursor: pointer;">
                    ${fotoHtml}
                    <strong>${p.nombre}</strong>
                    <p>🏥 ${p.diagnostico || '-'}</p>
                    <p>📍 ${p.centro || '-'}</p>
                    <span class="status-badge status-${p.estado.toLowerCase()}">${p.estado}</span>
                </div>
            `;
        }

        // Si hay más pacientes, agregar botón "Cargar más"
        if (pacientesFiltrados.length > pacientesMostrados) {
            html += `<div style="grid-column: 1/-1; text-align: center; padding: 20px;">
                <button onclick="cargarMasPacientes()" style="padding: 12px 30px; background: #667eea; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 16px;">📥 Cargar más pacientes</button>
            </div>`;
        }
        listaContainer.innerHTML = html;
    }

    // Actualizar select de pacientes
    const sel = document.getElementById('ses-paciente');
    if (sel) {
        sel.innerHTML = '<option value="">Paciente</option>' +
            pacientes.map(p => `<option value="${p.id}">${p.nombre}</option>`).join('');
    }
}

// Función para filtrar por centro
function filtrarPacientesPorCentro(centro) {
    filtroActualCentro = centro;
    filtroActualLetra = 'todas'; // Resetear filtro de letra
    pacientesMostrados = 20; // Resetear lazy loading

    // Actualizar botones activos
    const botones = document.querySelectorAll('#centros-container .filter-btn');
    botones.forEach(btn => {
        btn.style.background = '#e0e0e0';
        btn.style.color = '#333';
        btn.classList.remove('filter-active');
    });
    event.target.style.background = '#667eea';
    event.target.style.color = 'white';
    event.target.classList.add('filter-active');

    // Resetear botones de letra
    document.querySelectorAll('.filter-letter').forEach(btn => btn.classList.remove('filter-letter-active'));
    document.querySelectorAll('.filter-letter').forEach(btn => {
        if (btn.textContent === 'Todas') btn.classList.add('filter-letter-active');
    });

    renderPacientes();
}

// Función para filtrar por letra
function filtrarPacientesPorLetra(letra) {
    filtroActualLetra = letra;
    pacientesMostrados = 20; // Resetear lazy loading

    // Actualizar botones activos
    document.querySelectorAll('.filter-letter').forEach(btn => btn.classList.remove('filter-letter-active'));
    event.target.classList.add('filter-letter-active');

    renderPacientes();
}

// Función para crear botones del abecedario
function crearBotonesAbecedario() {
    const container = document.getElementById('alphabet-buttons');
    if (!container) return;

    const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    container.innerHTML = letras.map(letra =>
        `<button class="filter-letter" onclick="filtrarPacientesPorLetra('${letra}')" style="padding: 6px 10px; background: #e0e0e0; color: #333; border: none; border-radius: 4px; cursor: pointer; font-weight: bold; min-width: 35px;">${letra}</button>`
    ).join('');
}

// Función para crear botones de centros con contadores
function crearBotonesCentros() {
    const container = document.getElementById('centros-container');
    if (!container) return;

    // Contar pacientes por centro
    const contadores = {
        'Centro Pto': pacientes.filter(p => p.centro === 'Centro Pto' || p.centro === 'Puerto').length,
        'Gran Tarajal': pacientes.filter(p => p.centro === 'Gran Tarajal').length,
        'Adisfuer': pacientes.filter(p => p.centro === 'Adisfuer').length
    };

    const totalPacientes = pacientes.length;

    const html = `
        <button class="filter-btn filter-active" onclick="filtrarPacientesPorCentro('todos')" style="padding: 8px 16px; background: #667eea; color: white; border: none; border-radius: 20px; cursor: pointer; font-weight: bold;">Todos (${totalPacientes})</button>
        <button class="filter-btn" onclick="filtrarPacientesPorCentro('Centro Pto')" style="padding: 8px 16px; background: #e0e0e0; color: #333; border: none; border-radius: 20px; cursor: pointer; font-weight: bold;">🏥 Centro Ocupacional Pto. <span style="background: #667eea; color: white; padding: 2px 8px; border-radius: 12px; font-size: 12px; margin-left: 5px;">${contadores['Centro Pto']}</span></button>
        <button class="filter-btn" onclick="filtrarPacientesPorCentro('Gran Tarajal')" style="padding: 8px 16px; background: #e0e0e0; color: #333; border: none; border-radius: 20px; cursor: pointer; font-weight: bold;">🏥 Centro Ocupacional Gran Tarajal <span style="background: #667eea; color: white; padding: 2px 8px; border-radius: 12px; font-size: 12px; margin-left: 5px;">${contadores['Gran Tarajal']}</span></button>
        <button class="filter-btn" onclick="filtrarPacientesPorCentro('Adisfuer')" style="padding: 8px 16px; background: #e0e0e0; color: #333; border: none; border-radius: 20px; cursor: pointer; font-weight: bold;">🏥 Adisfuer <span style="background: #667eea; color: white; padding: 2px 8px; border-radius: 12px; font-size: 12px; margin-left: 5px;">${contadores['Adisfuer']}</span></button>
    `;

    container.innerHTML = html;
}

// Función para cargar más pacientes (lazy loading)
function cargarMasPacientes() {
    pacientesMostrados += 20;
    renderPacientes();
}

// ==================== DETAIL VIEW NAVIGATION ====================

// Control para evitar navegación demasiado frecuente
let lastNavigationTime = 0;
let lastNavigationPanel = null;

// Función genérica para navegar a una vista
function navigateTo(panelId, renderFunction = null, data = null) {
    // SCROLL HACIA ARRIBA INMEDIATAMENTE
    window.scrollTo(0, 0);
    document.body.style.overflow = 'auto';

    const now = Date.now();
    const timeSinceLastNav = now - lastNavigationTime;

    // Prevenir navegación si es el mismo panel en menos de 100ms o si se navega muy frecuentemente
    if (currentPanel === panelId && timeSinceLastNav < 100) {
        console.warn(`⚠️ Ignorando navegación duplicada a ${panelId} (${timeSinceLastNav}ms después de la última navegación)`);
        return;
    }

    if (timeSinceLastNav < 50) {
        console.warn(`⚠️ Navegación muy frecuente detectada (${timeSinceLastNav}ms). Stack:`, new Error().stack.split('\n').slice(1, 3).join('\n'));
    }

    lastNavigationTime = now;
    lastNavigationPanel = panelId;

    console.log(`🔀 navigateTo() llamado con panelId: ${panelId} (${timeSinceLastNav}ms desde última nav)`);

    // Guardar el panel actual en el historial
    if (currentPanel !== panelId) {
        navigationHistory.push({
            panel: currentPanel,
            renderFunction: null,
            data: null
        });
    }

    // Actualizar panel actual
    currentPanel = panelId;

    // Ocultar todos los paneles
    document.querySelectorAll('.panel').forEach(p => {
        p.classList.remove('active-panel');
        p.style.display = 'none';
    });

    // Mostrar el nuevo panel
    const panel = document.getElementById(panelId);
    if (panel) {
        panel.classList.add('active-panel');
        panel.style.display = 'block';

        // IMPORTANTE: Ocultar el container si no es INICIO
        const container = document.querySelector('.container');
        if (panelId !== 'inicio' && container) {
            container.style.display = 'none';
        } else if (panelId === 'inicio' && container) {
            container.style.display = 'flex';
        }

        // Renderizar si se proporciona función
        if (renderFunction) {
            try {
                if (data) {
                    renderFunction(data);
                } else {
                    renderFunction();
                }
                console.log(`✅ Renderizado ${panelId}`);
            } catch (e) {
                console.error(`❌ Error renderizando ${panelId}:`, e);
            }
        }

        // Actualizar estado de nav cards si es un panel principal
        const mainPanels = ['inicio', 'pacientes', 'proyectos', 'tareas', 'sesiones', 'guiones'];
        if (mainPanels.includes(panelId)) {
            document.querySelectorAll('.nav-card').forEach(c => c.classList.remove('active'));
            document.querySelector(`[data-panel="${panelId}"]`)?.classList.add('active');
        }
    }
}

// Función genérica para volver atrás
function goBack() {
    if (navigationHistory.length > 0) {
        const previous = navigationHistory.pop();
        currentPanel = previous.panel;

        // Ocultar todos los paneles
        document.querySelectorAll('.panel').forEach(p => {
            p.classList.remove('active-panel');
            p.style.display = 'none';
        });

        // Mostrar panel anterior
        const panel = document.getElementById(previous.panel);
        if (panel) {
            panel.classList.add('active-panel');
            panel.style.display = 'block';

            // IMPORTANTE: Ocultar el container si no es INICIO
            const container = document.querySelector('.container');
            if (previous.panel !== 'inicio' && container) {
                container.style.display = 'none';
            } else if (previous.panel === 'inicio' && container) {
                container.style.display = 'flex';
            }

            // Re-renderizar si es necesario
            if (previous.renderFunction && previous.data) {
                previous.renderFunction(previous.data);
            }

            // Actualizar nav cards
            const mainPanels = ['inicio', 'pacientes', 'proyectos', 'tareas', 'sesiones', 'guiones'];
            if (mainPanels.includes(previous.panel)) {
                document.querySelectorAll('.nav-card').forEach(c => c.classList.remove('active'));
                document.querySelector(`[data-panel="${previous.panel}"]`)?.classList.add('active');
            }
        }
    }
}

// Wrappers específicos para mantener compatibilidad
function openPatientDetail(patientId) {
    navigateTo('patient-detail', renderPatientDetail, patientId);
}

function openSessionDetail(sessionId) {
    navigateTo('session-detail', renderSessionDetail, sessionId);
}

function backToPatientsList() {
    goBack();
}

function backToPatientDetail() {
    goBack();
}

// ==================== PATIENT DETAIL RENDER ====================

async function renderPatientDetail(patientId) {
    // Fetch detailed patient data with sesiones and informes
    const response = await fetch(`${API}/pacientes/${patientId}`)
        .then(r => r.json())
        .catch(() => null);

    if (!response) {
        document.getElementById('patient-detail').innerHTML =
            '<div class="empty-state">Error al cargar el paciente</div>';
        return;
    }

    const paciente = response;
    currentDetailId = patientId; // Guardar ID del paciente actual

    // Render patient profile card
    const fotoHtml = paciente.foto
        ? `<img src="${paciente.foto}" class="detail-photo" alt="${paciente.nombre}">`
        : '<div style="width: 100%; height: 150px; background: #f0f0f0; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #999;">Sin foto</div>';

    const profileHtml = `
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px;">
            <div class="detail-header" style="flex: 1;">
                ${fotoHtml}
                <div class="detail-info">
                    <h3>${paciente.nombre}</h3>
                    <p><strong>Edad:</strong> ${paciente.edad || '-'} años</p>
                    <p><strong>Diagnóstico:</strong> ${paciente.diagnostico || '-'}</p>
                    <p><strong>Perfil clínico:</strong> ${paciente.perfil || '-'}</p>
                    <p><strong>Centro:</strong> ${paciente.centro || '-'}</p>
                    <p><strong>Fecha de ingreso:</strong> ${paciente.fecha_ingreso ? new Date(paciente.fecha_ingreso).toLocaleDateString() : '-'}</p>
                    <div class="detail-badges">
                        <span class="status-badge status-${paciente.estado.toLowerCase()}">
                            ${paciente.estado}
                        </span>
                    </div>
                </div>
            </div>
            <button onclick="editPatient(${patientId})" style="padding: 10px 20px; background: #667eea; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; margin-left: 20px; white-space: nowrap;">✏️ Editar</button>
        </div>
        ${paciente.notas ? `<div style="margin-top: 15px; padding: 15px; background: #f8f9fb; border-radius: 8px; border-left: 4px solid #667eea;">
            <strong>Notas clínicas:</strong>
            <p style="margin-top: 8px; color: #666; white-space: pre-wrap;">${paciente.notas}</p>
        </div>` : ''}
    `;

    document.getElementById('patient-profile-section').innerHTML = profileHtml;

    // Update page title
    document.getElementById('patient-detail-title').innerHTML = `👤 ${paciente.nombre}`;

    // Render sessions
    renderPatientSessionsList(paciente.sesiones || []);

    // Render reports
    renderPatientReportsList(paciente.informes || []);

    // Render projects (filtered from global proyectos array)
    renderPatientProjectsList(paciente.id);

    // Load musical assessment form
    cargarFichaMusical(paciente.id);
}

function renderPatientSessionsList(patientSesiones) {
    const html = patientSesiones.length > 0
        ? patientSesiones.map(sesion => `
            <div class="session-card" onclick="openSessionDetail(${sesion.id})">
                <div class="session-card-title">
                    #${sesion.numero_sesion || sesion.id} - ${sesion.tipo_sesion || 'Sesión'}
                </div>
                <div class="session-card-meta">
                    <span>📅 ${sesion.programada || sesion.fecha_creacion || '-'}</span>
                    <span>⏱️ ${sesion.duracion || '-'} min</span>
                    <span>🧠 ${sesion.diagnostico || '-'}</span>
                    <span class="status-badge status-${sesion.estado.toLowerCase().replace(' ', '-')}">
                        ${sesion.estado}
                    </span>
                </div>
                ${sesion.tema ? `<p style="font-size: 12px; color: #666; margin-top: 8px;">📌 Tema: ${sesion.tema}</p>` : ''}
            </div>
        `).join('')
        : '<div class="empty-state">Sin sesiones registradas</div>';

    document.getElementById('patient-sessions-list').innerHTML = html;
}

function renderPatientReportsList(patientReportes) {
    const html = patientReportes.length > 0
        ? patientReportes.map(informe => `
            <div class="card">
                <strong>${informe.titulo || 'Informe sin título'}</strong>
                <p>📅 ${informe.fecha_creacion ? new Date(informe.fecha_creacion).toLocaleDateString() : '-'}</p>
                <p>🏢 ${informe.centro || '-'}</p>
                ${informe.contenido ? `<p style="margin-top: 10px; color: #666; font-size: 13px; white-space: pre-wrap;">
                    ${informe.contenido.substring(0, 150)}${informe.contenido.length > 150 ? '...' : ''}
                </p>` : ''}
            </div>
        `).join('')
        : '<div class="empty-state">Sin informes registrados</div>';

    document.getElementById('patient-reports-list').innerHTML = html;
}

function renderPatientProjectsList(patientId) {
    // Get all active projects (placeholder - future: add paciente_id field to proyectos table)
    const activos = proyectos.filter(p => p.estado !== 'Completado').slice(0, 5);

    const html = activos.length > 0
        ? activos.map(p => `
            <div class="card">
                <strong>${p.nombre}</strong>
                <p>📌 ${p.categoria || '-'}</p>
                <p>📅 ${p.fecha_inicio || '-'} → ${p.fecha_limite || '-'}</p>
                <p>👤 ${p.persona_responsable || '-'}</p>
                <span class="status-badge status-${p.estado.toLowerCase().replace(' ', '-')}">
                    ${p.estado}
                </span>
            </div>
        `).join('')
        : '<div class="empty-state">Sin proyectos activos</div>';

    document.getElementById('patient-projects-list').innerHTML = html;
}

// ==================== SESSION DETAIL RENDER ====================

function renderSessionDetail(sessionId) {
    const sesion = sesiones.find(s => s.id === sessionId);
    const paciente = pacientes.find(p => p.id === sesion?.paciente_id);
    const tarea = tareas.find(t => t.id === sesion?.tarea_id);

    if (!sesion) {
        document.getElementById('session-detail-content').innerHTML =
            '<div class="empty-state">Sesión no encontrada</div>';
        return;
    }

    const html = `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 20px;">
            <div>
                <p><strong>👤 Paciente:</strong></p>
                <p>${paciente?.nombre || 'Sin paciente'}</p>
            </div>
            <div>
                <p><strong>🎵 Tipo de sesión:</strong></p>
                <p>${sesion.tipo_sesion || '-'}</p>
            </div>
            <div>
                <p><strong>📅 Programada:</strong></p>
                <p>${sesion.programada || sesion.fecha_creacion || '-'}</p>
            </div>
            <div>
                <p><strong>⏱️ Duración:</strong></p>
                <p>${sesion.duracion || '-'} minutos</p>
            </div>
            <div>
                <p><strong>🧠 Diagnóstico:</strong></p>
                <p>${sesion.diagnostico || '-'}</p>
            </div>
            <div>
                <p><strong>📌 Tema:</strong></p>
                <p>${sesion.tema || '-'}</p>
            </div>
        </div>

        ${sesion.notas ? `<div style="margin: 15px 0; padding: 15px; background: #f8f9fb; border-radius: 8px; border-left: 4px solid #667eea;">
            <strong>Notas de la sesión:</strong>
            <p style="margin-top: 8px; color: #666; white-space: pre-wrap;">${sesion.notas}</p>
        </div>` : ''}

        ${tarea ? `<div style="margin: 15px 0; padding: 15px; background: #f8f9fb; border-radius: 8px;">
            <strong>✅ Tarea asociada:</strong>
            <p>${tarea.titulo}</p>
        </div>` : ''}

        <div style="margin-top: 20px;">
            <span class="status-badge status-${sesion.estado.toLowerCase().replace(' ', '-')}">
                ${sesion.estado}
            </span>
        </div>
    `;

    document.getElementById('session-detail-content').innerHTML = html;
    document.getElementById('session-detail-title').innerHTML =
        `🎵 Sesión #${sesion.numero_sesion || sesion.id}`;
}

// ==================== EDICIÓN DE PACIENTES ====================

let editingPatientId = null;

function editPatient(patientId) {
    const paciente = pacientes.find(p => p.id === patientId);
    if (!paciente) return;

    editingPatientId = patientId;

    const fotoPreview = paciente.foto
        ? `<img src="${paciente.foto}" style="max-width: 150px; border-radius: 8px; margin-top: 10px;">`
        : '<p style="color: #999;">Sin foto</p>';

    const editForm = `
        <div style="padding: 20px; background: white; border-radius: 8px; border: 2px solid #667eea;">
            <h3 style="margin-top: 0;">✏️ Editar Paciente</h3>

            <div style="margin-bottom: 20px;">
                <label style="display: block; font-weight: bold; margin-bottom: 5px;">Nombre:</label>
                <input type="text" id="edit-nombre" value="${paciente.nombre || ''}"
                    style="width: 100%; padding: 10px; border: 1px solid #ddd; border-radius: 4px;">
            </div>

            <div style="margin-bottom: 20px;">
                <label style="display: block; font-weight: bold; margin-bottom: 5px;">Edad:</label>
                <input type="number" id="edit-edad" value="${paciente.edad || ''}"
                    style="width: 100%; padding: 10px; border: 1px solid #ddd; border-radius: 4px;">
            </div>

            <div style="margin-bottom: 20px;">
                <label style="display: block; font-weight: bold; margin-bottom: 5px;">Diagnóstico:</label>
                <input type="text" id="edit-diagnostico" value="${paciente.diagnostico || ''}"
                    style="width: 100%; padding: 10px; border: 1px solid #ddd; border-radius: 4px;">
            </div>

            <div style="margin-bottom: 20px;">
                <label style="display: block; font-weight: bold; margin-bottom: 5px;">Perfil Clínico:</label>
                <input type="text" id="edit-perfil" value="${paciente.perfil || ''}"
                    style="width: 100%; padding: 10px; border: 1px solid #ddd; border-radius: 4px;">
            </div>

            <div style="margin-bottom: 20px;">
                <label style="display: block; font-weight: bold; margin-bottom: 5px;">Centro:</label>
                <input type="text" id="edit-centro" value="${paciente.centro || ''}"
                    style="width: 100%; padding: 10px; border: 1px solid #ddd; border-radius: 4px;">
            </div>

            <div style="margin-bottom: 20px;">
                <label style="display: block; font-weight: bold; margin-bottom: 5px;">Estado:</label>
                <select id="edit-estado" style="width: 100%; padding: 10px; border: 1px solid #ddd; border-radius: 4px;">
                    <option value="Activo" ${paciente.estado === 'Activo' ? 'selected' : ''}>Activo</option>
                    <option value="Inactivo" ${paciente.estado === 'Inactivo' ? 'selected' : ''}>Inactivo</option>
                    <option value="Vacaciones" ${paciente.estado === 'Vacaciones' ? 'selected' : ''}>Vacaciones</option>
                </select>
            </div>

            <div style="margin-bottom: 20px;">
                <label style="display: block; font-weight: bold; margin-bottom: 5px;">Notas Clínicas:</label>
                <textarea id="edit-notas" style="width: 100%; padding: 10px; border: 1px solid #ddd; border-radius: 4px; min-height: 100px;">${paciente.notas || ''}</textarea>
            </div>

            <div style="margin-bottom: 20px;">
                <label style="display: block; font-weight: bold; margin-bottom: 5px;">📸 Foto:</label>
                <input type="file" id="edit-foto" accept="image/*" style="margin-bottom: 10px;">
                <div id="foto-preview">${fotoPreview}</div>
            </div>

            <div style="display: flex; gap: 10px;">
                <button onclick="savePatient()" style="flex: 1; padding: 10px; background: #667eea; color: white; border: none; border-radius: 4px; cursor: pointer; font-weight: bold;">💾 Guardar</button>
                <button onclick="cancelEdit()" style="flex: 1; padding: 10px; background: #ccc; color: black; border: none; border-radius: 4px; cursor: pointer; font-weight: bold;">❌ Cancelar</button>
            </div>
        </div>
    `;

    document.getElementById('patient-profile-section').innerHTML = editForm;

    // Agregar preview de foto
    document.getElementById('edit-foto').addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = function(event) {
                document.getElementById('foto-preview').innerHTML =
                    `<img src="${event.target.result}" style="max-width: 150px; border-radius: 8px; margin-top: 10px;">`;
            };
            reader.readAsDataURL(file);
        }
    });
}

function cancelEdit() {
    editingPatientId = null;
    const paciente = pacientes.find(p => p.id === currentDetailId);
    if (paciente) {
        renderPatientDetail(currentDetailId);
    }
}

async function savePatient() {
    const pacienteId = editingPatientId;
    const nombre = document.getElementById('edit-nombre').value;
    const edad = document.getElementById('edit-edad').value;
    const diagnostico = document.getElementById('edit-diagnostico').value;
    const perfil = document.getElementById('edit-perfil').value;
    const centro = document.getElementById('edit-centro').value;
    const estado = document.getElementById('edit-estado').value;
    const notas = document.getElementById('edit-notas').value;
    const fotoInput = document.getElementById('edit-foto');

    if (!nombre.trim()) {
        alert('El nombre es requerido');
        return;
    }

    let foto = pacientes.find(p => p.id === pacienteId).foto;

    // Si hay foto nueva, convertirla a base64
    if (fotoInput.files.length > 0) {
        const file = fotoInput.files[0];
        foto = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.readAsDataURL(file);
        });
    }

    try {
        const response = await fetch(`${API}/pacientes/${pacienteId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                nombre,
                edad: edad ? parseInt(edad) : null,
                diagnostico,
                perfil,
                centro,
                estado,
                notas,
                foto
            })
        });

        if (response.ok) {
            alert('✅ Paciente actualizado correctamente');
            editingPatientId = null;
            // Recargar datos
            const pacienteActualizado = await fetch(`${API}/pacientes/${pacienteId}`).then(r => r.json());
            const idx = pacientes.findIndex(p => p.id === pacienteId);
            if (idx >= 0) {
                pacientes[idx] = pacienteActualizado;
            }
            renderPatientDetail(pacienteId);
        } else {
            alert('❌ Error al guardar');
        }
    } catch (e) {
        console.error('Error:', e);
        alert('❌ Error al guardar: ' + e.message);
    }
}

// ==================== PROYECTOS ====================
function renderProyectos() {
    document.getElementById('lista-proyectos').innerHTML = proyectos.map(p => {
        const tareasProyecto = tareas.filter(t => t.proyecto_id === p.id);
        const tareasCompletadas = tareasProyecto.filter(t => t.estado === 'Completado').length;
        const logoHtml = p.logo ? `<img src="${p.logo}" class="project-logo" alt="${p.nombre}">` : '';
        return `
            <div class="card project-card">
                ${logoHtml}
                <strong>${p.nombre}</strong>
                <p>📌 ${p.categoria || '-'}</p>
                <p>📅 ${p.fecha_inicio || '-'} → ${p.fecha_limite || '-'}</p>
                <p>👤 ${p.persona_responsable || '-'}</p>
                <p>✅ ${tareasCompletadas}/${tareasProyecto.length} tareas completadas</p>
                <span class="status-badge status-${p.estado.toLowerCase().replace(' ', '-')}">${p.estado}</span>
            </div>
        `;
    }).join('') || '<div class="empty-state">Sin proyectos</div>';

    // Actualizar select de proyectos
    const sel = document.getElementById('tar-proyecto');
    sel.innerHTML = '<option value="">Proyecto (opcional)</option>' +
        proyectos.map(p => `<option value="${p.id}">${p.nombre}</option>`).join('');
}

// ==================== TAREAS ====================
function renderTareas() {
    document.getElementById('lista-tareas').innerHTML = tareas.map(t => {
        const proyecto = proyectos.find(p => p.id === t.proyecto_id);
        const sesion = sesiones.find(s => s.id === t.sesion_id);
        return `
            <div class="card">
                <strong>${t.titulo}</strong>
                <p>📅 ${t.fecha_hora || t.fecha_inicio || '-'} | ⏱️ ${t.responsable || '-'}</p>
                <p>🏷️ ${t.categoria || '-'}</p>
                ${proyecto ? `<div class="relacion">📌 Proyecto: ${proyecto.nombre}</div>` : ''}
                ${sesion ? `<div class="relacion">🎵 Sesión: #${sesion.numero_sesion || sesion.id}</div>` : ''}
                <span class="status-badge status-${t.estado.toLowerCase().replace(' ', '-')}">${t.estado}</span>
            </div>
        `;
    }).join('') || '<div class="empty-state">Sin tareas</div>';
}

// ==================== SESIONES ====================
function renderSesiones() {
    document.getElementById('lista-sesiones').innerHTML = sesiones.map(s => {
        const paciente = pacientes.find(p => p.id === s.paciente_id);
        const tarea = tareas.find(t => t.id === s.tarea_id);
        return `
            <div class="card">
                <strong>#${s.numero_sesion || s.id} - ${paciente?.nombre || 'Sin paciente'}</strong>
                <p>🎵 ${s.tipo_sesion || '-'} | 🧠 ${s.diagnostico || '-'}</p>
                <p>📅 ${s.programada || '-'} | ⏱️ ${s.duracion || '-'} min</p>
                ${tarea ? `<div class="relacion">✅ Tarea: ${tarea.titulo}</div>` : ''}
                <span class="status-badge status-${s.estado.toLowerCase().replace(' ', '-')}">${s.estado}</span>
            </div>
        `;
    }).join('') || '<div class="empty-state">Sin sesiones</div>';
}

// ==================== FORMULARIOS ====================
document.getElementById('form-paciente').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fotoFile = document.getElementById('pac-foto').files[0];
    let fotoBase64 = null;

    if (fotoFile) {
        fotoBase64 = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(fotoFile);
        });
    }

    const data = {
        nombre: document.getElementById('pac-nombre').value,
        edad: parseInt(document.getElementById('pac-edad').value) || null,
        diagnostico: document.getElementById('pac-diagnostico').value,
        perfil: document.getElementById('pac-perfil').value,
        centro: document.getElementById('pac-centro').value,
        estado: document.getElementById('pac-estado').value,
        notas: document.getElementById('pac-notas').value,
        foto: fotoBase64
    };

    const res = await fetch(`${API}/pacientes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    }).then(r => r.json()).catch(() => null);

    if (res) {
        data.id = res.id;
        pacientes.push(data);
        renderizarTodo();
        e.target.reset();
        document.getElementById('pac-foto-preview').style.display = 'none';
    }
});

document.getElementById('form-proyecto').addEventListener('submit', async (e) => {
    e.preventDefault();
    const logoFile = document.getElementById('proy-logo').files[0];
    let logoBase64 = null;

    if (logoFile) {
        logoBase64 = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(logoFile);
        });
    }

    const data = {
        nombre: document.getElementById('proy-nombre').value,
        categoria: document.getElementById('proy-categoria').value,
        estado: 'En Proceso',
        fecha_inicio: document.getElementById('proy-fecha-inicio').value,
        fecha_limite: document.getElementById('proy-fecha-limite').value,
        persona_responsable: document.getElementById('proy-responsable').value,
        descripcion: document.getElementById('proy-descripcion').value,
        logo: logoBase64
    };

    const res = await fetch(`${API}/proyectos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    }).then(r => r.json()).catch(() => null);

    if (res) {
        data.id = res.id;
        proyectos.push(data);
        renderizarTodo();
        e.target.reset();
        document.getElementById('proy-logo-preview').style.display = 'none';
    }
});

document.getElementById('form-tarea').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = {
        titulo: document.getElementById('tar-titulo').value,
        descripcion: document.getElementById('tar-descripcion').value,
        estado: 'En Espera',
        categoria: document.getElementById('tar-categoria').value,
        fecha_inicio: document.getElementById('tar-fecha').value,
        fecha_hora: document.getElementById('tar-fecha').value + 'T' + (document.getElementById('tar-hora').value || '09:00'),
        responsable: document.getElementById('tar-responsable').value,
        proyecto_id: document.getElementById('tar-proyecto').value || null,
        prioridad: document.getElementById('tar-prioridad').value
    };

    const res = await fetch(`${API}/tareas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    }).then(r => r.json()).catch(() => null);

    if (res) {
        data.id = res.id;
        tareas.push(data);
        renderizarTodo();
        e.target.reset();
    }
});

document.getElementById('form-sesion').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = {
        paciente_id: parseInt(document.getElementById('ses-paciente').value),
        tipo_sesion: document.getElementById('ses-tipo').value,
        programada: document.getElementById('ses-fecha').value,
        duracion: parseInt(document.getElementById('ses-duracion').value) || 60,
        diagnostico: document.getElementById('ses-diagnostico').value,
        estado: document.getElementById('ses-estado').value,
        tema: document.getElementById('ses-tema').value,
        notas: document.getElementById('ses-notas').value
    };

    const res = await fetch(`${API}/sesiones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    }).then(r => r.json()).catch(() => null);

    if (res) {
        data.id = res.id;
        sesiones.push(data);
        renderizarTodo();
        e.target.reset();
    }
});

// ==================== GUIONES ====================
document.getElementById('form-guion').addEventListener('submit', async (e) => {
    e.preventDefault();
    const tipo = document.getElementById('guion-tipo').value;
    const tema = document.getElementById('guion-tema').value;

    const guion = await fetch(`${API}/guiones/${tipo}`).then(r => r.json()).catch(() => null);
    if (guion) {
        mostrarGuion(guion, tipo, tema);
    }
});

function mostrarGuion(guion, tipo, tema) {
    let html = `<div class="form-section"><strong style="font-size: 16px;">${guion.titulo}</strong><pre style="white-space: pre-wrap; font-family: inherit; margin-top: 15px;">`;

    if (tipo === 'benenzon') {
        html += `ESTRUCTURA:\n${guion.estructura.map(f => `• ${f.fase} (${f.duracion})`).join('\n')}\n\nOBSERVACIONES:\n${guion.observaciones}\n\nMATERIALES:\n${guion.materiales}`;
    } else if (tipo === 'terapia_individual') {
        html += guion.fases.map(f => `${f.fase} (${f.duracion})\n${f.puntos.map(p => `  • ${p}`).join('\n')}`).join('\n\n');
    } else if (tipo === 'musicoterapia') {
        html += Object.entries(guion.enfoques).map(([e, a]) => `${e.toUpperCase()}:\n${a.map(x => `  • ${x}`).join('\n')}`).join('\n\n');
    } else if (tipo === 'relajacion') {
        const escenario = tema || 'playa';
        html += `ESCENARIO: ${escenario.toUpperCase()}\n\n${guion.escenarios[escenario] || guion.escenarios['playa']}\n\nDURACIÓN: ${guion.duracion}\nELEMENTOS: ${guion.elementos}`;
    }

    html += `</pre></div>`;
    document.getElementById('guion-generado').innerHTML = html;
}

// ==================== NAVEGACIÓN ====================
function setupNavigation() {
    console.log('🔧 setupNavigation() iniciado...');
    const cards = document.querySelectorAll('.nav-card');
    console.log(`📍 Encontradas ${cards.length} nav-cards`);

    cards.forEach((card, index) => {
        const panelId = card.dataset.panel;
        console.log(`  [${index}] Panel: ${panelId}`);

        card.addEventListener('click', (e) => {
            console.log(`✅ Click en ${panelId}`);
            // Solo ignorar si es DIRECTAMENTE en el botón de upload
            if (e.target.tagName === 'BUTTON' && e.target.closest('.nav-card-upload')) return;

            const renderMap = {
                'inicio': renderDashboard,
                'pacientes': renderPacientes,
                'proyectos': renderProyectos,
                'tareas': renderTareas,
                'sesiones': renderSesiones,
                'sesiones-musicoterapia': renderSesionesMusicoterapia,
                'guiones': null
            };

            const renderFunc = renderMap[panelId];
            console.log(`🔀 navigateTo(${panelId})`);
            if (renderFunc) {
                navigateTo(panelId, renderFunc);
            } else {
                navigateTo(panelId);
            }

            document.querySelectorAll('.nav-card').forEach(c => c.classList.remove('active'));
            card.classList.add('active');
        });
    });
    console.log('✅ setupNavigation() completado');
}

// Nav card image uploads
const navSections = ['inicio', 'pacientes', 'proyectos', 'tareas', 'sesiones', 'guiones'];
navSections.forEach(section => {
    const uploadInput = document.getElementById(`nav-upload-${section}`);
    if (!uploadInput) return;

    uploadInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                const img = document.getElementById(`nav-img-${section}`);
                if (img) {
                    img.src = event.target.result;
                    img.style.display = 'block';
                    localStorage.setItem(`nav-image-${section}`, event.target.result);
                }
            };
            reader.readAsDataURL(file);
        }
    });
});

// Cargar imágenes de nav cards desde localStorage
function cargarNavImages() {
    navSections.forEach(section => {
        const image = localStorage.getItem(`nav-image-${section}`);
        if (image) {
            const img = document.getElementById(`nav-img-${section}`);
            if (img) {
                img.src = image;
                img.style.display = 'block';
            }
        }
    });
}

// ==================== ATTACH PATIENT DETAIL LISTENERS ====================
function attachPatientDetailListeners() {
    // Make patient cards clickable to open detail view
    const cards = document.querySelectorAll('#lista-pacientes .card');
    cards.forEach((card, index) => {
        card.style.cursor = 'pointer';
        card.addEventListener('click', () => {
            const patientId = pacientes[index].id;
            openPatientDetail(patientId);
        });
    });
}

// ==================== RENDER FUNCIÓN ====================
function renderizarTodo() {
    try {
        console.log('1️⃣ Renderizando Dashboard...');
        renderDashboard();
        console.log('2️⃣ Creando botones centros...');
        crearBotonesCentros();
        console.log('3️⃣ Renderizando Pacientes...');
        renderPacientes();
        console.log('4️⃣ Creando botones abecedario...');
        crearBotonesAbecedario();
        console.log('5️⃣ Renderizando Proyectos...');
        renderProyectos();
        console.log('6️⃣ Renderizando Tareas...');
        renderTareas();
        console.log('7️⃣ Renderizando Sesiones...');
        renderSesiones();
        console.log('✅ Todo renderizado');
    } catch (e) {
        console.error('❌ Error renderizando:', e);
    }

    // Configurar navegación aunque falle lo anterior
    setTimeout(() => {
        setupNavigation();
        console.log('✅ Navegación configurada');
    }, 100);
}

// ==================== PREVIEW IMÁGENES ====================
const setupCoverUpload = (sectionId) => {
    const uploadInput = document.getElementById(`${sectionId}-upload`);
    if (!uploadInput) return;

    uploadInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                const img = document.getElementById(`${sectionId}-image`);
                if (img) {
                    img.src = event.target.result;
                    img.style.display = 'block';
                    localStorage.setItem(`section-cover-${sectionId}`, event.target.result);

                    // Mostrar controles de posicionamiento
                    const controls = document.getElementById(`${sectionId}-controls`);
                    if (controls) {
                        controls.style.display = 'flex';
                    }

                    // Restaurar posición guardada
                    const savedPos = localStorage.getItem(`section-cover-pos-${sectionId}`);
                    if (savedPos) {
                        const pos = JSON.parse(savedPos);
                        img.style.objectPosition = `${pos.x}% ${pos.y}%`;
                    }
                }
            };
            reader.readAsDataURL(file);
        }
    });
};

function moveImagePosition(sectionId, deltaX, deltaY) {
    const img = document.getElementById(`${sectionId}-image`);
    if (!img || !img.src) return;

    // Obtener posición actual
    const currentPos = img.style.objectPosition || '50% 50%';
    const [x, y] = currentPos.split(' ').map(v => parseFloat(v));

    // Calcular nueva posición
    const newX = Math.max(0, Math.min(100, x + deltaX));
    const newY = Math.max(0, Math.min(100, y + deltaY));

    // Aplicar nueva posición
    img.style.objectPosition = `${newX}% ${newY}%`;

    // Guardar posición
    localStorage.setItem(`section-cover-pos-${sectionId}`, JSON.stringify({
        x: Math.round(newX),
        y: Math.round(newY)
    }));
}

const sections = ['inicio', 'pacientes', 'proyectos', 'tareas', 'sesiones', 'guiones'];
sections.forEach(section => setupCoverUpload(section));

// Restaurar posiciones guardadas al cargar
sections.forEach(sectionId => {
    const img = document.getElementById(`${sectionId}-image`);
    if (img && img.src) {
        const savedPos = localStorage.getItem(`section-cover-pos-${sectionId}`);
        if (savedPos) {
            const pos = JSON.parse(savedPos);
            img.style.objectPosition = `${pos.x}% ${pos.y}%`;
            const controls = document.getElementById(`${sectionId}-controls`);
            if (controls) {
                controls.style.display = 'flex';
            }
        }
    }
});

document.getElementById('proy-logo').addEventListener('change', (e) => {
    const file = e.target.files[0];
    const preview = document.getElementById('proy-logo-preview');
    if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
            preview.src = event.target.result;
            preview.style.display = 'block';
        };
        reader.readAsDataURL(file);
    } else {
        preview.style.display = 'none';
    }
});

document.getElementById('pac-foto').addEventListener('change', (e) => {
    const file = e.target.files[0];
    const preview = document.getElementById('pac-foto-preview');
    if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
            preview.src = event.target.result;
            preview.style.display = 'block';
        };
        reader.readAsDataURL(file);
    } else {
        preview.style.display = 'none';
    }
});

// ==================== INITIALIZATION ====================

// Cargar al inicio - DESHABILITADO TEMPORALMENTE PARA DEBUG
// cargarNavImages();
// cargarCovers();
// cargarDatos();

// Cargar de forma segura después de que la página esté lista
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        console.log('✅ DOM cargado, inicializando app...');
        cargarNavImages();
        cargarCovers();
        cargarDatos();
    });
} else {
    console.log('✅ DOM ya estaba cargado, inicializando app...');
    cargarNavImages();
    cargarCovers();
    cargarDatos();
}

// ==================== FICHA MUSICOTERAPÉUTICA ====================
let fichaMusicalActual = null;
let editandoFichaMusical = false;

async function cargarFichaMusical(pacienteId) {
    try {
        const response = await fetch(`${API}/ficha-musicoterapeutica/${pacienteId}`);
        fichaMusicalActual = await response.json();
        renderFichaMusical();
        cargarInformesSesiones(pacienteId);
    } catch (e) {
        console.error('Error cargando ficha musical:', e);
    }
}

async function cargarInformesSesiones(pacienteId) {
    try {
        const response = await fetch(`${API}/informes-sesiones/${pacienteId}`);
        const informes = await response.json();
        renderInformesSesiones(informes);
    } catch (e) {
        console.error('Error cargando informes de sesiones:', e);
        document.getElementById('informes-sesiones-empty').style.display = 'block';
        document.getElementById('informes-sesiones-container').style.display = 'none';
    }
}

async function editarInforme(informeId, event) {
    event.stopPropagation();

    // Obtener datos del informe
    const response = await fetch(`${API}/informes-sesiones/item/${informeId}`);
    const informe = await response.json();
    if (!informe || informe.error) {
        alert('❌ No se pudo cargar el informe');
        return;
    }

    // Obtener paciente_id de la URL o parámetro
    const pacienteId = informe.paciente_id || document.querySelector('[data-paciente-id]')?.getAttribute('data-paciente-id');

    // Crear modal de edición
    const modal = document.createElement('div');
    modal.id = 'modal-editar-informe';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.5);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 1000;
        overflow: auto;
    `;

    modal.innerHTML = `
        <div style="background: white; padding: 30px; border-radius: 8px; max-width: 800px; max-height: 90vh; overflow-y: auto; width: 90%;">
            <h2>Editar Informe - Sesión ${informeId}</h2>
            <p style="color: #666; font-size: 14px;">Todos los campos son editables. Guarda los cambios cuando termines.</p>

            <form id="form-editar-informe" style="display: grid; gap: 15px;">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                    <div>
                        <label>Diagnóstico:</label>
                        <input type="text" name="diagnostico" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px;">
                    </div>
                    <div>
                        <label>Perfil:</label>
                        <input type="text" name="perfil" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px;">
                    </div>
                </div>

                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                    <div>
                        <label>Estado:</label>
                        <select name="estado" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px;">
                            <option value="Realizada">Realizada</option>
                            <option value="Pendiente">Pendiente</option>
                        </select>
                    </div>
                    <div>
                        <label>Número de Sesión:</label>
                        <input type="text" name="numero_sesion" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px;">
                    </div>
                </div>

                <div>
                    <label>Fecha de Sesión:</label>
                    <input type="datetime-local" name="fecha_sesion" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px;">
                </div>

                <h3>📝 Contenido de la Sesión (por bloque)</h3>
                <p style="color:#666;font-size:12px;margin:0;">Cada bloque contiene preguntas y respuestas tal cual del informe. Edita o añade lo que necesites.</p>
                <div>
                    <label style="font-weight:bold;color:#667eea;">Bloque 1:</label>
                    <textarea name="pregunta_1_contenido" placeholder="Bloque 1 (ej. I. INICIO)" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; min-height: 200px; font-family: 'Segoe UI', sans-serif; line-height: 1.5;"></textarea>
                </div>
                <div>
                    <label style="font-weight:bold;color:#667eea;">Bloque 2:</label>
                    <textarea name="pregunta_2_contenido" placeholder="Bloque 2 (ej. II. NÚCLEO)" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; min-height: 200px; font-family: 'Segoe UI', sans-serif; line-height: 1.5;"></textarea>
                </div>
                <div>
                    <label style="font-weight:bold;color:#667eea;">Bloque 3:</label>
                    <textarea name="pregunta_3_contenido" placeholder="Bloque 3 (ej. III. CIERRE)" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; min-height: 200px; font-family: 'Segoe UI', sans-serif; line-height: 1.5;"></textarea>
                </div>
                <div>
                    <label style="font-weight:bold;color:#667eea;">Bloque 4:</label>
                    <textarea name="pregunta_4_contenido" placeholder="Bloque 4 (ej. Canal Sonoro Técnico o LIBRE)" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; min-height: 150px; font-family: 'Segoe UI', sans-serif; line-height: 1.5;"></textarea>
                </div>
                <div>
                    <label style="font-weight:bold;color:#667eea;">Bloque 5:</label>
                    <textarea name="pregunta_5_contenido" placeholder="Bloque 5 (opcional)" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; min-height: 100px; font-family: 'Segoe UI', sans-serif; line-height: 1.5;"></textarea>
                </div>

                <h3>📝 Valoración Directa (markdown completo)</h3>
                <p style="color:#666;font-size:12px;margin:0;">Texto tal cual aparece en el informe. Usa **texto** para poner en negrita.</p>
                <textarea name="valoracion_directa" placeholder="# **📝 VALORACIÓN DIRECTA**&#10;&#10;- **Autoconcepto:** **Ajustado.** ..." style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; min-height: 200px; font-family: 'Segoe UI', sans-serif; line-height: 1.5;"></textarea>

                <h3>📝 Impresión Clínica (markdown completo)</h3>
                <textarea name="impresion_clinica" placeholder="# **📝 IMPRESIÓN CLÍNICA DE LA SESIÓN**&#10;&#10;**...**" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; min-height: 150px; font-family: 'Segoe UI', sans-serif; line-height: 1.5;"></textarea>

                <h3>Canal de Comunicación Sonora</h3>
                <textarea name="identificacion_sonora" placeholder="Identificación" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; min-height: 60px;"></textarea>
                <textarea name="regulacion_sonora" placeholder="Regulación" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; min-height: 60px;"></textarea>
                <textarea name="proyeccion_sonora" placeholder="Proyección" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; min-height: 60px;"></textarea>

                <h3>Otras Notas</h3>
                <textarea name="notas_adicionales" placeholder="Notas Adicionales" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; min-height: 80px;"></textarea>
                <textarea name="seguimiento" placeholder="Seguimiento" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; min-height: 80px;"></textarea>

                <div style="display: flex; gap: 10px; margin-top: 20px;">
                    <button type="submit" style="flex: 1; padding: 12px; background: #28a745; color: white; border: none; border-radius: 4px; cursor: pointer; font-weight: bold; font-size: 16px;">💾 Guardar Cambios</button>
                    <button type="button" onclick="cerrarModalEdicion()" style="flex: 1; padding: 12px; background: #6c757d; color: white; border: none; border-radius: 4px; cursor: pointer; font-weight: bold; font-size: 16px;">❌ Cancelar</button>
                </div>
            </form>
        </div>
    `;

    document.body.appendChild(modal);

    // Cargar valores en los campos (datos ya cargados arriba)
    setTimeout(() => {
        const form = document.getElementById('form-editar-informe');
        if (!form) return;

        form.querySelector('input[name="diagnostico"]').value = informe.diagnostico || '';
        form.querySelector('input[name="perfil"]').value = informe.perfil || '';
        form.querySelector('input[name="numero_sesion"]').value = informe.numero_sesion || '';
        form.querySelector('select[name="estado"]').value = informe.estado || 'Realizada';

        // Convertir fecha ISO a datetime-local
        if (informe.fecha_sesion) {
            const fecha = new Date(informe.fecha_sesion);
            const fechaLocal = fecha.toISOString().slice(0, 16);
            form.querySelector('input[name="fecha_sesion"]').value = fechaLocal;
        }

        form.querySelector('textarea[name="pregunta_1_contenido"]').value = informe.preguntas?.['1'] || '';
        form.querySelector('textarea[name="pregunta_2_contenido"]').value = informe.preguntas?.['2'] || '';
        form.querySelector('textarea[name="pregunta_3_contenido"]').value = informe.preguntas?.['3'] || '';
        form.querySelector('textarea[name="pregunta_4_contenido"]').value = informe.preguntas?.['4'] || '';
        form.querySelector('textarea[name="pregunta_5_contenido"]').value = informe.preguntas?.['5'] || '';

        form.querySelector('textarea[name="valoracion_directa"]').value = informe.valoracion_directa || '';
        form.querySelector('textarea[name="impresion_clinica"]').value = informe.impresion_clinica || '';
        form.querySelector('textarea[name="identificacion_sonora"]').value = informe.canal_sonoro?.identificacion || '';
        form.querySelector('textarea[name="regulacion_sonora"]').value = informe.canal_sonoro?.regulacion || '';
        form.querySelector('textarea[name="proyeccion_sonora"]').value = informe.canal_sonoro?.proyeccion || '';
        form.querySelector('textarea[name="notas_adicionales"]').value = informe.notas_adicionales || '';
        form.querySelector('textarea[name="seguimiento"]').value = informe.seguimiento || '';
    }, 100);

    // Manejar el submit del formulario
    setTimeout(() => {
        const form = document.getElementById('form-editar-informe');
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();

                const formData = new FormData(form);
                const datos = {
                    numero_sesion: formData.get('numero_sesion'),
                    fecha_sesion: formData.get('fecha_sesion'),
                    estado: formData.get('estado'),
                    diagnostico: formData.get('diagnostico'),
                    perfil: formData.get('perfil'),
                    pregunta_1_contenido: formData.get('pregunta_1_contenido'),
                    pregunta_2_contenido: formData.get('pregunta_2_contenido'),
                    pregunta_3_contenido: formData.get('pregunta_3_contenido'),
                    pregunta_4_contenido: formData.get('pregunta_4_contenido'),
                    pregunta_5_contenido: formData.get('pregunta_5_contenido'),
                    valoracion_directa: formData.get('valoracion_directa'),
                    impresion_clinica: formData.get('impresion_clinica'),
                    identificacion_sonora: formData.get('identificacion_sonora'),
                    regulacion_sonora: formData.get('regulacion_sonora'),
                    proyeccion_sonora: formData.get('proyeccion_sonora'),
                    notas_adicionales: formData.get('notas_adicionales'),
                    seguimiento: formData.get('seguimiento')
                };

                try {
                    const res = await fetch(`${API}/informes-sesiones/${informeId}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(datos)
                    });

                    if (res.ok) {
                        alert('✅ Informe actualizado correctamente');
                        cerrarModalEdicion();
                        // Recargar los informes de sesiones
                        fetch(`${API}/informes-sesiones/${pacienteId}`)
                            .then(r => r.json())
                            .then(informes => renderInformesSesiones(informes));
                    } else {
                        alert('❌ Error al actualizar el informe');
                    }
                } catch (error) {
                    alert('❌ Error: ' + error.message);
                }
            });
        }
    }, 100);
}

function cerrarModalEdicion() {
    const modal = document.getElementById('modal-editar-informe');
    if (modal) modal.remove();
}

function convertirMarkdownAHtml(texto) {
    if (!texto) return '';
    // Convertir **texto** a <strong>texto</strong>
    return texto.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function convertirHtmlAMarkdown(html) {
    if (!html) return '';
    let texto = html;
    // <strong>X</strong> y <b>X</b> -> **X**
    texto = texto.replace(/<\s*(strong|b)\s*>(.*?)<\s*\/\s*\1\s*>/gi, '**$2**');
    // <br> -> \n
    texto = texto.replace(/<\s*br\s*\/?\s*>/gi, '\n');
    // </div><div> y </p><p> -> \n
    texto = texto.replace(/<\s*\/\s*(div|p)\s*>\s*<\s*(div|p)[^>]*>/gi, '\n');
    // <div>X</div> y <p>X</p> -> X\n
    texto = texto.replace(/<\s*\/\s*(div|p)\s*>/gi, '\n');
    texto = texto.replace(/<\s*(div|p)[^>]*>/gi, '');
    // Quitar cualquier otro tag HTML
    texto = texto.replace(/<[^>]+>/g, '');
    // Decodificar entidades HTML
    const txt = document.createElement('textarea');
    txt.innerHTML = texto;
    texto = txt.value;
    // Normalizar saltos de línea
    texto = texto.replace(/\n{3,}/g, '\n\n');
    return texto.trim();
}

async function guardarCampoInline(elemento) {
    const informeId = elemento.getAttribute('data-informe-id');
    const campo = elemento.getAttribute('data-campo');
    if (!informeId || !campo) return;

    // Convertir HTML editado de vuelta a markdown
    const valorMarkdown = convertirHtmlAMarkdown(elemento.innerHTML);

    // Restaurar estilos
    elemento.style.border = '1px dashed transparent';
    elemento.style.background = 'transparent';

    // Indicador visual de guardado
    const colorOriginal = elemento.style.borderColor;
    elemento.style.borderColor = '#ffa500';

    try {
        const res = await fetch(`${API}/informes-sesiones/${informeId}/campo`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ campo: campo, valor: valorMarkdown })
        });
        if (res.ok) {
            // Flash verde breve
            elemento.style.borderColor = '#28a745';
            setTimeout(() => { elemento.style.border = '1px dashed transparent'; }, 600);
        } else {
            elemento.style.borderColor = '#dc3545';
            console.error('Error guardando campo:', await res.text());
        }
    } catch (err) {
        elemento.style.borderColor = '#dc3545';
        console.error('Error guardando campo:', err);
    }
}

function formatearPreguntasConNegritas(texto) {
    if (!texto) return '';

    // Split por líneas para procesamiento línea por línea
    const lines = texto.split('\n');
    const resultado = [];

    for (const line of lines) {
        const trimmed = line.trim();

        // Remover markdown heading markers (# o ##) para análisis
        const cleanedForAnalysis = trimmed.replace(/^#+\s*/, '');

        // BLOQUE títulos en negrita - detectar "BLOQUE" sin importar # al inicio
        if (cleanedForAnalysis.startsWith('BLOQUE') && cleanedForAnalysis.includes(':')) {
            // Si tiene # al inicio, removerlo y aplicar strong solo al contenido
            if (trimmed.startsWith('#')) {
                const headingMatch = trimmed.match(/^(#+\s*)(.*)/);
                if (headingMatch) {
                    resultado.push(headingMatch[1] + `<strong>${headingMatch[2]}</strong>`);
                } else {
                    resultado.push(line);
                }
            } else {
                resultado.push(line.replace(cleanedForAnalysis, `<strong>${cleanedForAnalysis}</strong>`));
            }
        }
        // Preguntas con markdown bold (**...**) que contienen ¿...? - convertir ** a <strong>
        else if (trimmed.includes('**') && cleanedForAnalysis.includes('¿') && cleanedForAnalysis.includes('?')) {
            // Detectar patrón: **"pregunta?"** resto
            const markdownMatch = trimmed.match(/^(\*\*"?)(.*?)(\?)("?\*\*)(.*)$/);
            if (markdownMatch) {
                // markdownMatch[1] = "**" (con posible comilla)
                // markdownMatch[2] = pregunta sin ?
                // markdownMatch[3] = "?"
                // markdownMatch[4] = "**" (con posible comilla)
                // markdownMatch[5] = resto
                resultado.push(`<strong>${markdownMatch[1]}${markdownMatch[2]}${markdownMatch[3]}${markdownMatch[4]}</strong>${markdownMatch[5]}`);
            } else {
                // Fallback: convertir markdown ** a HTML strong
                resultado.push(trimmed.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'));
            }
        }
        // Secciones de preguntas (## ¿...?) - solo la pregunta en negrita
        else if (trimmed.startsWith('##') && cleanedForAnalysis.includes('¿') && cleanedForAnalysis.includes('?')) {
            // Para headers con ## ¿pregunta? [respuesta]
            const headerMatch = trimmed.match(/^(##\s*)(.*?)(\?)(.*)$/);
            if (headerMatch) {
                // headerMatch[1] = "## "
                // headerMatch[2] = "¿pregunta"
                // headerMatch[3] = "?"
                // headerMatch[4] = resto (respuesta)
                resultado.push(headerMatch[1] + `<strong>${headerMatch[2]}${headerMatch[3]}</strong>` + headerMatch[4]);
            } else {
                resultado.push(line);
            }
        }
        // Preguntas con - (dash) que contienen ¿...? - solo pregunta en negrita
        else if (trimmed.startsWith('-') && cleanedForAnalysis.includes('¿') && cleanedForAnalysis.includes('?')) {
            // Buscar la posición del ? para separar pregunta de respuesta
            const dashMatch = trimmed.match(/^(-\s*)(.*?)(\?)(.*)$/);
            if (dashMatch) {
                // dashMatch[1] = "- "
                // dashMatch[2] = "¿pregunta"
                // dashMatch[3] = "?"
                // dashMatch[4] = resto (respuesta)
                resultado.push(dashMatch[1] + `<strong>${dashMatch[2]}${dashMatch[3]}</strong>` + dashMatch[4]);
            } else {
                resultado.push(line);
            }
        }
        // Preguntas con - (dash) que contienen ? sin ¿ (preguntas simples) - solo pregunta hasta ? en negrita
        else if (trimmed.startsWith('-') && cleanedForAnalysis.includes('?') && !cleanedForAnalysis.includes('¿')) {
            // Buscar la posición del ? para separar pregunta de respuesta
            const dashSimpleMatch = trimmed.match(/^(-\s*)(.*?)(\?)(.*)$/);
            if (dashSimpleMatch) {
                // dashSimpleMatch[1] = "- "
                // dashSimpleMatch[2] = "pregunta"
                // dashSimpleMatch[3] = "?"
                // dashSimpleMatch[4] = resto (respuesta)
                resultado.push(dashSimpleMatch[1] + `<strong>${dashSimpleMatch[2]}${dashSimpleMatch[3]}</strong>` + dashSimpleMatch[4]);
            } else {
                resultado.push(line);
            }
        }
        // Preguntas con - (dash) que contienen : y palabras clave (pregunto, propongo) - pregunta hasta : en negrita
        else if (trimmed.startsWith('-') && cleanedForAnalysis.includes(':') &&
                 (cleanedForAnalysis.includes('pregunto') || cleanedForAnalysis.includes('propongo'))) {
            // Buscar la posición del : para separar pregunta de respuesta
            const dashColonMatch = trimmed.match(/^(-\s*)(.*?)(:)(.*)$/);
            if (dashColonMatch) {
                // dashColonMatch[1] = "- "
                // dashColonMatch[2] = "pregunta"
                // dashColonMatch[3] = ":"
                // dashColonMatch[4] = resto (respuesta)
                resultado.push(dashColonMatch[1] + `<strong>${dashColonMatch[2]}${dashColonMatch[3]}</strong>` + dashColonMatch[4]);
            } else {
                resultado.push(line);
            }
        }
        // Preguntas con • que contienen ¿...? - solo pregunta en negrita
        else if (trimmed.includes('•') && cleanedForAnalysis.includes('¿') && cleanedForAnalysis.includes('?')) {
            // Buscar la posición del ? para separar pregunta de respuesta
            const bulletMatch = trimmed.match(/^(.*?•\s*)(.*?)(\?)(.*)$/);
            if (bulletMatch) {
                resultado.push(bulletMatch[1] + `<strong>${bulletMatch[2]}${bulletMatch[3]}</strong>` + bulletMatch[4]);
            } else {
                resultado.push(line);
            }
        }
        // Secciones de respuesta - NO se negrita (○ Respuesta:)
        else if (trimmed.startsWith('○')) {
            resultado.push(line);
        }
        // Otros títulos de subsección con • pero sin ¿ - se negrita
        else if (trimmed.startsWith('•') && cleanedForAnalysis.includes(':') && !cleanedForAnalysis.includes('¿')) {
            resultado.push(line.replace(cleanedForAnalysis, `<strong>${cleanedForAnalysis}</strong>`));
        }
        // Líneas normales
        else {
            resultado.push(line);
        }
    }

    return resultado.join('\n');
}

function renderInformesSesiones(informes) {
    const containerDiv = document.getElementById('informes-sesiones-container');
    const emptyDiv = document.getElementById('informes-sesiones-empty');

    if (!informes || informes.length === 0) {
        containerDiv.style.display = 'none';
        emptyDiv.style.display = 'block';
        return;
    }

    containerDiv.style.display = 'block';
    emptyDiv.style.display = 'none';

    let html = '';
    informes.forEach(informe => {
        const fecha = new Date(informe.fecha_sesion).toLocaleDateString('es-ES', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });

        html += `
            <details style="margin-bottom: 15px; padding: 12px; border: 1px solid #ddd; border-radius: 6px; cursor: pointer;">
                <summary style="font-weight: bold; color: #333; cursor: pointer;">
                    📅 ${informe.numero_sesion} - ${fecha}
                    <span style="color: #666; font-weight: normal; font-size: 12px; margin-left: 8px;">
                        ${informe.estado === 'Realizada' ? '✅ Realizada' : '⏳ Pendiente'}
                    </span>
                </summary>
                <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #eee;">
                    <!-- Diagnóstico y Perfil -->
                    <div style="margin-bottom: 15px;">
                        <p style="margin: 5px 0;"><strong>🏷️ Diagnóstico:</strong> ${informe.diagnostico || '-'}</p>
                        <p style="margin: 5px 0;"><strong>📊 Perfil:</strong> ${informe.perfil || '-'}</p>
                    </div>

                    <!-- Preguntas de la sesión - EDITABLE INLINE -->
                    <div style="margin-bottom: 15px;">
                        <h4 style="color: #667eea; margin: 10px 0 8px 0;">❓ Contenido de la Sesión <span style="font-weight:normal;font-size:11px;color:#888;">(click para editar, sale del campo para guardar)</span></h4>
                        ${['1','2','3','4','5'].map(n => `
                            <div style="margin-bottom: 12px;">
                                <div class="bloque-editable" contenteditable="true"
                                     data-informe-id="${informe.id}"
                                     data-campo="pregunta_${n}_contenido"
                                     onblur="guardarCampoInline(this)"
                                     style="font-size: 13px; white-space: pre-wrap; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.8; padding: 8px; border: 1px dashed transparent; border-radius: 4px; min-height: 20px;"
                                     onfocus="this.style.border='1px dashed #667eea';this.style.background='#fafbff'"
                                     onmouseout="if(document.activeElement!==this){this.style.border='1px dashed transparent';this.style.background='transparent'}">${(informe.preguntas?.[n] || '').trim() ? formatearPreguntasConNegritas(informe.preguntas[n]) : `<span style="color:#bbb;font-style:italic;">Bloque ${n} vacío - click para añadir</span>`}</div>
                            </div>
                        `).join('')}
                    </div>

                    <!-- Valoración Directa - EDITABLE INLINE -->
                    <div style="margin-bottom: 15px;">
                        <h4 style="color: #667eea; margin: 10px 0 8px 0;">📝 Valoración Directa <span style="font-weight:normal;font-size:11px;color:#888;">(click para editar)</span></h4>
                        <div class="bloque-editable" contenteditable="true"
                             data-informe-id="${informe.id}"
                             data-campo="valoracion_directa"
                             onblur="guardarCampoInline(this)"
                             style="margin: 0; font-size: 13px; line-height: 1.8; white-space: pre-wrap; padding: 8px; border: 1px dashed transparent; border-radius: 4px; min-height: 20px;"
                             onfocus="this.style.border='1px dashed #667eea';this.style.background='#fafbff'"
                             onmouseout="if(document.activeElement!==this){this.style.border='1px dashed transparent';this.style.background='transparent'}">${convertirMarkdownAHtml(informe.valoracion_directa) || '<span style="color:#bbb;font-style:italic;">Valoración vacía - click para añadir</span>'}</div>
                    </div>

                    <!-- Impresión Clínica - EDITABLE INLINE -->
                    <div style="margin-bottom: 15px;">
                        <h4 style="color: #667eea; margin: 10px 0 8px 0;">🔬 Impresión Clínica <span style="font-weight:normal;font-size:11px;color:#888;">(click para editar)</span></h4>
                        <div class="bloque-editable" contenteditable="true"
                             data-informe-id="${informe.id}"
                             data-campo="impresion_clinica"
                             onblur="guardarCampoInline(this)"
                             style="margin: 0; font-size: 13px; line-height: 1.8; white-space: pre-wrap; padding: 8px; border: 1px dashed transparent; border-radius: 4px; min-height: 20px;"
                             onfocus="this.style.border='1px dashed #667eea';this.style.background='#fafbff'"
                             onmouseout="if(document.activeElement!==this){this.style.border='1px dashed transparent';this.style.background='transparent'}">${convertirMarkdownAHtml(informe.impresion_clinica) || '<span style="color:#bbb;font-style:italic;">Impresión vacía - click para añadir</span>'}</div>
                    </div>

                    <!-- Canal Sonoro -->
                    <div style="margin-bottom: 15px; padding: 10px; background: #fff8f0; border-radius: 4px; border-left: 4px solid #ff7043;">
                        <h4 style="color: #ff7043; margin: 0 0 8px 0;">🎵 Canal de Comunicación Sonora</h4>
                        <p style="margin: 5px 0; font-size: 13px; line-height: 1.6;">${convertirMarkdownAHtml(informe.canal_sonoro?.identificacion || '-')}</p>
                        <p style="margin: 5px 0; font-size: 13px; line-height: 1.6;">${convertirMarkdownAHtml(informe.canal_sonoro?.regulacion || '-')}</p>
                        <p style="margin: 5px 0; font-size: 13px; line-height: 1.6;">${convertirMarkdownAHtml(informe.canal_sonoro?.proyeccion || '-')}</p>
                    </div>

                    <!-- Audio de la Sesión -->
                    ${informe.audio_filename ? `
                        <div style="margin-bottom: 15px; padding: 10px; background: #e3f2fd; border-radius: 4px; border-left: 4px solid #2196F3;">
                            <h4 style="color: #2196F3; margin: 0 0 10px 0;">🎙️ Grabación de la Sesión</h4>
                            <audio style="width: 100%; height: 32px;" controls>
                                <source src="${API}/informes-sesiones/${informe.id}/audio" type="${informe.audio_mime_type || 'audio/mp4'}">
                                Tu navegador no soporta audio HTML5
                            </audio>
                            <p style="margin: 8px 0 0 0; font-size: 12px; color: #666;">📄 ${informe.audio_filename}</p>
                        </div>
                    ` : ''}

                    <!-- Notas Adicionales -->
                    ${informe.notas_adicionales ? `
                        <div style="margin-bottom: 15px;">
                            <h4 style="color: #667eea; margin: 10px 0 8px 0;">📌 Notas Adicionales</h4>
                            <p style="margin: 0; font-size: 13px; line-height: 1.5;">${informe.notas_adicionales}</p>
                        </div>
                    ` : ''}
                </div>
            </details>
        `;
    });

    containerDiv.innerHTML = html;
}

function renderFichaMusical() {
    const viewDiv = document.getElementById('ficha-musicoterapeutica-view');
    if (!viewDiv || !fichaMusicalActual) return;

    const pasadoLabels = [
        '1. Ambiente Sonoro Musical Durante La Gestación',
        '2. Ambiente Sonoro Musical Durante los Primeros días de Vida',
        '3. Canciones De Cuna Que Se Le Cantaba (Cantarlas)',
        '4. ¿Cómo Se Dormía?',
        '5. Sonoridades particulares Que Emitía',
        '6. Canciones Que Le Gustaba Cantar',
        '7. Otras particularidades de la infancia',
        '8. Música que prefería',
        '9. Música que rechazaba',
        '10. Gustos Instrumentales',
        '11. Sonidos gratificantes',
        '12. Sonidos displacenteros'
    ];

    let html = `<div style="background: #f5f5f5; padding: 15px; border-radius: 8px;">`;

    // Experiencia Musical
    html += `<details style="margin-bottom: 15px;">
        <summary style="cursor: pointer; font-weight: bold; padding: 10px; background: #e8f4f8; border-radius: 4px;">
            🎵 Experiencia Musical Paciente, Padre, Madre, Hermanos, Hijos, Cónyuge
        </summary>
        <div style="padding: 15px;">
            ${renderExperienciaMusical('Paciente', 'pac')}
            ${renderExperienciaMusical('Padre', 'padre')}
            ${renderExperienciaMusical('Madre', 'madre')}
            ${renderExperienciaMusical('Hermanos', 'hermanos')}
            ${renderExperienciaMusical('Hijos', 'hijos')}
            ${renderExperienciaMusical('Cónyuge', 'conyuge')}
        </div>
    </details>`;

    // Pasado Del Paciente
    html += `<details style="margin-bottom: 15px;">
        <summary style="cursor: pointer; font-weight: bold; padding: 10px; background: #f5e6d3; border-radius: 4px;">
            📝 Pasado Del Paciente
        </summary>
        <div style="padding: 15px;">`;

    pasadoLabels.forEach((label, idx) => {
        const itemKey = `pasado_item${idx + 1}`;
        const valor = fichaMusicalActual[itemKey];
        html += `<p><strong>${label}:</strong> ${valor || '<span style="color: #999;">Sin información</span>'}</p>`;
    });

    html += `</div></details>`;

    // Influencia Sonoro-Musical
    html += `<details style="margin-bottom: 15px;">
        <summary style="cursor: pointer; font-weight: bold; padding: 10px; background: #fff9e6; border-radius: 4px;">
            🎶 Influencia Sonoro-Musical En Las Diferentes Etapas Evolutivas
        </summary>
        <div style="padding: 15px;">`;

    ['Primera Infancia', 'Adolescencia', 'Juventud'].forEach((etapa) => {
        const etapaKey = etapa.toLowerCase().replace(' ', '_');
        html += `<details style="margin-bottom: 10px;">
            <summary style="cursor: pointer; font-weight: bold; padding: 8px; background: #f0f8ff; border-radius: 4px;">
                ${etapa}
            </summary>
            <div style="padding: 10px; margin-left: 10px;">`;

        const items = [
            '1. Música que prefería',
            '2. Música que rechazaba',
            '3. Indiferencia hacia la música',
            '4. Instrumentos que le interesaban (idiófonos, membranófonos, aerófonos, cordófonos, folclóricos, cotidianos, creados)',
            '5. Sonidos gratificantes',
            '6. Sonidos displacenteros'
        ];

        items.forEach((label, idx) => {
            const itemKey = `${etapaKey}_item${idx + 1}`;
            const valor = fichaMusicalActual[itemKey];
            html += `<p><strong>${label}:</strong> ${valor || '<span style="color: #999;">Sin información</span>'}</p>`;
        });

        html += `</div></details>`;
    });

    html += `</div></details>`;

    // Historia Actual Del Paciente
    html += `<details style="margin-bottom: 15px;">
        <summary style="cursor: pointer; font-weight: bold; padding: 10px; background: #e6f3ff; border-radius: 4px;">
            📋 Historia Actual Del Paciente
        </summary>
        <div style="padding: 15px;">`;

    const historiaActualLabels = [
        '1. Ambiente Sonoro Musical Actual del Hogar',
        '2. Sonidos y músicas que prefiere',
        '3. Sonidos y músicas que rechaza',
        '4. Instrumentos que acepta o rechaza',
        '5. Ruidos que acepta o rechaza',
        '6. Particularidades ante la ausencia de sonido o el silencio',
        '7. Ambiente sonoro actual del Hospital',
        '8. Sonidos y ruidos que se perciben (especificar el momento, la circunstancia, la frecuencia)'
    ];

    historiaActualLabels.forEach((label, idx) => {
        const itemKey = `historia_actual_item${idx + 1}`;
        const valor = fichaMusicalActual[itemKey];
        html += `<p><strong>${label}:</strong> ${valor || '<span style="color: #999;">Sin información</span>'}</p>`;
    });

    html += `</div></details>`;
    html += `</div>`;

    viewDiv.innerHTML = html;
}

function renderExperienciaMusical(titulo, prefijo) {
    const exp_sistematica = fichaMusicalActual[`${prefijo}_exp_sistematica`];
    const exp_asistematica = fichaMusicalActual[`${prefijo}_exp_asistematica`];
    const ninguna_exp = fichaMusicalActual[`${prefijo}_ninguna_exp`];

    return `
        <div style="margin-bottom: 15px; padding: 10px; background: white; border-radius: 4px;">
            <strong>${titulo}</strong>
            <div style="margin-top: 8px; font-size: 14px;">
                ${exp_sistematica ? '✅' : '☐'} Experiencia Musical Sistemática<br>
                ${exp_asistematica ? '✅' : '☐'} Experiencia Musical Asistémica<br>
                ${ninguna_exp ? '✅' : '☐'} Ninguna Experiencia Musical
            </div>
        </div>
    `;
}

function toggleEditFichaMusical() {
    editandoFichaMusical = !editandoFichaMusical;
    const viewDiv = document.getElementById('ficha-musicoterapeutica-view');
    const editDiv = document.getElementById('ficha-musicoterapeutica-edit');

    if (editandoFichaMusical) {
        viewDiv.style.display = 'none';
        editDiv.style.display = 'block';
        renderEditFichaMusical();
    } else {
        viewDiv.style.display = 'block';
        editDiv.style.display = 'none';
    }
}

function renderEditFichaMusical() {
    const editDiv = document.getElementById('ficha-musicoterapeutica-edit');
    if (!editDiv || !fichaMusicalActual) return;

    let html = `<form style="background: #f5f5f5; padding: 15px; border-radius: 8px;">`;

    // ===== EXPERIENCIA MUSICAL =====
    html += `<fieldset style="margin-bottom: 20px; padding: 15px; background: white; border: 2px solid #e8f4f8; border-radius: 4px;">
        <legend style="font-weight: bold; padding: 0 10px; font-size: 16px;">🎵 Experiencia Musical</legend>`;

    const personas = [
        {nombre: 'Paciente', prefijo: 'pac'},
        {nombre: 'Padre', prefijo: 'padre'},
        {nombre: 'Madre', prefijo: 'madre'},
        {nombre: 'Hermanos', prefijo: 'hermanos'},
        {nombre: 'Hijos', prefijo: 'hijos'},
        {nombre: 'Cónyuge', prefijo: 'conyuge'}
    ];

    personas.forEach(p => {
        html += `<div style="margin-bottom: 15px; padding: 10px; background: #f9f9f9; border-radius: 4px;">
            <strong>${p.nombre}</strong>
            <div style="margin-top: 8px;">
                <label style="display: block; margin-bottom: 5px; cursor: pointer;">
                    <input type="checkbox" id="${p.prefijo}_exp_sistematica" ${fichaMusicalActual[`${p.prefijo}_exp_sistematica`] ? 'checked' : ''} style="cursor: pointer;">
                    <span style="margin-left: 5px;">Experiencia Musical Sistemática</span>
                </label>
                <label style="display: block; margin-bottom: 5px; cursor: pointer;">
                    <input type="checkbox" id="${p.prefijo}_exp_asistematica" ${fichaMusicalActual[`${p.prefijo}_exp_asistematica`] ? 'checked' : ''} style="cursor: pointer;">
                    <span style="margin-left: 5px;">Experiencia Musical Asistémica</span>
                </label>
                <label style="display: block; cursor: pointer;">
                    <input type="checkbox" id="${p.prefijo}_ninguna_exp" ${fichaMusicalActual[`${p.prefijo}_ninguna_exp`] ? 'checked' : ''} style="cursor: pointer;">
                    <span style="margin-left: 5px;">Ninguna Experiencia Musical</span>
                </label>
            </div>
        </div>`;
    });

    html += `</fieldset>`;

    // ===== PASADO DEL PACIENTE =====
    const pasadoLabels = [
        '1. Ambiente Sonoro Musical Durante La Gestación',
        '2. Ambiente Sonoro Musical Durante los Primeros días de Vida',
        '3. Canciones De Cuna Que Se Le Cantaba (Cantarlas)',
        '4. ¿Cómo Se Dormía?',
        '5. Sonoridades particulares Que Emitía',
        '6. Canciones Que Le Gustaba Cantar',
        '7. Otras particularidades de la infancia',
        '8. Música que prefería',
        '9. Música que rechazaba',
        '10. Gustos Instrumentales',
        '11. Sonidos gratificantes',
        '12. Sonidos displacenteros'
    ];

    html += `<fieldset style="margin-bottom: 20px; padding: 15px; background: white; border: 2px solid #f5e6d3; border-radius: 4px;">
        <legend style="font-weight: bold; padding: 0 10px; font-size: 16px;">📝 Pasado Del Paciente</legend>`;

    pasadoLabels.forEach((label, idx) => {
        const itemKey = `pasado_item${idx + 1}`;
        const valor = fichaMusicalActual[itemKey] || '';
        html += `<div style="margin-bottom: 15px;">
            <label style="display: block; font-weight: bold; margin-bottom: 5px;">${label}</label>
            <textarea id="${itemKey}" style="width: 100%; padding: 10px; border: 1px solid #ddd; border-radius: 4px; min-height: 80px; font-family: Arial, sans-serif; font-size: 14px;">${valor}</textarea>
        </div>`;
    });

    html += `</fieldset>`;

    // ===== INFLUENCIA SONORO-MUSICAL =====
    html += `<fieldset style="margin-bottom: 20px; padding: 15px; background: white; border: 2px solid #fff9e6; border-radius: 4px;">
        <legend style="font-weight: bold; padding: 0 10px; font-size: 16px;">🎶 Influencia Sonoro-Musical En Las Diferentes Etapas Evolutivas</legend>`;

    ['Primera Infancia', 'Adolescencia', 'Juventud'].forEach((etapa) => {
        const etapaKey = etapa.toLowerCase().replace(' ', '_');
        html += `<fieldset style="margin-bottom: 15px; padding: 10px; background: #f9f9f9; border: 1px solid #ddd; border-radius: 4px;">
            <legend style="font-weight: bold;">${etapa}</legend>`;

        const items = [
            '1. Música que prefería',
            '2. Música que rechazaba',
            '3. Indiferencia hacia la música',
            '4. Instrumentos que le interesaban (idiófonos, membranófonos, aerófonos, cordófonos, folclóricos, cotidianos, creados)',
            '5. Sonidos gratificantes',
            '6. Sonidos displacenteros'
        ];

        items.forEach((label, idx) => {
            const itemKey = `${etapaKey}_item${idx + 1}`;
            const valor = fichaMusicalActual[itemKey] || '';
            html += `<div style="margin-bottom: 10px;">
                <label style="display: block; font-weight: bold; margin-bottom: 3px; font-size: 13px;">${label}</label>
                <textarea id="${itemKey}" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; min-height: 70px; font-family: Arial, sans-serif; font-size: 13px;">${valor}</textarea>
            </div>`;
        });

        html += `</fieldset>`;
    });

    html += `</fieldset>`;

    // ===== HISTORIA ACTUAL DEL PACIENTE =====
    const historiaActualLabels = [
        '1. Ambiente Sonoro Musical Actual del Hogar',
        '2. Sonidos y músicas que prefiere',
        '3. Sonidos y músicas que rechaza',
        '4. Instrumentos que acepta o rechaza',
        '5. Ruidos que acepta o rechaza',
        '6. Particularidades ante la ausencia de sonido o el silencio',
        '7. Ambiente sonoro actual del Hospital',
        '8. Sonidos y ruidos que se perciben (especificar el momento, la circunstancia, la frecuencia)'
    ];

    html += `<fieldset style="margin-bottom: 20px; padding: 15px; background: white; border: 2px solid #e6f3ff; border-radius: 4px;">
        <legend style="font-weight: bold; padding: 0 10px; font-size: 16px;">📋 Historia Actual Del Paciente</legend>`;

    historiaActualLabels.forEach((label, idx) => {
        const itemKey = `historia_actual_item${idx + 1}`;
        const valor = fichaMusicalActual[itemKey] || '';
        html += `<div style="margin-bottom: 15px;">
            <label style="display: block; font-weight: bold; margin-bottom: 5px;">${label}</label>
            <textarea id="${itemKey}" style="width: 100%; padding: 10px; border: 1px solid #ddd; border-radius: 4px; min-height: 80px; font-family: Arial, sans-serif; font-size: 14px;">${valor}</textarea>
        </div>`;
    });

    html += `</fieldset>`;

    // ===== BOTONES =====
    html += `<div style="display: flex; gap: 10px; padding-top: 15px; border-top: 2px solid #ddd;">
        <button type="button" onclick="guardarFichaMusical()" style="flex: 1; padding: 15px; background: #28a745; color: white; border: none; border-radius: 4px; cursor: pointer; font-weight: bold; font-size: 16px;">💾 Guardar</button>
        <button type="button" onclick="toggleEditFichaMusical()" style="flex: 1; padding: 15px; background: #dc3545; color: white; border: none; border-radius: 4px; cursor: pointer; font-weight: bold; font-size: 16px;">❌ Cancelar</button>
    </div>`;

    html += `</form>`;

    editDiv.innerHTML = html;
}


function crearCheckboxExperiencia(titulo, prefijo) {
    const exp_sistematica = fichaMusicalActual[`${prefijo}_exp_sistematica`];
    const exp_asistematica = fichaMusicalActual[`${prefijo}_exp_asistematica`];
    const ninguna_exp = fichaMusicalActual[`${prefijo}_ninguna_exp`];

    return `
        <div style="margin-bottom: 12px; padding: 10px; background: #f9f9f9; border-radius: 4px;">
            <strong>${titulo}</strong>
            <div style="margin-top: 8px;">
                <label style="display: block; margin-bottom: 5px;">
                    <input type="checkbox" id="${prefijo}_exp_sistematica" ${exp_sistematica ? 'checked' : ''}>
                    Experiencia Musical Sistemática
                </label>
                <label style="display: block; margin-bottom: 5px;">
                    <input type="checkbox" id="${prefijo}_exp_asistematica" ${exp_asistematica ? 'checked' : ''}>
                    Experiencia Musical Asistémica
                </label>
                <label style="display: block;">
                    <input type="checkbox" id="${prefijo}_ninguna_exp" ${ninguna_exp ? 'checked' : ''}>
                    Ninguna Experiencia Musical
                </label>
            </div>
        </div>
    `;
}

async function guardarFichaMusical() {
    const pacienteId = currentDetailId;

    const data = {
        pac_exp_sistematica: document.getElementById('pac_exp_sistematica')?.checked ? 1 : 0,
        pac_exp_asistematica: document.getElementById('pac_exp_asistematica')?.checked ? 1 : 0,
        pac_ninguna_exp: document.getElementById('pac_ninguna_exp')?.checked ? 1 : 0,
        padre_exp_sistematica: document.getElementById('padre_exp_sistematica')?.checked ? 1 : 0,
        padre_exp_asistematica: document.getElementById('padre_exp_asistematica')?.checked ? 1 : 0,
        padre_ninguna_exp: document.getElementById('padre_ninguna_exp')?.checked ? 1 : 0,
        madre_exp_sistematica: document.getElementById('madre_exp_sistematica')?.checked ? 1 : 0,
        madre_exp_asistematica: document.getElementById('madre_exp_asistematica')?.checked ? 1 : 0,
        madre_ninguna_exp: document.getElementById('madre_ninguna_exp')?.checked ? 1 : 0,
        hermanos_exp_sistematica: document.getElementById('hermanos_exp_sistematica')?.checked ? 1 : 0,
        hermanos_exp_asistematica: document.getElementById('hermanos_exp_asistematica')?.checked ? 1 : 0,
        hermanos_ninguna_exp: document.getElementById('hermanos_ninguna_exp')?.checked ? 1 : 0,
        hijos_exp_sistematica: document.getElementById('hijos_exp_sistematica')?.checked ? 1 : 0,
        hijos_exp_asistematica: document.getElementById('hijos_exp_asistematica')?.checked ? 1 : 0,
        hijos_ninguna_exp: document.getElementById('hijos_ninguna_exp')?.checked ? 1 : 0,
        conyuge_exp_sistematica: document.getElementById('conyuge_exp_sistematica')?.checked ? 1 : 0,
        conyuge_exp_asistematica: document.getElementById('conyuge_exp_asistematica')?.checked ? 1 : 0,
        conyuge_ninguna_exp: document.getElementById('conyuge_ninguna_exp')?.checked ? 1 : 0,
    };

    // Agregar Pasado items
    for (let i = 1; i <= 12; i++) {
        data[`pasado_item${i}`] = document.getElementById(`pasado_item${i}`)?.value || null;
    }

    // Agregar Influencia items
    ['primera_infancia', 'adolescencia', 'juventud'].forEach(etapa => {
        for (let i = 1; i <= 6; i++) {
            data[`${etapa}_item${i}`] = document.getElementById(`${etapa}_item${i}`)?.value || null;
        }
    });

    // Agregar Historia Actual items
    for (let i = 1; i <= 8; i++) {
        data[`historia_actual_item${i}`] = document.getElementById(`historia_actual_item${i}`)?.value || null;
    }

    try {
        const response = await fetch(`${API}/ficha-musicoterapeutica/${pacienteId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        if (response.ok) {
            alert('✅ Ficha musicoterapéutica guardada');
            await cargarFichaMusical(pacienteId);
            toggleEditFichaMusical();
        } else {
            alert('❌ Error al guardar');
        }
    } catch (e) {
        console.error('Error:', e);
        alert('❌ Error: ' + e.message);
    }
}

// ==================== TRACKPAD GESTURE SUPPORT ====================
// Soporte COMPLETO para gestos del trackpad de MacBook Pro
// Funciona con GestureEvent (Safari/Chrome en macOS) y wheel events

let currentZoom = 1;
let lastWheelTime = 0;
let lastWheelDeltaY = 0;
let lastWheelDeltaX = 0;

const ZOOM_THRESHOLD = 0.1;

// Función auxiliar para navegar entre paneles principales
function navigateMainPanel(direction) {
    const mainPanels = ['inicio', 'pacientes', 'proyectos', 'tareas', 'sesiones', 'guiones'];
    const currentIndex = mainPanels.indexOf(currentPanel);

    if (currentIndex === -1) return;

    let newIndex = currentIndex + direction;
    if (newIndex < 0) newIndex = mainPanels.length - 1;
    if (newIndex >= mainPanels.length) newIndex = 0;

    navigateTo(mainPanels[newIndex]);
}

// Función para hacer zoom
function applyZoom(scale) {
    const main = document.querySelector('main') || document.body;
    currentZoom = Math.max(0.7, Math.min(2, scale));
    main.style.transform = `scale(${currentZoom})`;
    main.style.transformOrigin = 'top center';
    console.log(`🔍 Zoom: ${(currentZoom * 100).toFixed(0)}%`);
}

// Función para resetear zoom
function resetZoom() {
    currentZoom = 1;
    const main = document.querySelector('main') || document.body;
    main.style.transform = 'scale(1)';
    console.log('↺ Zoom reset a 100%');
}

// ==================== DETECTOR UNIVERSAL DE GESTOS ====================
// Debugging: muestra TODOS los eventos cuando haces el gesto

// ==================== SESIONES MUSICOTERAPIA ====================
async function renderSesionesMusicoterapia() {
    const response = await fetch('/api/sesiones-musicoterapia');
    const sesiones = await response.json();
    renderSesionesMusicoterapiaList(sesiones);
}

async function renderSesionesMusicoterapiaByTipo(tipo) {
    const tipoMap = {
        'Convencional': 'convencional',
        'Benenzon': 'benenzon',
        'Intervencion_Verbal': 'intervencion'
    };
    const tipoUrl = tipoMap[tipo] || tipo;
    const response = await fetch(`/api/sesiones-musicoterapia/${tipoUrl}`);
    const sesiones = await response.json();
    renderSesionesMusicoterapiaList(sesiones, tipo);
}

function renderSesionesMusicoterapiaList(sesiones, filtroTipo = null) {
    const container = document.getElementById('sesiones-musicoterapia-content');

    if (!sesiones || sesiones.length === 0) {
        container.innerHTML = '<p style="grid-column: 1/-1; text-align: center; padding: 40px; color: #999;">No hay sesiones</p>';
        return;
    }

    let filtered = sesiones;
    if (filtroTipo) {
        filtered = sesiones.filter(s => s.tipo === filtroTipo);
    }

    // Cambiar a grid layout
    container.style.display = 'grid';
    container.style.gridTemplateColumns = 'repeat(auto-fill, minmax(200px, 1fr))';
    container.style.gap = '16px';
    container.style.padding = '20px';

    container.innerHTML = filtered.map(sesion => {
        const nombreLimpio = sesion.nombre.trim();
        const nombreEscapado = nombreLimpio.replace(/'/g, "\\'").replace(/"/g, '&quot;');

        // Colores de fondo por tipo
        const coloresFondo = {
            'Convencional': 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            'Benenzon': 'linear-gradient(135deg, #16a765 0%, #0d8659 100%)',
            'Intervencion_Verbal': 'linear-gradient(135deg, #f56565 0%, #c53030 100%)'
        };

        return `
        <div style="
            aspect-ratio: 1;
            background: ${coloresFondo[sesion.tipo] || coloresFondo['Convencional']};
            border-radius: 12px;
            padding: 16px;
            cursor: pointer;
            transition: all 0.3s ease;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            color: white;
            box-shadow: 0 4px 12px rgba(0,0,0,0.1);
            position: relative;
            overflow: hidden;
        "
             onclick="mostrarDetalleSesion(${sesion.id}, '${nombreEscapado}', '${sesion.tipo}')"
             onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 8px 24px rgba(0,0,0,0.2)'"
             onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 4px 12px rgba(0,0,0,0.1)'">

            <!-- Fondo decorativo -->
            <div style="position: absolute; top: -50%; right: -20%; width: 150px; height: 150px; background: rgba(255,255,255,0.1); border-radius: 50%; pointer-events: none;"></div>

            <!-- Contenido -->
            <div style="position: relative; z-index: 1;">
                <p style="margin: 0 0 8px 0; font-size: 11px; opacity: 0.8; text-transform: uppercase; letter-spacing: 0.5px;">
                    ${formatearTipo(sesion.tipo)}
                </p>
                <h3 style="margin: 0; font-size: 15px; font-weight: 600; line-height: 1.3;">
                    ${nombreLimpio}
                </h3>
            </div>

            <div style="position: relative; z-index: 1; text-align: right;">
                <p style="margin: 0; font-size: 10px; opacity: 0.8;">ID: #${sesion.id}</p>
                <p style="margin: 4px 0 0 0; font-size: 12px;">👆 Click para abrir</p>
            </div>
        </div>
    `;
    }).join('');
}

function extraerVideoIdYoutube(url) {
    let videoId = null;
    if (url.includes('youtube.com/watch')) {
        const match = url.match(/v=([^&]+)/);
        if (match) videoId = match[1];
    } else if (url.includes('youtu.be/')) {
        const match = url.match(/youtu\.be\/([^\?&]+)/);
        if (match) videoId = match[1];
    }
    return videoId;
}

function abrirEnlaceEnModal(url) {
    let iframeHtml = '';
    let titulo = url.substring(0, 40) + '...';

    const videoId = extraerVideoIdYoutube(url);
    if (videoId) {
        const urlEmbed = `https://www.youtube.com/embed/${videoId}`;
        titulo = '▶️ Video de YouTube';
        iframeHtml = `<iframe src="${urlEmbed}" style="width: 100%; height: 100%; border: none; border-radius: 6px;" allowfullscreen></iframe>`;
    } else {
        iframeHtml = `<iframe src="${url}" style="width: 100%; height: 100%; border: none; border-radius: 6px;"></iframe>`;
    }

    // Crear ventana flotante
    const ventanaId = 'ventana-flotante-' + Date.now();
    const ventana = document.createElement('div');
    ventana.id = ventanaId;
    ventana.style.cssText = `
        position: fixed;
        right: 20px;
        bottom: 20px;
        width: 480px;
        height: 320px;
        background: white;
        border-radius: 12px;
        box-shadow: 0 8px 32px rgba(0,0,0,0.2);
        z-index: 99999;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        cursor: move;
    `;

    ventana.innerHTML = `
        <div style="
            background: #667eea;
            color: white;
            padding: 12px 16px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            cursor: move;
            user-select: none;
        " class="ventana-header-${ventanaId}">
            <span style="font-weight: bold; font-size: 14px;">${titulo}</span>
            <button onclick="document.getElementById('${ventanaId}').remove()" style="
                background: rgba(255,255,255,0.3);
                border: none;
                color: white;
                padding: 4px 8px;
                border-radius: 4px;
                cursor: pointer;
                font-size: 18px;
            ">✕</button>
        </div>
        <div style="flex: 1; overflow: hidden;">
            ${iframeHtml}
        </div>
    `;

    document.body.appendChild(ventana);

    // Hacer la ventana arrastrable
    let isMoving = false;
    let offsetX, offsetY;

    ventana.addEventListener('mousedown', (e) => {
        if (e.target.closest(`.ventana-header-${ventanaId}`)) {
            isMoving = true;
            offsetX = e.clientX - ventana.offsetLeft;
            offsetY = e.clientY - ventana.offsetTop;
            e.preventDefault();
        }
    });

    document.addEventListener('mousemove', (e) => {
        if (isMoving) {
            ventana.style.left = (e.clientX - offsetX) + 'px';
            ventana.style.top = (e.clientY - offsetY) + 'px';
            ventana.style.right = 'auto';
            ventana.style.bottom = 'auto';
        }
    });

    document.addEventListener('mouseup', () => {
        isMoving = false;
    });
}

function cerrarDetalleSesion(panelId) {
    document.getElementById(panelId)?.remove();
    document.body.style.overflow = 'auto';
    navigateTo('sesiones-musicoterapia');
}

async function mostrarDetalleSesion(id, nombre, tipo) {
    // Prevenir scroll
    window.scrollTo(0, 0);
    document.body.style.overflow = 'hidden';

    // Obtener contenido completo de la sesión
    const response = await fetch(`/api/sesiones-musicoterapia/detalle/${id}`);
    const sesion = await response.json();

    // Convertir markdown a HTML básico
    let contenidoHtml = sesion.contenido || '(Sin contenido)';

    // Convertir URLs en enlaces clickeables ANTES de convertir markdown
    contenidoHtml = contenidoHtml.replace(
        /(https?:\/\/[^\s\)\]\n]+)/g,
        function(match) {
            return '<a href="' + match + '" style="color: #667eea; text-decoration: underline; font-weight: 500; cursor: pointer;">' + match + '</a>';
        }
    );

    // Convertir saltos de línea
    contenidoHtml = contenidoHtml
        .replace(/^### (.+)$/gm, '<h3 style="margin-top: 20px; margin-bottom: 10px; color: #333;">$1</h3>')
        .replace(/^## (.+)$/gm, '<h2 style="margin-top: 25px; margin-bottom: 12px; color: #222;">$1</h2>')
        .replace(/^# (.+)$/gm, '<h1 style="margin-top: 30px; margin-bottom: 15px; color: #111;">$1</h1>')
        .replace(/^\d+\. (.+)$/gm, '<li style="margin: 5px 0; margin-left: 20px;">$1</li>')
        .replace(/^• (.+)$/gm, '<li style="margin: 5px 0; margin-left: 20px;">$1</li>')
        .replace(/\n\n/g, '</p><p style="margin: 15px 0; line-height: 1.6;">')
        .replace(/\n/g, '<br>');

    if (!contenidoHtml.startsWith('<h') && !contenidoHtml.startsWith('<p')) {
        contenidoHtml = '<p style="margin: 15px 0; line-height: 1.6;">' + contenidoHtml;
    }
    if (!contenidoHtml.endsWith('</p>')) {
        contenidoHtml += '</p>';
    }

    const panelId = 'sesion-panel-' + id;
    const contenedorId = 'contenedor-' + id;
    const guardadoId = 'estado-guardado-' + id;

    const detalle = `
        <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: white; z-index: 1000; display: flex; flex-direction: column;" id="${panelId}">
            <!-- Header -->
            <div style="background: linear-gradient(135deg, ${getTipoColor(tipo)}, ${getTipoColor(tipo)}dd); color: white; padding: 20px 30px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
                <div>
                    <h1 style="margin: 0 0 5px 0; font-size: 28px;">${nombre}</h1>
                    <p style="margin: 0; font-size: 14px; opacity: 0.9;">
                        <strong>${formatearTipo(tipo)}</strong> • ID: #${id}
                        <span id="${guardadoId}" style="margin-left: 20px; font-size: 12px; display: none;">💾 Guardando...</span>
                    </p>
                </div>
                <button onclick="cerrarDetalleSesion('${panelId}');" style="background: rgba(255,255,255,0.2); border: none; padding: 12px 16px; border-radius: 8px; cursor: pointer; font-size: 24px; color: white;">✕</button>
            </div>

            <!-- Contenido Editable -->
            <div style="flex: 1; overflow-y: auto; padding: 40px; max-width: 1200px; margin: 0 auto; width: 100%;">
                <div id="${contenedorId}"
                     contenteditable="true"
                     spellcheck="true"
                     style="font-size: 16px; color: #333; line-height: 1.9; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; outline: none; padding: 10px; border-radius: 4px;"
                     data-sesion-id="${id}"
                     data-guardado-id="${guardadoId}">
                    ${contenidoHtml}
                </div>
            </div>

            <!-- Footer -->
            <div style="background: #f8f9fb; padding: 20px 30px; display: flex; gap: 10px; justify-content: flex-end; border-top: 1px solid #eee;">
                <button onclick="copiarSesion('${nombre.replace(/'/g, "\\'")}')" style="background: #667eea; color: white; border: none; padding: 12px 24px; border-radius: 6px; cursor: pointer; font-weight: bold;">📋 Copiar Nombre</button>
                <button onclick="cerrarDetalleSesion('${panelId}');" style="background: #999; color: white; border: none; padding: 12px 24px; border-radius: 6px; cursor: pointer; font-weight: bold;">Cerrar</button>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', detalle);

    // Manejador de clicks para enlaces en el contenido editable
    const contenedor = document.getElementById(contenedorId);
    contenedor.addEventListener('click', function(e) {
        if (e.target.tagName === 'A') {
            e.preventDefault();
            e.stopPropagation();
            const url = e.target.href;
            abrirEnlaceEnModal(url);
        }
    });
}

function copiarSesion(nombre) {
    navigator.clipboard.writeText(nombre);
    alert('✓ Nombre de sesión copiado: ' + nombre);
}

let timerGuardado = {};

document.addEventListener('input', function(e) {
    const contenedor = e.target;
    if (contenedor.contentEditable !== 'true') return;

    const sesionId = contenedor.getAttribute('data-sesion-id');
    const guardadoId = contenedor.getAttribute('data-guardado-id');

    if (!sesionId) return;

    // Mostrar indicador
    const indicador = document.getElementById(guardadoId);
    if (indicador) indicador.style.display = 'inline';

    // Cancelar timer anterior
    if (timerGuardado[sesionId]) clearTimeout(timerGuardado[sesionId]);

    // Nuevo timer - guardar después de 2 segundos de inactividad
    timerGuardado[sesionId] = setTimeout(() => {
        const nuevoContenido = contenedor.innerText;

        fetch(`/api/sesiones-musicoterapia/${sesionId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                contenido: nuevoContenido
            })
        })
        .then(response => {
            if (response.ok) {
                if (indicador) {
                    indicador.textContent = '✓ Guardado';
                    indicador.style.color = '#28a745';
                    setTimeout(() => {
                        indicador.style.display = 'none';
                    }, 2000);
                }
            }
        })
        .catch(error => {
            console.error('Error:', error);
            if (indicador) {
                indicador.textContent = '✗ Error';
                indicador.style.color = '#dc3545';
            }
        });
    }, 2000);
});

function getTipoColor(tipo) {
    const colores = {
        'Convencional': '#667eea',
        'Benenzon': '#16a765',
        'Intervencion_Verbal': '#f56565'
    };
    return colores[tipo] || '#999';
}

function formatearTipo(tipo) {
    const nombres = {
        'Convencional': 'Musicoterapia Convencional',
        'Benenzon': 'Musicoterapia Benenzon',
        'Intervencion_Verbal': 'Intervención Verbal'
    };
    return nombres[tipo] || tipo;
}

let gestureDebug = {
    isMonitoring: true,
    eventLog: [],
    lastEventTime: 0,
    wheelStartDeltaX: 0,
    wheelSequence: []
};

// Log de TODOS los eventos relevantes
const eventosAMonitorear = [
    'wheel', 'mousewheel', 'DOMMouseScroll',
    'gesturestart', 'gesturechange', 'gestureend',
    'mousedown', 'mouseup', 'mousemove',
    'touchstart', 'touchmove', 'touchend',
    'pointerdown', 'pointermove', 'pointerup'
];

eventosAMonitorear.forEach(eventName => {
    document.addEventListener(eventName, (e) => {
        if (!gestureDebug.isMonitoring) return;

        const now = Date.now();
        const timeSinceLast = now - gestureDebug.lastEventTime;

        let info = `[${eventName}]`;

        if (eventName === 'wheel') {
            info += ` deltaX=${e.deltaX.toFixed(0)}, deltaY=${e.deltaY.toFixed(0)}`;
            gestureDebug.wheelSequence.push({time: now, deltaX: e.deltaX});

            // Si es la primera vez en esta secuencia
            if (timeSinceLast > 500) {
                gestureDebug.wheelSequence = [{time: now, deltaX: e.deltaX}];
            }
        }
        if (eventName === 'gesturestart' || eventName === 'gesturechange') {
            info += ` scale=${e.scale?.toFixed(2)}, rotation=${e.rotation?.toFixed(1)}°`;
        }

        console.log(info);
        gestureDebug.lastEventTime = now;
    }, true); // Usar capture para detectar todo
});

console.log('🔍 MONITORING ACTIVO: Haz el gesto de 3 dedos izquierda/derecha y dime qué ves');
console.log('📋 Eventos monitoreados: wheel, gesture*, mouse*, touch*, pointer*');

// También soportar GestureEvent para rotación/zoom (si disponible)
let isGestureActive = false;
document.addEventListener('gesturestart', (e) => {
    isGestureActive = true;
}, { passive: true });

document.addEventListener('gesturechange', (e) => {
    if (!isGestureActive) return;

    // Scale > 1 = zoom in, scale < 1 = zoom out
    const scaleDelta = e.scale - 1;
    if (Math.abs(scaleDelta) > ZOOM_THRESHOLD) {
        applyZoom(currentZoom + scaleDelta);
    }
}, { passive: true });

document.addEventListener('gestureend', () => {
    isGestureActive = false;
}, { passive: true });

// ==================== ATAJOS DE TECLADO ====================
// Atajos alternativos para usuarios que prefieren teclado

document.addEventListener('keydown', (e) => {
    // Alt + Flecha Izquierda = Atrás
    if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        goBack();
        console.log('⌨️ Alt+← : Atrás');
    }
    // Alt + Flecha Derecha = Adelante
    else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        navigateMainPanel(1);
        console.log('⌨️ Alt+→ : Adelante');
    }
    // Alt + Flecha Arriba = Inicio
    else if (e.altKey && e.key === 'ArrowUp') {
        e.preventDefault();
        navigateTo('inicio');
        console.log('⌨️ Alt+↑ : Inicio');
    }
    // Alt + Flecha Abajo = Pacientes
    else if (e.altKey && e.key === 'ArrowDown') {
        e.preventDefault();
        navigateTo('pacientes');
        console.log('⌨️ Alt+↓ : Pacientes');
    }
    // Alt + Z = Reset Zoom
    else if (e.altKey && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        resetZoom();
        console.log('⌨️ Alt+Z : Reset Zoom');
    }
    // Alt + + = Zoom In
    else if (e.altKey && (e.key === '+' || e.key === '=')) {
        e.preventDefault();
        applyZoom(currentZoom * 1.1);
        console.log('⌨️ Alt++ : Zoom In');
    }
    // Alt + - = Zoom Out
    else if (e.altKey && e.key === '-') {
        e.preventDefault();
        applyZoom(currentZoom * 0.9);
        console.log('⌨️ Alt+- : Zoom Out');
    }
}, false);

// Agregar indicador en la consola
console.log('%c🎯 GESTOS DEL TRACKPAD ACTIVADOS (macOS)', 'color: #2ecc71; font-size: 14px; font-weight: bold;');
console.log('%c2 DEDOS SWIPE: ← Sección anterior | → Sección siguiente | ↑ Atrás | ↓ Adelante', 'color: #3498db');
console.log('%c2 DEDOS PINCH: Zoom in/out', 'color: #3498db');
console.log('%cCTRL + SCROLL: Zoom in/out', 'color: #1abc9c');
console.log('%c⌨️ ATAJOS ALTERNATIVOS:', 'color: #f39c12; font-weight: bold;');
console.log('%cAlt+← : Atrás | Alt+→ : Adelante | Alt+↑ : Inicio | Alt+↓ : Pacientes', 'color: #f39c12');
console.log('%cAlt+Z : Reset Zoom | Alt++ : Zoom In | Alt+- : Zoom Out', 'color: #f39c12');

