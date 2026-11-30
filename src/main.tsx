import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/base.css'
import './styles/phone.css'
import './styles/map.css'
import './styles/link.css'
import './styles/apps.css'
import './styles/stage.css'
import './styles/reason.css'
import './styles/chat.css'
import './styles/lina.css'
import './styles/overrides.css'
import './styles/minigame.css'
import './styles/drone.css'
import './styles/finale.css'
import './styles/rescue.css'
import './styles/takeover.css'
import './styles/mailtask.css'
import './styles/title.css'

const root = document.getElementById('root')
if (!root) throw new Error('#root not found')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
