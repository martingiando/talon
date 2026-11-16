import { withSerwist } from '@serwist/turbopack'

// TALON_DIST=.next-e2e en el build de los e2e: .next es lo que sirve el server de la red local
// reactCompiler: memoiza solo; sin él, cada tecla en un formulario re-renderiza todos los campos de fecha
export default withSerwist({ distDir: process.env.TALON_DIST || '.next', reactCompiler: true })
