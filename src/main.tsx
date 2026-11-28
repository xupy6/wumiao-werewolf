import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource/noto-serif-sc/900.css'
import 'lxgw-wenkai-webfont/lxgwwenkai-regular.css'
import 'lxgw-wenkai-webfont/lxgwwenkai-bold.css'
import App from './App'
import './styles.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

const inApk = typeof window !== 'undefined' && (window.location.hostname === 'appassets.local' || window.location.search.includes('apk=1'))
if ('serviceWorker' in navigator && import.meta.env.PROD && !inApk) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
