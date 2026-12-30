/**
 * The address /api/biscuit. Vercel looks for server functions only in a folder with this name, so
 * this is just the door. Everything behind it is in backend/biscuit.ts.
 */
export const config = { maxDuration: 30 }
export { GET, POST } from '../backend/biscuit.ts'
