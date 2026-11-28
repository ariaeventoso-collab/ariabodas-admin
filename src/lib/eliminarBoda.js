import { collection, getDocs, query, where, doc, deleteDoc, writeBatch } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from './firebaseClient'

// ============================================
// Borra una boda POR COMPLETO y para siempre:
//   1. Los accesos de novios / wedding planner de esa boda
//      (su cuenta para iniciar sesión y su registro en "usuarios")
//   2. Todos sus invitados y sus mesas
//   3. El documento de la boda
// Se hace en ese orden para que, si algo falla a la mitad, la boda
// siga apareciendo en el panel y se pueda volver a intentar.
// ============================================
export async function eliminarBodaCompleta(bodaId) {
  // 1. Accesos (el id de cada documento de "usuarios" es el uid de su cuenta)
  const accesosSnap = await getDocs(query(collection(db, 'usuarios'), where('boda_id', '==', bodaId)))
  const eliminarAcceso = httpsCallable(functions, 'eliminarAcceso')
  for (const acceso of accesosSnap.docs) {
    if (acceso.data().rol === 'admin') continue // nunca borrar a un administrador
    try {
      await eliminarAcceso({ uid: acceso.id })
    } catch (e) {
      // Si la cuenta ya no existía, al menos se borra su registro
      await deleteDoc(doc(db, 'usuarios', acceso.id))
    }
  }

  // 2. Invitados y mesas, en lotes (Firestore acepta máx. 500 por lote)
  for (const sub of ['invitados', 'mesas']) {
    const snap = await getDocs(collection(db, 'bodas', bodaId, sub))
    for (let i = 0; i < snap.docs.length; i += 400) {
      const batch = writeBatch(db)
      snap.docs.slice(i, i + 400).forEach(d => batch.delete(d.ref))
      await batch.commit()
    }
  }

  // 3. La boda
  await deleteDoc(doc(db, 'bodas', bodaId))
}
