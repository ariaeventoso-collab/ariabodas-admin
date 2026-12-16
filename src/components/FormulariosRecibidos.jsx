import { useEffect, useState } from 'react'
import { collection, getDocs, orderBy, query, doc, updateDoc, deleteDoc } from 'firebase/firestore'
import { db } from '../lib/firebaseClient'

// ============================================
// FORMULARIOS RECIBIDOS (panel de admin)
// Muestra lo que los novios mandaron desde /formulario.
// ============================================

const LINK_FORMULARIO = `${window.location.origin}/formulario`

function fechaBonita(iso) {
  if (!iso) return '—'
  const [a, m, d] = iso.split('-').map(Number)
  if (!a) return iso
  return new Date(Date.UTC(a, m - 1, d)).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export default function FormulariosRecibidos({ onVolver, onCambio }) {
  const [lista, setLista] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [abierto, setAbierto] = useState(null)
  const [copiado, setCopiado] = useState(false)

  useEffect(() => { cargar() }, [])

  async function cargar() {
    try {
      const snap = await getDocs(query(collection(db, 'formularios'), orderBy('creado', 'desc')))
      setLista(snap.docs.map(x => ({ id: x.id, ...x.data() })))
    } catch (e) {
      setError('No se pudieron cargar los formularios. Revisa que ya pegaste las reglas nuevas en Firebase.')
    }
    setCargando(false)
  }

  async function marcar(f, estado) {
    await updateDoc(doc(db, 'formularios', f.id), { estado })
    setLista(prev => prev.map(x => x.id === f.id ? { ...x, estado } : x))
    setAbierto(prev => prev && prev.id === f.id ? { ...prev, estado } : prev)
    onCambio?.()
  }

  async function borrar(f) {
    const r = window.prompt(`Vas a borrar para siempre el formulario de ${f.novio_1} & ${f.novio_2}.\n\nEscribe BORRAR para confirmar.`)
    if (r?.trim().toUpperCase() !== 'BORRAR') return
    await deleteDoc(doc(db, 'formularios', f.id))
    setLista(prev => prev.filter(x => x.id !== f.id))
    setAbierto(null)
    onCambio?.()
  }

  async function copiarLink() {
    try { await navigator.clipboard.writeText(LINK_FORMULARIO); setCopiado(true); setTimeout(() => setCopiado(false), 2000) } catch { window.prompt('Copia el link:', LINK_FORMULARIO) }
  }

  // Al abrir uno nuevo, se marca como "visto" automáticamente
  function abrir(f) {
    setAbierto(f)
    if (f.estado === 'nuevo') marcar(f, 'visto')
  }

  const caja = { background: 'var(--color-surface)', border: '0.5px solid var(--color-border)', borderRadius: 'var(--radius)', padding: '1.1rem 1.25rem' }
  const boton = { fontSize: 13, background: 'transparent', border: '0.5px solid var(--color-border)', borderRadius: 8, padding: '6px 12px', cursor: 'pointer', color: 'var(--color-text-primary)' }

  if (abierto) {
    const f = abierto
    return (
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '2rem 1.5rem' }}>
        <button onClick={() => setAbierto(null)} style={{ ...boton, border: 'none', padding: 0, color: 'var(--color-text-secondary)', marginBottom: 12 }}>← Volver a formularios</button>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
          <p style={{ fontFamily: 'var(--font-display)', fontSize: 26, margin: 0 }}>{f.novio_1} &amp; {f.novio_2}</p>
          <div style={{ display: 'flex', gap: 6 }}>
            {f.estado !== 'revisado'
              ? <button style={{ ...boton, background: 'var(--color-ink)', color: 'var(--color-coral)', border: 'none' }} onClick={() => marcar(f, 'revisado')}>Marcar como revisado</button>
              : <button style={boton} onClick={() => marcar(f, 'visto')}>Quitar "revisado"</button>}
            <button style={{ ...boton, color: 'var(--color-coral-text)' }} onClick={() => borrar(f)}>Borrar</button>
          </div>
        </div>
        <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '4px 0 18px' }}>
          Boda: {fechaBonita(f.fecha_boda)}{f.ciudad ? ` · ${f.ciudad}` : ''}{f.estado_mx ? `, ${f.estado_mx}` : ''}
          {f.whatsapp && <> · <a href={`https://wa.me/52${String(f.whatsapp).replace(/\D/g, '').slice(-10)}`} target="_blank" rel="noreferrer" style={{ color: 'var(--color-sage-text)' }}>WhatsApp {f.whatsapp}</a></>}
        </p>

        <Bloque titulo="Datos generales" caja={caja}>
          <Dato k="Correo" v={f.correo} />
          <Dato k="Frase" v={f.frase} />
          <Dato k="Vestimenta" v={f.vestimenta} />
          <Dato k="Colores prohibidos" v={f.colores_prohibidos} />
          <Dato k="Notas" v={f.notas_generales} />
        </Bloque>

        <Bloque titulo="Su estilo" caja={caja}>
          <Dato k="Estilo" v={[...(f.estilos || []), f.estilo_otro].filter(Boolean).join(', ')} />
          <Dato k="De qué trata" v={f.tema} />
          <Dato k="Colores" v={
            (f.colores?.length || f.colores_texto) ? (
              <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                {f.colores?.map((c, i) => <span key={i} title={c} style={{ width: 18, height: 18, borderRadius: '50%', background: c, border: '0.5px solid var(--color-border)', display: 'inline-block' }} />)}
                {f.colores_texto && <span>{f.colores_texto}</span>}
              </span>
            ) : null
          } />
          <Dato k="Flores / figuras" v={f.flores_figuras} />
          <Dato k="NO quieren" v={f.no_quieren} />
          <Dato k="Referencias" v={f.link_referencias && <a href={f.link_referencias} target="_blank" rel="noreferrer">{f.link_referencias}</a>} />
          <Dato k="Invitación de referencia" v={f.invitacion_referencia} />
          <Dato k="Hashtag" v={f.hashtag} />
        </Bloque>

        <Bloque titulo="Padres y padrinos" caja={caja}>
          {[['familia_1', f.novio_1], ['familia_2', f.novio_2]].map(([lado, nombre]) => {
            const fam = f[lado] || {}
            if (!fam.madre && !fam.padre && !fam.madrinas?.length && !fam.padrinos?.length) return null
            return (
              <div key={lado} style={{ marginBottom: 8 }}>
                <p style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontSize: 17, margin: '4px 0', color: 'var(--color-coral-text)' }}>Familia de {String(nombre || '').split(' ')[0]}</p>
                <Dato k="Mamá" v={fam.madre} />
                <Dato k="Papá" v={fam.padre} />
                <Dato k="Madrinas" v={(fam.madrinas || []).join(', ')} />
                <Dato k="Padrinos" v={(fam.padrinos || []).join(', ')} />
              </div>
            )
          })}
          {(f.padrinos_ceremonia || []).map((pc, i) => <Dato key={i} k={`Padrinos de ${pc.rol || '…'}`} v={pc.nombres} />)}
        </Bloque>

        <Bloque titulo="Fotos de sesión" caja={caja}>
          {f.link_fotos && (
            <a href={f.link_fotos} target="_blank" rel="noreferrer" style={{
              display: 'inline-block', fontSize: 13, fontWeight: 500, background: 'var(--color-ink)', color: 'var(--color-coral)',
              borderRadius: 8, padding: '7px 14px', textDecoration: 'none', marginBottom: 6,
            }}>Abrir carpeta de fotos →</a>
          )}
          <Dato k="Estado" v={f.fotos_estado} />
          <Dato k="Indicaciones" v={f.fotos_notas} />
          {!f.link_fotos && !f.fotos_estado && !f.fotos_notas && <p style={{ fontSize: 13, color: 'var(--color-text-muted)', margin: 0 }}>Sin fotos (revisa si las mandaron por WhatsApp).</p>}
        </Bloque>

        <Bloque titulo="Itinerario" caja={caja}>
          {(f.itinerario || []).length === 0 && <p style={{ fontSize: 13, color: 'var(--color-text-muted)', margin: 0 }}>Sin eventos.</p>}
          {(f.itinerario || []).map((e, i, arr) => (
            <div key={i}>
              {e.fecha && e.fecha !== arr[i - 1]?.fecha && (
                <p style={{ fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--color-text-muted)', margin: '10px 0 2px' }}>{fechaBonita(e.fecha)}</p>
              )}
              <div style={{ padding: '6px 0', borderTop: '0.5px solid var(--color-border)' }}>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>{e.hora || '—'} · {e.nombre || 'Evento'}</p>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--color-text-secondary)' }}>
                  {e.lugar}{e.mapa && <> · <a href={e.mapa} target="_blank" rel="noreferrer">Mapa</a></>}
                </p>
              </div>
            </div>
          ))}
        </Bloque>

        <Bloque titulo="Confirmación de asistencia" caja={caja}>
          <Dato k="Fecha límite" v={f.fecha_limite_rsvp && fechaBonita(f.fecha_limite_rsvp)} />
          <Dato k="Medio" v={(f.medios_rsvp || []).join(', ')} />
          <Dato k="Niños" v={f.ninos} />
          <Dato k="Invitados aprox." v={f.invitados_aprox} />
        </Bloque>

        <Bloque titulo="Mesa de regalos" caja={caja}>
          {f.regalo_tienda && (f.tiendas || []).map((t, i) => <Dato key={i} k="Tienda" v={`${t.nombre} ${t.url}`.trim()} />)}
          {f.regalo_deposito && <>
            <Dato k="Banco" v={f.banco} />
            <Dato k="Titular" v={f.titular} />
            <Dato k="Cuenta / tarjeta" v={f.cuenta} />
            <Dato k="CLABE" v={f.clabe} />
          </>}
          {f.regalo_sobres && <Dato k="Sobres" v="Sí, lluvia de sobres" />}
          <Dato k="Texto" v={f.texto_regalos} />
          {!f.regalo_tienda && !f.regalo_deposito && !f.regalo_sobres && !f.texto_regalos && <p style={{ fontSize: 13, color: 'var(--color-text-muted)', margin: 0 }}>Sin datos.</p>}
        </Bloque>

        {f.algo_mas && (
          <Bloque titulo="Algo más" caja={caja}>
            <p style={{ fontSize: 14, margin: 0, whiteSpace: 'pre-wrap' }}>{f.algo_mas}</p>
          </Bloque>
        )}
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: '2rem 1.5rem' }}>
      <button onClick={onVolver} style={{ ...boton, border: 'none', padding: 0, color: 'var(--color-text-secondary)', marginBottom: 12 }}>← Volver a tus bodas</button>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
        <p style={{ fontFamily: 'var(--font-display)', fontSize: 26, margin: 0 }}>Formularios de novios</p>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <a href="/formulario" target="_blank" rel="noreferrer" style={{ fontSize: 12, color: 'var(--color-sage-text)' }}>Ver formulario →</a>
          <button style={boton} onClick={copiarLink}>{copiado ? '¡Link copiado!' : 'Copiar link para novios'}</button>
        </div>
      </div>

      {cargando && <p style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>Cargando…</p>}
      {error && <p style={{ fontSize: 14, color: 'var(--color-coral-text)' }}>{error}</p>}
      {!cargando && !error && lista.length === 0 && (
        <div style={{ ...caja, textAlign: 'center', padding: '2rem' }}>
          <p style={{ fontFamily: 'var(--font-display)', fontSize: 18, margin: '0 0 6px' }}>Aún no llega ningún formulario</p>
          <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: 0 }}>Copia el link y mándaselo a los novios por WhatsApp.</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {lista.map(f => (
          <button key={f.id} onClick={() => abrir(f)} style={{ ...caja, textAlign: 'left', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, width: '100%', font: 'inherit', color: 'inherit' }}>
            <span>
              <span style={{ fontFamily: 'var(--font-display)', fontSize: 19, display: 'block' }}>{f.novio_1} &amp; {f.novio_2}</span>
              <span style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                Boda: {fechaBonita(f.fecha_boda)} · Recibido {f.creado?.toDate ? f.creado.toDate().toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) : ''}
              </span>
            </span>
            <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              {f.link_fotos && <span title="Mandaron link de fotos" style={{ fontSize: 11.5, color: 'var(--color-sage-text)', background: 'var(--color-sage-light)', borderRadius: 999, padding: '4px 9px' }}>Fotos ✓</span>}
              <Etiqueta estado={f.estado} />
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

function Etiqueta({ estado }) {
  const e = {
    nuevo: ['Nuevo', 'var(--color-ink)', 'var(--color-coral)'],
    visto: ['Visto', 'var(--color-sage-light)', 'var(--color-sage-text)'],
    revisado: ['Revisado', 'var(--color-surface-muted)', 'var(--color-text-secondary)'],
  }[estado] || ['—', 'transparent', 'inherit']
  return <span style={{ fontSize: 11.5, fontWeight: 600, background: e[1], color: e[2], borderRadius: 999, padding: '4px 10px', whiteSpace: 'nowrap' }}>{e[0]}</span>
}

function Bloque({ titulo, caja, children }) {
  return (
    <div style={{ ...caja, marginBottom: 12 }}>
      <p style={{ fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--color-coral-text)', fontWeight: 600, margin: '0 0 8px' }}>{titulo}</p>
      {children}
    </div>
  )
}

function Dato({ k, v }) {
  if (!v) return null
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: 10, padding: '5px 0', fontSize: 14 }}>
      <span style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}>{k}</span>
      <span style={{ wordBreak: 'break-word' }}>{v}</span>
    </div>
  )
}
