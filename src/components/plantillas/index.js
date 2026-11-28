import PlantillaPaolaYJorge from './PlantillaPaolaYJorge'

// ============================================
// REGISTRO DE PLANTILLAS
// Cada boda tiene un campo "plantilla_id" que dice cuál usar.
//
// Todas las plantillas son DEDICADAS: se diseñan en Lovable para una boda
// y se integran aquí. Traen todo escrito dentro (nombres, fecha, fotos,
// itinerario, vestimenta, regalos), así que no se configuran desde el panel.
//
// Para agregar una plantilla nueva:
//   1. Crea el archivo PlantillaNombre.jsx en esta misma carpeta
//   2. Impórtalo aquí arriba
//   3. Agrégalo a la lista de abajo con un id corto y un nombre visible
// Aparece sola en la pestaña Diseño y PublicInvitation.jsx la reconoce sola.
// ============================================

export const PLANTILLAS = [
  { id: 'paola_y_jorge', nombre: 'Paola y Jorge — sobre de kraft', componente: PlantillaPaolaYJorge },
]

export function buscarPlantilla(id) {
  return PLANTILLAS.find(p => p.id === id) || null
}
