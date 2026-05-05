// ─── TRADUCCIONES ─────────────────────────────────────────
const TIPOS = [
  'normal','fire','water','electric','grass','ice',
  'fighting','poison','ground','flying','psychic','bug',
  'rock','ghost','dragon','dark','steel','fairy'
]

const NOMBRES_ES = {
  normal:'Normal', fire:'Fuego', water:'Agua', electric:'Eléctrico',
  grass:'Planta', ice:'Hielo', fighting:'Lucha', poison:'Veneno',
  ground:'Tierra', flying:'Volador', psychic:'Psíquico', bug:'Bicho',
  rock:'Roca', ghost:'Fantasma', dragon:'Dragón', dark:'Siniestro',
  steel:'Acero', fairy:'Hada'
}

const STATS_ES = {
  hp: 'PS',
  attack: 'Ataque',
  defense: 'Defensa',
  'special-attack': 'Atq. Esp',
  'special-defense': 'Def. Esp',
  speed: 'Velocidad'
}

// ─── REFERENCIAS DOM ──────────────────────────────────────
const formulario  = document.getElementById('formulario')
const inputNombre = document.getElementById('nombre')
const estado      = document.getElementById('estado')
const resultados  = document.getElementById('resultados')
const paginacion  = document.getElementById('paginacion')
const tiposGrid   = document.getElementById('tipos-grid')
const modalOverlay = document.getElementById('modal-overlay')
const modalContenido = document.getElementById('modal-contenido')
const btnCerrar   = document.getElementById('modal-cerrar')

// ─── ESTADO GLOBAL ────────────────────────────────────────
let tipoActivo   = null
let paginaActual = 1
let totalPaginas = 1
let modoActual   = 'lista'  // 'lista' | 'busqueda' | 'tipo'
const cache      = {}

// ─── CREAR BOTONES DE TIPO ────────────────────────────────
TIPOS.forEach(tipo => {
  const btn = document.createElement('button')
  btn.className   = `tipo-btn tipo-${tipo}`
  btn.textContent = NOMBRES_ES[tipo]
  btn.dataset.tipo = tipo
  btn.addEventListener('click', () => seleccionarTipo(tipo))
  tiposGrid.appendChild(btn)
})

// ─── SELECCIONAR TIPO ─────────────────────────────────────
function seleccionarTipo(tipo) {
  // Si ya estaba activo, desactivar y volver a la lista general
  if (tipoActivo === tipo) {
    tipoActivo = null
    document.querySelectorAll('.tipo-btn').forEach(b => b.classList.remove('activo'))
    inputNombre.value = ''
    cargarListaGeneral(1)
    return
  }

  tipoActivo = tipo
  inputNombre.value = ''
  document.querySelectorAll('.tipo-btn').forEach(b => {
    b.classList.toggle('activo', b.dataset.tipo === tipo)
  })
  cargarPorTipo(tipo, 1)
}

// ─── HELPERS ──────────────────────────────────────────────
function setEstado(msg, esError = false) {
  estado.textContent = msg
  estado.className   = esError ? 'error' : ''
}

function mostrarLoader() {
  resultados.innerHTML = `
    <div class="loader">
      <span></span><span></span><span></span>
    </div>`
}

function ocultarPaginacion() {
  paginacion.innerHTML = ''
}

async function fetchJSON(url) {
  if (cache[url]) return cache[url]
  const res = await fetch(url)
  if (!res.ok) throw new Error('Error ' + res.status)
  const data = await res.json()
  cache[url] = data
  return data
}

// ─── LISTA GENERAL (todos los Pokémon) ────────────────────
async function cargarListaGeneral(pagina = 1) {
  modoActual   = 'lista'
  paginaActual = pagina
  mostrarLoader()
  ocultarPaginacion()

  try {
    const offset = (pagina - 1) * 24
    const data   = await fetchJSON(
      `https://pokeapi.co/api/v2/pokemon?limit=24&offset=${offset}`
    )

    totalPaginas = Math.ceil(data.count / 24)
    setEstado(`Mostrando ${data.results.length} de ${data.count} Pokémon`)

    await renderizarLista(data.results)
    renderizarPaginacion()
  } catch {
    setEstado('❌ No se pudo cargar la lista.', true)
    resultados.innerHTML = ''
  }
}

// ─── BÚSQUEDA POR NOMBRE O NÚMERO ─────────────────────────
async function buscarPokemon(query) {
  if (!query) {
    cargarListaGeneral(1)
    return
  }

  modoActual = 'busqueda'
  ocultarPaginacion()
  mostrarLoader()
  setEstado('🌀 Buscando en la Pokédex…')

  try {
    const data = await fetchJSON(
      `https://pokeapi.co/api/v2/pokemon/${query.toLowerCase().trim()}`
    )

    setEstado('✅ ¡Pokémon encontrado!')
    resultados.innerHTML = ''
    const tarjeta = await crearTarjeta(data, 0)
    resultados.appendChild(tarjeta)
  } catch {
    setEstado('❌ No se encontró ese Pokémon.', true)
    resultados.innerHTML = ''
  }
}

// ─── FILTRAR POR TIPO ─────────────────────────────────────
async function cargarPorTipo(tipo, pagina = 1) {
  modoActual   = 'tipo'
  paginaActual = pagina
  mostrarLoader()
  ocultarPaginacion()
  setEstado('🌀 Cargando Pokémon del tipo…')

  try {
    const data  = await fetchJSON(`https://pokeapi.co/api/v2/type/${tipo}`)
    const todos = data.pokemon.map(p => p.pokemon)

    totalPaginas    = Math.ceil(todos.length / 24)
    const inicio    = (pagina - 1) * 24
    const pagina_   = todos.slice(inicio, inicio + 24)

    setEstado(`✅ ${todos.length} Pokémon de tipo ${NOMBRES_ES[tipo]}`)
    await renderizarLista(pagina_)
    renderizarPaginacion()
  } catch {
    setEstado('❌ Error cargando el tipo.', true)
    resultados.innerHTML = ''
  }
}

// ─── RENDERIZAR UNA LISTA DE POKÉMON ─────────────────────
async function renderizarLista(lista) {
  resultados.innerHTML = ''

  const peticiones = lista.map(p => fetchJSON(p.url).catch(() => null))
  const pokemones  = await Promise.all(peticiones)

  pokemones.forEach((p, i) => {
    if (!p) return
    crearTarjeta(p, i).then(tarjeta => resultados.appendChild(tarjeta))
  })
}

// ─── CREAR UNA TARJETA ────────────────────────────────────
async function crearTarjeta(p, indice) {
  const tipos   = p.types.map(t => t.type.name)
  const tipoMain = tipos[0]
  const num     = String(p.id).padStart(3, '0')
  const img     = p.sprites.other['official-artwork']?.front_default
               || p.sprites.front_default

  const tarjeta = document.createElement('div')
  tarjeta.className = 'tarjeta'
  tarjeta.style.animationDelay = `${indice * 50}ms`

  tarjeta.innerHTML = `
    <div class="tarjeta-header bg-${tipoMain}">
      <span class="tarjeta-num">#${num}</span>
      <img src="${img}" alt="${p.name}" loading="lazy"/>
    </div>
    <div class="tarjeta-cuerpo">
      <h2>${p.name}</h2>
      <div class="badges">
        ${tipos.map(t => `<span class="badge tipo-${t}">${NOMBRES_ES[t] || t}</span>`).join('')}
      </div>
      <div class="stats-mini">
        <div class="stat-mini-item">PS <strong>${p.stats[0].base_stat}</strong></div>
        <div class="stat-mini-item">Ataque <strong>${p.stats[1].base_stat}</strong></div>
        <div class="stat-mini-item">Defensa <strong>${p.stats[2].base_stat}</strong></div>
        <div class="stat-mini-item">Velocidad <strong>${p.stats[5].base_stat}</strong></div>
      </div>
    </div>
  `

  tarjeta.addEventListener('click', () => abrirModal(p))
  return tarjeta
}

// ─── ABRIR MODAL DE DETALLE ───────────────────────────────
function abrirModal(p) {
  const tipos    = p.types.map(t => t.type.name)
  const tipoMain = tipos[0]
  const num      = String(p.id).padStart(3, '0')
  const img      = p.sprites.other['official-artwork']?.front_default
                || p.sprites.front_default

  const statsHTML = p.stats.map(s => {
    const nombre = STATS_ES[s.stat.name] || s.stat.name
    const pct    = Math.round((s.base_stat / 255) * 100)
    const color  = s.base_stat >= 100 ? '#78c850'
                 : s.base_stat >= 60  ? '#6890f0'
                 : '#f08030'
    return `
      <div class="stat-barra-wrap">
        <span class="stat-barra-label">${nombre}</span>
        <span class="stat-barra-val">${s.base_stat}</span>
        <div class="barra-track">
          <div class="barra-fill" style="width:${pct}%; background:${color}"></div>
        </div>
      </div>`
  }).join('')

  const habilidades = p.abilities
    .map(a => a.ability.name.replace(/-/g, ' '))
    .join(', ')

  modalContenido.innerHTML = `
    <div class="modal-header">
      <div class="modal-img-wrap bg-${tipoMain}">
        <img src="${img}" alt="${p.name}"/>
      </div>
      <div class="modal-info">
        <div class="modal-num">#${num}</div>
        <h2>${p.name}</h2>
        <div class="badges">
          ${tipos.map(t => `<span class="badge tipo-${t}">${NOMBRES_ES[t] || t}</span>`).join('')}
        </div>
      </div>
    </div>

    <div class="modal-body">
      <div class="modal-seccion">
        <h3>Información</h3>
        <div class="datos-grid">
          <div class="dato">Altura<strong>${(p.height / 10).toFixed(1)} m</strong></div>
          <div class="dato">Peso<strong>${(p.weight / 10).toFixed(1)} kg</strong></div>
          <div class="dato">Exp. base<strong>${p.base_experience ?? '—'}</strong></div>
          <div class="dato">Habilidades<strong style="text-transform:capitalize">${habilidades}</strong></div>
        </div>
      </div>

      <div class="modal-seccion">
        <h3>Estadísticas base</h3>
        ${statsHTML}
      </div>
    </div>
  `

  modalOverlay.classList.remove('oculto')
}

// ─── CERRAR MODAL ─────────────────────────────────────────
function cerrarModal() {
  modalOverlay.classList.add('oculto')
}

btnCerrar.addEventListener('click', cerrarModal)
modalOverlay.addEventListener('click', e => {
  if (e.target === modalOverlay) cerrarModal()
})

// ─── PAGINACIÓN ───────────────────────────────────────────
function renderizarPaginacion() {
  if (totalPaginas <= 1) {
    paginacion.innerHTML = ''
    return
  }

  paginacion.innerHTML = `
    <button class="btn-pag" id="btnAnterior" ${paginaActual <= 1 ? 'disabled' : ''}>← Anterior</button>
    <span class="pag-info">Página ${paginaActual} / ${totalPaginas}</span>
    <button class="btn-pag" id="btnSiguiente" ${paginaActual >= totalPaginas ? 'disabled' : ''}>Siguiente →</button>
  `

  document.getElementById('btnAnterior').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    if (modoActual === 'lista') cargarListaGeneral(paginaActual - 1)
    else cargarPorTipo(tipoActivo, paginaActual - 1)
  })

  document.getElementById('btnSiguiente').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    if (modoActual === 'lista') cargarListaGeneral(paginaActual + 1)
    else cargarPorTipo(tipoActivo, paginaActual + 1)
  })
}

// ─── EVENTO: FORMULARIO DE BÚSQUEDA ──────────────────────
formulario.addEventListener('submit', e => {
  e.preventDefault()

  const query = inputNombre.value.trim()

  if (!query) {
    setEstado('⚠️ Ingresá un nombre o número de Pokémon.', true)
    return
  }

  // Desactivar filtro de tipo si había uno
  tipoActivo = null
  document.querySelectorAll('.tipo-btn').forEach(b => b.classList.remove('activo'))

  buscarPokemon(query)
})

// ─── INICIO ───────────────────────────────────────────────
cargarListaGeneral(1)