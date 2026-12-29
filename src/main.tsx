import { createRoot } from 'react-dom/client'
import './styles/base.css'
import './styles/ui.css'
import './styles/screens.css'
import './world/world.css'
import './world/biscuit.css'
import { App } from './App.tsx'
import { moveIn } from './ui/install.ts'
import { warmUp } from './ui/sounds.ts'

moveIn()
warmUp()
createRoot(document.getElementById('root')!).render(<App />)
