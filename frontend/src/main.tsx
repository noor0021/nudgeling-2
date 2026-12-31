import { createRoot } from 'react-dom/client'
import './styles/base.css'
import './styles/ui.css'
import './styles/screens.css'
import './styles/books.css'
import './styles/side.css'
import './styles/tour.css'
import './world/world.css'
import './world/biscuit.css'
import './world/winter.css'
import { App } from './App.tsx'
import { moveIn } from './ui/install.ts'
import { dress, newPicture } from './ui/motion.ts'
import { drawWith } from './app/store.ts'
import { warmUp } from './ui/sounds.ts'
import { oneTap } from './ui/tap.ts'

dress()
drawWith(newPicture)
moveIn()
warmUp()
oneTap()
createRoot(document.getElementById('root')!).render(<App />)
