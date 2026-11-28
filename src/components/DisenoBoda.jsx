import { useState } from 'react'
import { doc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebaseClient'
import { PLANTILLAS } from './plantillas'

// Pestaña Diseño: solo se elige qué plantilla usa la boda.
// Las plantillas son dedicadas (se diseñan en Lovable y se integran en
// src/components/plantillas/), así que traen sus textos, colores, fotos,
// itinerario y regalos escritos dentro: aquí no se configura nada de eso.
export default function DisenoBoda({ boda, onGuardado }) {
  const [plantillaId, setPlantillaId] = useState(boda.plantilla_id || '')
  const [guardando, setGuardando] = useState(false)
  const [mensaje, setMensaje] = useState(null)
  const [guardadoId, setGuardadoId] = useState(boda.plantilla_id || '')

  // Una boda vieja puede tener una plantilla que ya no existe
  const plantillaDesconocida = boda.plantilla_id && !PLANTILLAS.some(p => p.id === boda.plantilla_id)
  const sinCambios = plantillaId === guardadoId

  async function guardar() {
    setGuardando(true)
    setMensaje(null)
    try {
      await updateDoc(doc(db, 'bodas', boda.id), { plantilla_id: plantillaId || null })
      setGuardadoId(plantillaId)
      setMensaje('Guardado correctamente.')
      onGuardado?.()
    } catch (e) {
      setMensaje('No se pudo guardar. Intenta de nuevo.')
    }
    setGuardando(false)
  }

  return (
    <div style={{ maxWidth: 720, margin: '1.5rem auto 4rem', padding: '0 1.5rem' }}>
      <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 8, fontFamily: 'var(--font-sans)' }}>
        Plantilla de la invitación
      </p>
      <select value={plantillaId} onChange={e => setPlantillaId(e.target.value)} style={campoEstilo}>
        <option value="">Sin plantilla todavía (invitación en preparación)</option>
        {plantillaDesconocida && plantillaId === boda.plantilla_id && (
          <option value={boda.plantilla_id}>{boda.plantilla_id} (ya no existe)</option>
        )}
        {PLANTILLAS.map(p => (
          <option key={p.id} value={p.id}>{p.nombre}</option>
        ))}
      </select>

      <p style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: '10px 0 18px', lineHeight: 1.5, fontFamily: 'var(--font-sans)' }}>
        Cada plantilla se diseña en Lovable para su boda y trae todo dentro: textos, colores, fotos,
        itinerario y regalos. Si la plantilla de esta boda no aparece en la lista, todavía falta integrarla.
        Mientras no tenga plantilla, la invitación muestra “Su invitación estará lista muy pronto”.
      </p>

      {mensaje && <p style={{ fontSize: 13, color: 'var(--color-sage-text)', marginBottom: 10 }}>{mensaje}</p>}

      <button
        onClick={guardar} disabled={guardando || sinCambios}
        style={{
          background: 'var(--color-sage)', color: '#fff', border: 'none', borderRadius: 8,
          padding: '10px 20px', fontSize: 14, opacity: sinCambios ? 0.5 : 1,
          cursor: sinCambios ? 'default' : 'pointer',
        }}
      >
        {guardando ? 'Guardando…' : 'Guardar'}
      </button>
    </div>
  )
}

const campoEstilo = {
  width: '100%', padding: '7px 9px', border: '0.5px solid var(--color-border)',
  borderRadius: 8, fontSize: 13, fontFamily: 'var(--font-sans)', boxSizing: 'border-box',
}
