import { useEffect, useRef, useState } from 'react'
import { collection, addDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../lib/firebaseClient'

// ============================================
// FORMULARIO PÚBLICO PARA NOVIOS — /formulario
// Lo llenan los novios desde su celular, sin iniciar sesión.
// Cada respuesta se guarda en Firestore, colección "formularios",
// y la ves en el panel de admin (botón "Formularios").
// Mientras lo llenan, se guarda un borrador en su navegador,
// por si cierran la página y regresan después.
// ============================================

const WHATSAPP_ARIA = '526444205030'
const CLAVE_BORRADOR = 'aria-formulario-borrador-v2'

const ESTILOS = ['Elegante', 'Romántico', 'Minimalista', 'Moderno', 'Rústico', 'Boho', 'Clásico', 'Playa', 'Campestre', 'Vintage']
const MEDIOS_RSVP = ['En la misma invitación (link)', 'WhatsApp', 'Llamada']

// Botones rápidos para agregar eventos al itinerario.
// diaDespues: 1 = se sugiere el día siguiente a la boda (ej. postboda)
const EVENTOS_RAPIDOS = [
  { nombre: 'Ceremonia religiosa' },
  { nombre: 'Ceremonia civil' },
  { nombre: 'Recepción · Cóctel' },
  { nombre: 'Banquete · Cena' },
  { nombre: 'Fiesta' },
  { nombre: 'After' },
  { nombre: 'Postboda', diaDespues: 1 },
]

const ROLES_PADRINOS = ['Velación', 'Anillos', 'Arras', 'Lazo', 'Biblia y rosario', 'Ramo', 'Cojines', 'Brindis', 'Pastel']

const nuevoId = () => Math.random().toString(36).slice(2, 9)
const ladoVacio = () => ({ madre: '', padre: '', madrinas: [''], padrinos: [''] })

const VACIO = {
  novio_1: '', novio_2: '', whatsapp: '', correo: '',
  fecha_boda: '', ciudad: '', estado_mx: '',
  frase: '', vestimenta: '', colores_prohibidos: '', notas_generales: '',
  // Cuéntanos de tu estilo
  estilos: [], estilo_otro: '', tema: '',
  colores: [], colores_texto: '',
  flores_figuras: '', no_quieren: '', link_referencias: '', invitacion_referencia: '', hashtag: '',
  // Padres y padrinos
  familia_1: ladoVacio(), familia_2: ladoVacio(),
  padrinos_ceremonia: [],
  // Fotos de sesión
  link_fotos: '', fotos_estado: '', fotos_notas: '',
  // Itinerario
  itinerario: [],
  // Confirmación
  fecha_limite_rsvp: '', medios_rsvp: [], ninos: '', invitados_aprox: '',
  // Regalos
  regalo_tienda: false, tiendas: [{ nombre: '', url: '' }],
  regalo_deposito: false, banco: '', titular: '', cuenta: '', clabe: '',
  regalo_sobres: false, texto_regalos: '',
  algo_mas: '',
}

function leerBorrador() {
  try {
    const t = localStorage.getItem(CLAVE_BORRADOR)
    return t ? { ...VACIO, ...JSON.parse(t) } : VACIO
  } catch { return VACIO }
}

// ---------- Links de mapas ----------
// Aceptamos links cortos (maps.app.goo.gl, goo.gl/maps) y largos
// (google.com/maps/..., maps.google.com/...), y también Waze.
// Si pegan el texto que comparte el celular ("Hacienda Las Palmas
// https://maps.app.goo.gl/..."), nos quedamos solo con el link.
function limpiarLink(texto) {
  const m = String(texto).match(/https?:\/\/\S+/i)
  return m ? m[0] : texto
}
function tipoDeMapa(url) {
  if (!url) return null
  if (/^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs)\//i.test(url)) return 'Google Maps'
  if (/^https?:\/\/((www\.|maps\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)/i.test(url)) return 'Google Maps'
  if (/^https?:\/\/(www\.|ul\.)?waze\.com\//i.test(url)) return 'Waze'
  return 'otro'
}

// Ordena eventos por fecha y hora; los que no tienen fecha/hora van al final
function ordenarEventos(lista) {
  const clave = (e) => `${e.fecha || '9999-99-99'}T${e.hora || '99:99'}`
  return [...lista].sort((a, b) => clave(a).localeCompare(clave(b)))
}
function sumarDias(iso, n) {
  if (!iso) return ''
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10)
}
function diaBonito(iso) {
  if (!iso) return ''
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d)).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
}

export default function FormularioBoda() {
  const [d, setD] = useState(leerBorrador)
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { document.title = 'Cuéntanos sobre tu boda · Aria Eventos' }, [])

  useEffect(() => {
    if (enviado) return
    try { localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(d)) } catch { /* sin almacenamiento */ }
  }, [d, enviado])

  // ---------- ayudantes para cambiar datos ----------
  const set = (campo) => (e) => {
    const v = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e
    setD(prev => ({ ...prev, [campo]: v }))
  }
  const alternar = (campo, valor) => setD(prev => ({
    ...prev,
    [campo]: prev[campo].includes(valor) ? prev[campo].filter(x => x !== valor) : [...prev[campo], valor],
  }))
  const setFila = (lista, i, campo) => (e) => setD(prev => ({
    ...prev,
    [lista]: prev[lista].map((f, j) => j === i ? { ...f, [campo]: e.target.value } : f),
  }))

  // Familias (padres y padrinos de cada lado)
  const setFam = (lado, campo) => (e) => setD(p => ({ ...p, [lado]: { ...p[lado], [campo]: e.target.value } }))
  const setFamLista = (lado, campo, i) => (e) => setD(p => ({
    ...p, [lado]: { ...p[lado], [campo]: p[lado][campo].map((x, j) => j === i ? e.target.value : x) },
  }))
  const agregarFamLista = (lado, campo) => setD(p => ({ ...p, [lado]: { ...p[lado], [campo]: [...p[lado][campo], ''] } }))
  const quitarFamLista = (lado, campo, i) => setD(p => ({ ...p, [lado]: { ...p[lado], [campo]: p[lado][campo].filter((_, j) => j !== i) } }))

  // Itinerario: se cambia por id (no por posición) porque la lista se reordena
  const setEvento = (id, campo, valor) => setD(p => ({ ...p, itinerario: p.itinerario.map(e => e.id === id ? { ...e, [campo]: valor } : e) }))
  const ordenarItinerario = () => setD(p => ({ ...p, itinerario: ordenarEventos(p.itinerario) }))
  function agregarEvento(base = {}) {
    setD(p => ({
      ...p,
      itinerario: ordenarEventos([...p.itinerario, {
        id: nuevoId(), nombre: base.nombre || '', fecha: sumarDias(p.fecha_boda, base.diaDespues || 0),
        hora: '', lugar: '', mapa: '',
      }]),
    }))
  }

  async function enviar(e) {
    e.preventDefault()
    setError('')
    if (!d.novio_1.trim() || !d.novio_2.trim() || !d.whatsapp.trim() || !d.fecha_boda) {
      setError('Por favor llena los nombres, el WhatsApp y la fecha de la boda (sección 01).')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    setEnviando(true)
    try {
      const limpiarLado = (l) => ({ ...l, madrinas: l.madrinas.filter(Boolean), padrinos: l.padrinos.filter(Boolean) })
      const datos = {
        ...d,
        familia_1: limpiarLado(d.familia_1),
        familia_2: limpiarLado(d.familia_2),
        padrinos_ceremonia: d.padrinos_ceremonia.filter(p => p.nombres),
        itinerario: ordenarEventos(d.itinerario.filter(f => f.nombre || f.hora || f.lugar || f.mapa)),
        tiendas: d.regalo_tienda ? d.tiendas.filter(t => t.nombre || t.url) : [],
        estado: 'nuevo',
        creado: serverTimestamp(),
      }
      await addDoc(collection(db, 'formularios'), datos)
      try { localStorage.removeItem(CLAVE_BORRADOR) } catch { /* nada */ }
      setEnviado(true)
      window.scrollTo({ top: 0 })
    } catch (err) {
      setError('No pudimos enviar tu formulario. Revisa tu conexión e intenta de nuevo.')
    }
    setEnviando(false)
  }

  if (enviado) {
    const msg = encodeURIComponent(`Hola, acabo de llenar el formulario de nuestra boda (${d.novio_1} & ${d.novio_2}). Les comparto nuestras referencias:`)
    return (
      <div className="fb">
        <Estilos />
        <div className="fb-wrap fb-gracias">
          <img src="/logo-aria.png" alt="Aria Eventos" className="fb-logo" />
          <p className="fb-kicker">¡Gracias!</p>
          <h1 className="fb-h1">Recibimos la información de su boda</h1>
          <p className="fb-sub">Nos pondremos en contacto con ustedes para empezar a diseñar su invitación.</p>
          {d.link_fotos && <p className="fb-sub"><strong>Recuerden:</strong> la carpeta de sus fotos debe estar pública (“Cualquier persona con el enlace”) para que podamos verlas.</p>}
          <p className="fb-sub">Si tienen imágenes de referencia o sus fotos de sesión y no las pusieron en un link, mándenlas por WhatsApp:</p>
          <a className="fb-btn" href={`https://wa.me/${WHATSAPP_ARIA}?text=${msg}`} target="_blank" rel="noreferrer">
            Enviar referencias por WhatsApp
          </a>
        </div>
      </div>
    )
  }

  const nombre1 = d.novio_1.trim().split(' ')[0] || 'Novia / Novio 1'
  const nombre2 = d.novio_2.trim().split(' ')[0] || 'Novio / Novia 2'

  return (
    <div className="fb">
      <Estilos />
      <form className="fb-wrap" onSubmit={enviar} noValidate>
        <header className="fb-header">
          <img src="/logo-aria.png" alt="Aria Eventos" className="fb-logo" />
          <h1 className="fb-h1">Cuéntanos sobre tu boda</h1>
          <p className="fb-sub">Mientras más nos compartas, más tuya será tu invitación. Tus respuestas se guardan en este celular mientras llenas, así que puedes continuar después.</p>
        </header>

        {error && <p className="fb-error">{error}</p>}

        {/* ---------- 01 DATOS ---------- */}
        <Seccion n="01" titulo="Datos de la boda">
          <Fila>
            <Campo etiqueta="Nombre de la novia / novio 1 *"><input value={d.novio_1} onChange={set('novio_1')} placeholder="Nombre completo" /></Campo>
            <Campo etiqueta="Nombre del novio / novia 2 *"><input value={d.novio_2} onChange={set('novio_2')} placeholder="Nombre completo" /></Campo>
          </Fila>
          <Fila>
            <Campo etiqueta="WhatsApp de contacto *"><input type="tel" inputMode="tel" value={d.whatsapp} onChange={set('whatsapp')} placeholder="10 dígitos" /></Campo>
            <Campo etiqueta="Correo electrónico"><input type="email" value={d.correo} onChange={set('correo')} placeholder="opcional" /></Campo>
          </Fila>
          <Fila tres>
            <Campo etiqueta="Fecha de la boda *"><input type="date" value={d.fecha_boda} onChange={set('fecha_boda')} /></Campo>
            <Campo etiqueta="Ciudad"><input value={d.ciudad} onChange={set('ciudad')} /></Campo>
            <Campo etiqueta="Estado"><input value={d.estado_mx} onChange={set('estado_mx')} /></Campo>
          </Fila>
          <Campo etiqueta="Una frase que los defina" ayuda="Una cita, versículo o frase propia para la invitación.">
            <textarea rows={2} value={d.frase} onChange={set('frase')} />
          </Campo>
          <Campo etiqueta="Código de vestimenta"><input value={d.vestimenta} onChange={set('vestimenta')} placeholder="Ej. Formal: vestido largo y traje" /></Campo>
          <Campo etiqueta="Colores que NO quieren que usen los invitados"><input value={d.colores_prohibidos} onChange={set('colores_prohibidos')} placeholder="Ej. blanco, rojo" /></Campo>
        </Seccion>

        {/* ---------- 02 ESTILO ---------- */}
        <Seccion n="02" titulo="Cuéntanos de tu estilo" sub="Sus gustos generales: cómo se imaginan su invitación y qué debe transmitir.">
          <Campo etiqueta="¿Qué estilo les gusta?" ayuda="Pueden elegir varios.">
            <div className="fb-chips">
              {ESTILOS.map(s => (
                <button type="button" key={s} className={`fb-chip ${d.estilos.includes(s) ? 'on' : ''}`} onClick={() => alternar('estilos', s)}>{s}</button>
              ))}
            </div>
            <input value={d.estilo_otro} onChange={set('estilo_otro')} placeholder="Otro estilo (opcional)" />
          </Campo>
          <Campo etiqueta="¿De qué debe tratar su invitación?" ayuda="La temática o inspiración: su historia, un lugar especial, la playa, la hacienda, algo que les guste mucho…">
            <textarea rows={3} value={d.tema} onChange={set('tema')} placeholder="Ej. Inspiración en colores arena y naturaleza; nos conocimos en la playa…" />
          </Campo>
          <Campo etiqueta="Colores de su boda" ayuda="Toquen un círculo para elegir el color, o sáquenlos de una foto. Pueden agregar hasta 6.">
            <div className="fb-colores">
              {d.colores.map((c, i) => (
                <span key={i} className="fb-color">
                  <input type="color" value={c} aria-label={`Color ${i + 1}`}
                    onChange={e => setD(p => ({ ...p, colores: p.colores.map((x, j) => j === i ? e.target.value : x) }))} />
                  <button type="button" className="fb-x" aria-label="Quitar color"
                    onClick={() => setD(p => ({ ...p, colores: p.colores.filter((_, j) => j !== i) }))}>×</button>
                </span>
              ))}
              {d.colores.length < 6 && (
                <button type="button" className="fb-mas" onClick={() => setD(p => ({ ...p, colores: [...p.colores, '#FFFFFF'] }))}>+</button>
              )}
            </div>
            <GoteroFoto
              lleno={d.colores.length >= 6}
              onColor={c => setD(p => p.colores.length >= 6 || p.colores.includes(c) ? p : ({ ...p, colores: [...p.colores, c] }))}
            />
            <input value={d.colores_texto} onChange={set('colores_texto')} placeholder="O descríbanlos: arena, verde olivo, dorado…" />
          </Campo>
          <Campo etiqueta="Flores, plantas o figuras que les gustaría ver"><input value={d.flores_figuras} onChange={set('flores_figuras')} placeholder="Eucalipto, rosas, olivo, luna, monograma…" /></Campo>
          <Campo etiqueta="¿Algo que definitivamente NO quieran en el diseño?"><input value={d.no_quieren} onChange={set('no_quieren')} /></Campo>
          <Campo etiqueta="Link de sus referencias visuales" ayuda="Una carpeta con su paleta, logotipo o monograma e invitaciones que les gusten (Google Drive, Pinterest…). También pueden mandarlas por WhatsApp al final.">
            <input type="url" inputMode="url" value={d.link_referencias} onChange={e => setD(p => ({ ...p, link_referencias: limpiarLink(e.target.value) }))} placeholder="https://" />
          </Campo>
          <Campo etiqueta="¿Alguna invitación de otra boda que les haya gustado?"><input value={d.invitacion_referencia} onChange={set('invitacion_referencia')} placeholder="Link o descripción" /></Campo>
          <Campo etiqueta="Hashtag de la boda (opcional)"><input value={d.hashtag} onChange={set('hashtag')} placeholder="#" /></Campo>
        </Seccion>

        {/* ---------- 03 PADRES Y PADRINOS ---------- */}
        <Seccion n="03" titulo="Padres y padrinos" sub="Así aparecerán en su invitación. Dejen vacío lo que no aplique.">
          {[['familia_1', nombre1], ['familia_2', nombre2]].map(([lado, nombre]) => (
            <div className="fb-familia" key={lado}>
              <p className="fb-familia-titulo">Familia de {nombre}</p>
              <Fila>
                <Campo etiqueta="Mamá"><input value={d[lado].madre} onChange={setFam(lado, 'madre')} placeholder="Nombre completo" /></Campo>
                <Campo etiqueta="Papá"><input value={d[lado].padre} onChange={setFam(lado, 'padre')} placeholder="Nombre completo" /></Campo>
              </Fila>
              {[['madrinas', 'Madrina'], ['padrinos', 'Padrino']].map(([campo, etiqueta]) => (
                <div className="fb-lista" key={campo}>
                  <span className="fb-label">{etiqueta}s</span>
                  {d[lado][campo].map((nom, i) => (
                    <div className="fb-lista-fila" key={i}>
                      <input value={nom} onChange={setFamLista(lado, campo, i)} placeholder={campo === 'madrinas' ? 'Nombre de la madrina' : 'Nombre del padrino'} />
                      {d[lado][campo].length > 1 && <button type="button" className="fb-quitar" onClick={() => quitarFamLista(lado, campo, i)}>Quitar</button>}
                    </div>
                  ))}
                  <button type="button" className="fb-mini" onClick={() => agregarFamLista(lado, campo)}>{campo === 'madrinas' ? '+ Otra madrina' : '+ Otro padrino'}</button>
                </div>
              ))}
            </div>
          ))}

          <div className="fb-familia">
            <p className="fb-familia-titulo">Padrinos de ceremonia <span className="fb-opcional">(opcional)</span></p>
            <p className="fb-ayuda" style={{ margin: '-.2rem 0 .3rem' }}>Velación, anillos, arras, lazo… Toquen uno para agregarlo.</p>
            <div className="fb-chips">
              {ROLES_PADRINOS.map(r => (
                <button type="button" key={r} className="fb-chip"
                  onClick={() => setD(p => ({ ...p, padrinos_ceremonia: [...p.padrinos_ceremonia, { rol: r, nombres: '' }] }))}>+ {r}</button>
              ))}
              <button type="button" className="fb-chip" onClick={() => setD(p => ({ ...p, padrinos_ceremonia: [...p.padrinos_ceremonia, { rol: '', nombres: '' }] }))}>+ Otro</button>
            </div>
            {d.padrinos_ceremonia.map((pc, i) => (
              <div className="fb-lista-fila fb-padrino-cer" key={i}>
                <input className="fb-rol" value={pc.rol} onChange={setFila('padrinos_ceremonia', i, 'rol')} placeholder="Padrinos de…" />
                <input value={pc.nombres} onChange={setFila('padrinos_ceremonia', i, 'nombres')} placeholder="Nombres (ej. Ana López y Luis Pérez)" />
                <button type="button" className="fb-quitar" onClick={() => setD(p => ({ ...p, padrinos_ceremonia: p.padrinos_ceremonia.filter((_, j) => j !== i) }))}>Quitar</button>
              </div>
            ))}
          </div>
        </Seccion>

        {/* ---------- 04 FOTOS ---------- */}
        <Seccion n="04" titulo="Sus fotos" sub="Las fotos de su sesión (preboda, compromiso…) que usaremos en el diseño de su invitación, como portada y galería.">
          <Campo etiqueta="¿Ya tienen sus fotos?">
            <div className="fb-chips">
              {['Sí, ya las tenemos', 'Aún no, las tendremos pronto', 'No haremos sesión'].map(op => (
                <button type="button" key={op} className={`fb-chip ${d.fotos_estado === op ? 'on' : ''}`} onClick={() => setD(p => ({ ...p, fotos_estado: p.fotos_estado === op ? '' : op }))}>{op}</button>
              ))}
            </div>
          </Campo>
          {d.fotos_estado !== 'No haremos sesión' && (
            <Campo etiqueta="Link de la carpeta con sus fotos" ayuda="Google Drive, WeTransfer, Dropbox, Google Fotos o el link que les mandó su fotógrafo. De preferencia en la mejor calidad (originales).">
              <input type="url" inputMode="url" value={d.link_fotos} onChange={e => setD(p => ({ ...p, link_fotos: limpiarLink(e.target.value) }))} placeholder="https://drive.google.com/…" />
            </Campo>
          )}
          {d.fotos_estado !== 'No haremos sesión' && (
            <div className="fb-aviso-caja">
              <strong>⚠️ Importante: hagan pública su carpeta</strong>
              <span>Si la carpeta es privada no podremos ver sus fotos. Antes de copiar el link:</span>
              <span>• <b>Google Drive:</b> Compartir → Acceso general → <b>“Cualquier persona con el enlace”</b> → Copiar vínculo.</span>
              <span>• <b>Google Fotos:</b> abran el álbum → Compartir → <b>Crear vínculo</b>.</span>
              <span>• <b>Dropbox / WeTransfer:</b> el link que generan ya funciona.</span>
            </div>
          )}
          <Campo etiqueta="¿Alguna foto favorita o indicación?" ayuda="Ej. “la del beso en la playa para la portada”, “no usar la #12”, “el fotógrafo nos las entrega el 20 de enero”.">
            <textarea rows={2} value={d.fotos_notas} onChange={set('fotos_notas')} />
          </Campo>
          <p className="fb-ayuda" style={{ margin: 0 }}>¿No tienen link? También pueden mandarnos sus fotos por WhatsApp al terminar el formulario.</p>
        </Seccion>

        {/* ---------- 05 ITINERARIO ---------- */}
        <Seccion n="05" titulo="Itinerario y lugares" sub="Agreguen todos los eventos que quieran (ceremonia, fiesta, after, postboda…). Se acomodan solos por día y hora.">
          {d.itinerario.length === 0 && (
            <p className="fb-vacio">Aún no hay eventos. Toquen uno de abajo para empezar.</p>
          )}
          {d.itinerario.map((ev, i) => {
            const nuevoDia = ev.fecha && ev.fecha !== d.itinerario[i - 1]?.fecha
            const mapa = tipoDeMapa(ev.mapa)
            return (
              <div key={ev.id}>
                {nuevoDia && <p className="fb-dia">{diaBonito(ev.fecha)}</p>}
                <div className="fb-evento">
                  <div className="fb-evento-top">
                    <input className="fb-evento-nombre" value={ev.nombre} onChange={e => setEvento(ev.id, 'nombre', e.target.value)} placeholder="Nombre del evento" />
                    <button type="button" className="fb-quitar" onClick={() => setD(p => ({ ...p, itinerario: p.itinerario.filter(x => x.id !== ev.id) }))}>Quitar</button>
                  </div>
                  <Fila>
                    <Campo etiqueta="Día"><input type="date" value={ev.fecha} onChange={e => setEvento(ev.id, 'fecha', e.target.value)} onBlur={ordenarItinerario} /></Campo>
                    <Campo etiqueta="Hora"><input type="time" value={ev.hora} onChange={e => setEvento(ev.id, 'hora', e.target.value)} onBlur={ordenarItinerario} /></Campo>
                  </Fila>
                  <Campo etiqueta="Lugar"><input value={ev.lugar} onChange={e => setEvento(ev.id, 'lugar', e.target.value)} placeholder="Nombre del lugar (ej. Hacienda Las Palmas)" /></Campo>
                  <Campo etiqueta="Link de Google Maps o Waze" ayuda="Sirve el link corto o el largo. Desde Maps: Compartir → Copiar enlace, y péguenlo aquí.">
                    <input type="url" inputMode="url" value={ev.mapa} onChange={e => setEvento(ev.id, 'mapa', limpiarLink(e.target.value))} placeholder="https://maps.app.goo.gl/…" />
                    {mapa && mapa !== 'otro' && <span className="fb-ok">✓ Link de {mapa}</span>}
                    {mapa === 'otro' && <span className="fb-aviso">Este link no parece de Google Maps o Waze; revísenlo.</span>}
                  </Campo>
                </div>
              </div>
            )
          })}
          <div className="fb-agregar-box">
            <span className="fb-label">Agregar evento</span>
            <div className="fb-chips">
              {EVENTOS_RAPIDOS.map(ev => (
                <button type="button" key={ev.nombre} className="fb-chip" onClick={() => agregarEvento(ev)}>+ {ev.nombre}</button>
              ))}
              <button type="button" className="fb-chip fb-chip-oscuro" onClick={() => agregarEvento()}>+ Otro evento</button>
            </div>
          </div>
        </Seccion>

        {/* ---------- 06 CONFIRMACIÓN ---------- */}
        <Seccion n="06" titulo="Confirmación de asistencia">
          <Fila>
            <Campo etiqueta="Fecha límite para confirmar"><input type="date" value={d.fecha_limite_rsvp} onChange={set('fecha_limite_rsvp')} /></Campo>
            <Campo etiqueta="Número aproximado de invitados"><input type="number" inputMode="numeric" min="0" value={d.invitados_aprox} onChange={set('invitados_aprox')} /></Campo>
          </Fila>
          <Campo etiqueta="¿Por qué medio confirman sus invitados?">
            <div className="fb-chips">
              {MEDIOS_RSVP.map(m => (
                <button type="button" key={m} className={`fb-chip ${d.medios_rsvp.includes(m) ? 'on' : ''}`} onClick={() => alternar('medios_rsvp', m)}>{m}</button>
              ))}
            </div>
          </Campo>
          <Campo etiqueta="¿La celebración es…?">
            <div className="fb-chips">
              {['Solo para adultos', 'Niños bienvenidos'].map(op => (
                <button type="button" key={op} className={`fb-chip ${d.ninos === op ? 'on' : ''}`} onClick={() => setD(p => ({ ...p, ninos: p.ninos === op ? '' : op }))}>{op}</button>
              ))}
            </div>
          </Campo>
        </Seccion>

        {/* ---------- 07 REGALOS ---------- */}
        <Seccion n="07" titulo="Mesa de regalos" sub="Marquen las opciones que quieran ofrecer. Pueden marcar más de una.">
          <Opcion checked={d.regalo_tienda} onChange={set('regalo_tienda')} titulo="Mesa en tienda departamental" detalle="Liverpool, Amazon, Palacio de Hierro…" />
          {d.regalo_tienda && (
            <div className="fb-sub-bloque">
              {d.tiendas.map((t, i) => (
                <Fila key={i}>
                  <Campo etiqueta="Tienda"><input value={t.nombre} onChange={setFila('tiendas', i, 'nombre')} /></Campo>
                  <Campo etiqueta="Link o número de evento"><input value={t.url} onChange={setFila('tiendas', i, 'url')} /></Campo>
                </Fila>
              ))}
              <button type="button" className="fb-mini" onClick={() => setD(p => ({ ...p, tiendas: [...p.tiendas, { nombre: '', url: '' }] }))}>+ Otra tienda</button>
            </div>
          )}
          <Opcion checked={d.regalo_deposito} onChange={set('regalo_deposito')} titulo="Depósito o transferencia" detalle="Se mostrará en la invitación para sus invitados." />
          {d.regalo_deposito && (
            <div className="fb-sub-bloque">
              <Fila>
                <Campo etiqueta="Banco"><input value={d.banco} onChange={set('banco')} /></Campo>
                <Campo etiqueta="Titular"><input value={d.titular} onChange={set('titular')} /></Campo>
              </Fila>
              <Fila>
                <Campo etiqueta="Número de tarjeta o cuenta"><input inputMode="numeric" value={d.cuenta} onChange={set('cuenta')} /></Campo>
                <Campo etiqueta="CLABE interbancaria"><input inputMode="numeric" value={d.clabe} onChange={set('clabe')} /></Campo>
              </Fila>
            </div>
          )}
          <Opcion checked={d.regalo_sobres} onChange={set('regalo_sobres')} titulo="Lluvia de sobres" detalle="Habrá un buzón para sobres el día del evento." />
          <Campo etiqueta="Texto para sus invitados sobre los regalos" ayuda="Si lo dejan vacío, nosotros les proponemos uno.">
            <textarea rows={3} value={d.texto_regalos} onChange={set('texto_regalos')} placeholder="Su presencia es nuestro mejor regalo…" />
          </Campo>
        </Seccion>

        {/* ---------- 08 ALGO MÁS ---------- */}
        <Seccion n="08" titulo="¿Algo más que quieran que sepamos?">
          <Campo etiqueta="Notas o detalles importantes para ustedes"><textarea rows={4} value={d.algo_mas} onChange={set('algo_mas')} /></Campo>
        </Seccion>

        {error && <p className="fb-error">{error}</p>}
        <button type="submit" className="fb-btn fb-enviar" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar formulario'}</button>
        <p className="fb-pie">Aria Eventos · Cd. Obregón, Sonora</p>
      </form>
    </div>
  )
}

// ---------- Sacar colores de una foto ----------
// La foto NO se sube a ningún lado: se abre solo en el celular de los novios.
// Tocan la foto y ese color se agrega; además sugerimos sus colores principales.
const aHex = (r, g, b) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase()

function coloresPrincipales(ctx, w, h, cuantos = 6) {
  const { data } = ctx.getImageData(0, 0, w, h)
  const cubetas = new Map()
  for (let i = 0; i < data.length; i += 16) { // 1 de cada 4 pixeles basta
    if (data[i + 3] < 128) continue
    const r = data[i] >> 4, g = data[i + 1] >> 4, b = data[i + 2] >> 4
    const k = (r << 8) | (g << 4) | b
    const c = cubetas.get(k) || { n: 0, r: 0, g: 0, b: 0 }
    c.n++; c.r += data[i]; c.g += data[i + 1]; c.b += data[i + 2]
    cubetas.set(k, c)
  }
  const ordenadas = [...cubetas.values()].sort((a, b) => b.n - a.n)
  const elegidos = []
  for (const c of ordenadas) {
    const col = [c.r / c.n, c.g / c.n, c.b / c.n].map(Math.round)
    // evitar colores casi iguales
    if (elegidos.every(e => Math.abs(e[0] - col[0]) + Math.abs(e[1] - col[1]) + Math.abs(e[2] - col[2]) > 60)) elegidos.push(col)
    if (elegidos.length >= cuantos) break
  }
  return elegidos.map(c => aHex(...c))
}

function GoteroFoto({ onColor, lleno }) {
  const lienzo = useRef(null)
  const archivo = useRef(null)
  const [hayFoto, setHayFoto] = useState(false)
  const [sugeridos, setSugeridos] = useState([])
  const [muestra, setMuestra] = useState(null) // { x, y, color }

  function cargar(e) {
    const f = e.target.files?.[0]
    if (!f) return
    const url = URL.createObjectURL(f)
    const img = new Image()
    img.onload = () => {
      const max = 900
      const esc = Math.min(1, max / Math.max(img.width, img.height))
      const c = lienzo.current
      c.width = Math.round(img.width * esc); c.height = Math.round(img.height * esc)
      const ctx = c.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      setSugeridos(coloresPrincipales(ctx, c.width, c.height))
      setMuestra(null)
      setHayFoto(true)
    }
    img.src = url
    e.target.value = ''
  }

  function tomarColor(ev) {
    const c = lienzo.current
    const r = c.getBoundingClientRect()
    const x = Math.round((ev.clientX - r.left) * c.width / r.width)
    const y = Math.round((ev.clientY - r.top) * c.height / r.height)
    const ctx = c.getContext('2d', { willReadFrequently: true })
    // promedio de un cuadrito de 5x5 para que no salga un pixel raro
    const x0 = Math.max(0, x - 2), y0 = Math.max(0, y - 2)
    const { data } = ctx.getImageData(x0, y0, 5, 5)
    let rr = 0, gg = 0, bb = 0, n = 0
    for (let i = 0; i < data.length; i += 4) { rr += data[i]; gg += data[i + 1]; bb += data[i + 2]; n++ }
    const color = aHex(Math.round(rr / n), Math.round(gg / n), Math.round(bb / n))
    setMuestra({ x: (ev.clientX - r.left) / r.width * 100, y: (ev.clientY - r.top) / r.height * 100, color })
    onColor(color)
  }

  return (
    <div className="fb-gotero">
      <input ref={archivo} type="file" accept="image/*" onChange={cargar} hidden />
      <div style={{ display: 'flex', gap: '1.1rem', flexWrap: 'wrap' }}>
        <button type="button" className="fb-mini" onClick={() => archivo.current?.click()}>
          {hayFoto ? '↺ Usar otra foto' : '🎨 Sacar colores de una foto'}
        </button>
        {/* Gotero de pantalla: solo existe en Chrome/Edge de computadora */}
        {typeof window !== 'undefined' && 'EyeDropper' in window && (
          <button type="button" className="fb-mini" onClick={async () => {
            try { const r = await new window.EyeDropper().open(); onColor(r.sRGBHex.toUpperCase()) } catch { /* canceló */ }
          }}>💧 Gotero (cualquier parte de la pantalla)</button>
        )}
      </div>
      {!hayFoto && <span className="fb-ayuda">Tip: tómenle captura de pantalla a algo que les guste (Pinterest, Instagram…) y súbanla aquí.</span>}
      <div style={{ display: hayFoto ? 'block' : 'none' }}>
        <p className="fb-ayuda" style={{ margin: '.2rem 0 .5rem' }}>
          {lleno ? 'Ya tienen 6 colores: quiten uno para agregar otro.' : 'Toquen la foto donde está el color que quieren, o elijan uno sugerido.'}
        </p>
        <div className="fb-gotero-foto">
          <canvas ref={lienzo} onClick={tomarColor} />
          {muestra && <span className="fb-gotero-punto" style={{ left: `${muestra.x}%`, top: `${muestra.y}%`, background: muestra.color }} />}
        </div>
        {sugeridos.length > 0 && (
          <div className="fb-colores" style={{ marginTop: '.6rem' }}>
            <span className="fb-ayuda" style={{ margin: 0 }}>Sugeridos:</span>
            {sugeridos.map(c => (
              <button type="button" key={c} className="fb-sugerido" style={{ background: c }} title={c} aria-label={`Agregar ${c}`} onClick={() => onColor(c)} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ---------- Piezas pequeñas de diseño ----------
function Seccion({ n, titulo, sub, children }) {
  return (
    <section className="fb-seccion">
      <p className="fb-kicker">Sección · {n}</p>
      <h2 className="fb-h2">{titulo}</h2>
      {sub && <p className="fb-sub fb-sub-sec">{sub}</p>}
      <div className="fb-campos">{children}</div>
    </section>
  )
}
function Fila({ tres, children }) {
  return <div className={`fb-fila ${tres ? 'tres' : ''}`}>{children}</div>
}
function Campo({ etiqueta, ayuda, children }) {
  return (
    <label className="fb-campo">
      <span className="fb-label">{etiqueta}</span>
      {ayuda && <span className="fb-ayuda">{ayuda}</span>}
      {children}
    </label>
  )
}
function Opcion({ checked, onChange, titulo, detalle }) {
  return (
    <label className={`fb-opcion ${checked ? 'on' : ''}`}>
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span><strong>{titulo}</strong><br /><small>{detalle}</small></span>
    </label>
  )
}

// Estilos propios de esta página (todo empieza con "fb-" para no chocar con el panel)
function Estilos() {
  return (
    <style>{`
      .fb { min-height: 100vh; background: #F7F4EC; color: #1C1C1C; font-family: var(--font-sans, 'Inter', sans-serif); padding: 0 0 4rem; }
      .fb-wrap { max-width: 640px; margin: 0 auto; padding: 2.5rem 1.25rem 0; }
      .fb-header { text-align: center; margin-bottom: 1.5rem; }
      .fb-logo { height: 34px; width: auto; margin: 0 auto 1.5rem; display: block; }
      .fb-h1 { font-family: var(--font-display, 'Cormorant Garamond', serif); font-weight: 500; font-size: 38px; line-height: 1.1; margin: 0 0 .6rem; }
      .fb-h2 { font-family: var(--font-display, 'Cormorant Garamond', serif); font-weight: 500; font-size: 28px; line-height: 1.15; margin: 0 0 .25rem; }
      .fb-sub { font-size: 14px; line-height: 1.55; color: #6B6558; margin: 0 auto .5rem; max-width: 460px; }
      .fb-sub-sec { margin: 0 0 .5rem; max-width: none; }
      .fb-kicker { font-size: 11px; letter-spacing: .18em; text-transform: uppercase; color: #8A6D22; font-weight: 600; margin: 0 0 .4rem; }
      .fb-seccion { background: #fff; border: 1px solid #EAE5D8; border-radius: 18px; padding: 1.6rem 1.25rem 1.4rem; margin-top: 1.25rem; }
      .fb-campos { display: flex; flex-direction: column; gap: 1rem; margin-top: 1rem; }
      .fb-fila { display: grid; grid-template-columns: 1fr 1fr; gap: .75rem; }
      .fb-fila.tres { grid-template-columns: 1.2fr 1fr 1fr; }
      @media (max-width: 520px) { .fb-fila, .fb-fila.tres { grid-template-columns: 1fr; } .fb-h1 { font-size: 32px; } }
      .fb-campo { display: flex; flex-direction: column; gap: .35rem; min-width: 0; }
      .fb-label { font-size: 12.5px; font-weight: 600; color: #1C1C1C; }
      .fb-ayuda { font-size: 12px; color: #8C8574; line-height: 1.45; margin-top: -2px; }
      .fb-opcional { font-weight: 400; color: #A39C88; font-size: 13px; font-family: var(--font-sans, 'Inter', sans-serif); }
      .fb input:not([type=checkbox]):not([type=color]), .fb textarea {
        width: 100%; min-width: 0; font: inherit; font-size: 16px; color: #1C1C1C; background: #FBFAF6;
        border: 1px solid #E2DCCB; border-radius: 10px; padding: .7rem .8rem; outline: none; transition: border-color .15s, box-shadow .15s;
      }
      .fb textarea { resize: vertical; line-height: 1.45; }
      .fb input:focus, .fb textarea:focus { border-color: #D4AF37; box-shadow: 0 0 0 3px rgba(212,175,55,.18); background: #fff; }
      .fb-chips { display: flex; flex-wrap: wrap; gap: .45rem; margin-bottom: .2rem; }
      .fb-chip { font: inherit; font-size: 13.5px; border: 1px solid #E2DCCB; background: #fff; color: #3a362e; border-radius: 999px; padding: .5rem .95rem; cursor: pointer; }
      .fb-chip.on, .fb-chip-oscuro { background: #1C1C1C; border-color: #1C1C1C; color: #E9CF7A; }
      .fb-colores { display: flex; flex-wrap: wrap; gap: .6rem; align-items: center; margin-bottom: .3rem; }
      .fb-color { position: relative; }
      .fb-color input[type=color] { width: 46px; height: 46px; border: 1px solid #E2DCCB; border-radius: 50%; padding: 0; background: none; cursor: pointer; -webkit-appearance: none; appearance: none; }
      .fb-color input[type=color]::-webkit-color-swatch-wrapper { padding: 3px; }
      .fb-color input[type=color]::-webkit-color-swatch { border: none; border-radius: 50%; }
      .fb-color input[type=color]::-moz-color-swatch { border: none; border-radius: 50%; }
      .fb-x { position: absolute; top: -6px; right: -6px; width: 20px; height: 20px; border-radius: 50%; border: 1px solid #E2DCCB; background: #fff; color: #6B6558; font-size: 13px; line-height: 1; cursor: pointer; padding: 0; }
      .fb-mas { width: 46px; height: 46px; border-radius: 50%; border: 1px dashed #C9BF9F; background: transparent; color: #8A6D22; font-size: 22px; cursor: pointer; }
      .fb-gotero { display: flex; flex-direction: column; gap: .3rem; }
      .fb-gotero-foto { position: relative; border-radius: 12px; overflow: hidden; border: 1px solid #E2DCCB; line-height: 0; }
      .fb-gotero-foto canvas { width: 100%; height: auto; display: block; cursor: crosshair; touch-action: manipulation; }
      .fb-gotero-punto { position: absolute; width: 30px; height: 30px; border-radius: 50%; border: 3px solid #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.25), 0 2px 8px rgba(0,0,0,.3); transform: translate(-50%, -50%); pointer-events: none; }
      .fb-sugerido { width: 30px; height: 30px; border-radius: 50%; border: 1px solid #E2DCCB; cursor: pointer; padding: 0; }
      .fb-aviso-caja { display: flex; flex-direction: column; gap: .3rem; background: #FDF6E3; border: 1px solid #E9CF7A; border-radius: 12px; padding: .85rem .95rem; font-size: 13px; line-height: 1.45; color: #5C4A16; }
      .fb-aviso-caja strong { font-size: 13.5px; color: #3E3110; }
      .fb-familia { border: 1px solid #EFEADC; background: #FCFBF7; border-radius: 14px; padding: 1rem .9rem; display: flex; flex-direction: column; gap: .8rem; }
      .fb-familia-titulo { font-family: var(--font-display, 'Cormorant Garamond', serif); font-size: 22px; font-style: italic; color: #8A6D22; margin: 0; }
      .fb-lista { display: flex; flex-direction: column; gap: .4rem; }
      .fb-lista-fila { display: flex; gap: .5rem; align-items: center; }
      .fb-padrino-cer { flex-wrap: wrap; }
      .fb .fb-padrino-cer input.fb-rol { flex: 0 0 9.5rem; }
      .fb .fb-padrino-cer input:not(.fb-rol) { flex: 1 1 12rem; }
      .fb-mini { align-self: flex-start; font: inherit; font-size: 13px; color: #8A6D22; background: none; border: none; padding: .2rem 0; cursor: pointer; }
      .fb-evento { border: 1px solid #EFEADC; background: #FCFBF7; border-radius: 14px; padding: .9rem; display: flex; flex-direction: column; gap: .75rem; }
      .fb-evento-top { display: flex; gap: .5rem; align-items: center; }
      .fb .fb-evento input.fb-evento-nombre { font-family: var(--font-display, 'Cormorant Garamond', serif); font-size: 21px; font-weight: 600; background: transparent; border-color: transparent; padding: .2rem .3rem; }
      .fb .fb-evento input.fb-evento-nombre:focus { background: #fff; border-color: #D4AF37; }
      .fb .fb-evento .fb-fila { grid-template-columns: 1.3fr 1fr; }
      .fb-dia { font-size: 11px; letter-spacing: .16em; text-transform: uppercase; color: #8A6D22; font-weight: 600; margin: .6rem 0 .5rem; }
      .fb-dia::first-letter { text-transform: uppercase; }
      .fb-vacio { font-size: 13.5px; color: #8C8574; text-align: center; border: 1px dashed #E2DCCB; border-radius: 12px; padding: 1rem; margin: 0; }
      .fb-agregar-box { display: flex; flex-direction: column; gap: .5rem; border-top: 1px solid #EFEADC; padding-top: 1rem; }
      .fb-ok { font-size: 12px; color: #3E7A4F; }
      .fb-aviso { font-size: 12px; color: #A0522D; }
      .fb-quitar { font: inherit; font-size: 12px; color: #8C8574; background: none; border: none; cursor: pointer; white-space: nowrap; }
      .fb-opcion { display: flex; gap: .75rem; align-items: flex-start; border: 1px solid #E2DCCB; border-radius: 14px; padding: .85rem .9rem; cursor: pointer; background: #fff; }
      .fb-opcion.on { border-color: #D4AF37; background: #FDFAF0; }
      .fb-opcion input { width: 20px; height: 20px; accent-color: #1C1C1C; margin-top: 2px; flex: none; }
      .fb-opcion strong { font-size: 14px; font-weight: 600; }
      .fb-opcion small { font-size: 12.5px; color: #8C8574; }
      .fb-sub-bloque { display: flex; flex-direction: column; gap: .75rem; padding: 0 0 .25rem .25rem; }
      .fb-btn { display: block; width: 100%; text-align: center; text-decoration: none; font: inherit; font-size: 15.5px; font-weight: 600; letter-spacing: .02em; background: #1C1C1C; color: #E9CF7A; border: none; border-radius: 14px; padding: 1.05rem; cursor: pointer; margin-top: 1.5rem; }
      .fb-btn:disabled { opacity: .6; }
      .fb-error { background: #FBEFE9; color: #8A3B22; border: 1px solid #F0D3C6; border-radius: 12px; padding: .8rem 1rem; font-size: 14px; margin: 1rem 0 0; }
      .fb-pie { text-align: center; font-size: 12px; color: #A39C88; letter-spacing: .08em; margin-top: 1.5rem; }
      .fb-gracias { text-align: center; padding-top: 4rem; }
      .fb-gracias .fb-sub { margin-bottom: 1rem; }
    `}</style>
  )
}
