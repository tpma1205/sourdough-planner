import { createApp } from 'vue'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'
import App from './App.vue'
import { hasUnsavedInput } from './composables/useUnsaved.js'
import { registerServiceWorker } from './pwa/register.js'
import { hasPendingChanges } from './sync/useDocument.js'

createApp(App).mount('#app')

if (import.meta.env.PROD) registerServiceWorker(() => !hasUnsavedInput() && !hasPendingChanges())
