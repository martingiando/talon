import { withSerwist } from '@serwist/turbopack'

// TALON_DIST=.next-e2e en el build de los e2e: .next es lo que sirve el server de la red local
export default withSerwist({ distDir: process.env.TALON_DIST || '.next' })
