/** Datos que no salen de data/ ni de models/. Revísalos antes de exponer. */
export const FACTS = {
  tests: 132, // pytest
  mergedPrs: 21, // Pull Requests unidos a main
  apiRoutes: 9, // rutas en src/api/app.py
  run: { number: 46568101389, date: '30 de noviembre de 2026', seconds: 56, rows: 7043 }, // primera ejecución de Robot RPA
}

/** Equipos, en el orden en que exponen. La barra de abajo sale de aquí. */
export const TEAMS = [
  { id: 'datos', name: 'Limpieza y EDA', people: 'Bryan Abreu, Jhonfrer Villar y Leonis Matos', folder: 'src/cleaning', out: 'Datos limpios y hallazgos' },
  { id: 'modelos', name: 'Modelos', people: 'Anabel Doñe, María de los Ángeles y Teudys Pérez', folder: 'src/modeling', out: 'Segmentos y modelo de churn' },
  { id: 'rpa', name: 'RPA', people: 'Samuel Rodriguez, Eilhard Molina y Hansliery Sanchez', folder: 'src/rpa', out: 'Robot que trae y valida los datos' },
  { id: 'web', name: 'API y Web', people: 'Michael Pimentel, Christopher Pujols, Joan Acosta y Tancredi Serrano', folder: 'src/api y web', out: 'API, página web y GitHub Actions' },
  { id: 'dashboard', name: 'Power BI', people: 'José Ventura, Morehily Aquino, Elaine Medina y Ashly Decena', folder: 'dashboard', out: 'Dashboard de 3 páginas' },
]

/** Colores de los segmentos: los del modo oscuro de la web (--seg-1 a --seg-4), por id. */
export const SEGMENT_COLORS = ['#7471F0', '#A08F22', '#C9559A', '#3F98D6']

/** Dashboard. Cuando la página "Modelo de riesgo" esté terminada, cambia riskPageReady a true.
 *  Para mostrar capturas, guárdalas en public/dashboard/ y escribe su nombre en "image". */
export const DASHBOARD = {
  riskPageReady: false,
  pages: [
    { name: 'Perfil y comportamiento', question: '¿Quiénes son nuestros clientes?', items: ['Clientes, activos, perdidos e ingresos', 'Internet, antigüedad y método de pago', 'Filtros por género y adulto mayor'], image: '' },
    { name: 'Factor de abandono', question: '¿Con qué se relaciona que se vayan?', items: ['Contrato por antigüedad, en una matriz', 'Método de pago e internet', 'Abandono según el cargo mensual'], image: '' },
    { name: 'Modelo de riesgo', question: '¿A quién hay que llamar?', items: ['Clientes y abandono por segmento', 'Activos por nivel de riesgo e ingreso en riesgo', 'Los 10 clientes con más riesgo'], image: '' },
  ],
}
