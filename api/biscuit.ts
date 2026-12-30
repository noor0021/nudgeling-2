/**
 * The address /api/biscuit. Vercel looks for server functions only in a folder with this name, so
 * this is just the door. Everything behind it is in backend/biscuit.ts.
 */
export const config = { maxDuration: 30 }
// ".js", because that is what the file is called once Vercel has built it.
export { GET, POST } from '../backend/biscuit.js'
