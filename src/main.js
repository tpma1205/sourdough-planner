import { createApp } from 'vue'
import '@fontsource/barlow-semi-condensed/latin-500.css'
import '@fontsource/barlow-semi-condensed/latin-600.css'
import './styles/tokens.css'
import './styles/base.css'
import App from './App.vue'
import { hasUnsavedInput } from './composables/useUnsaved.js'
import { registerServiceWorker } from './pwa/register.js'
import { hasPendingChanges } from './sync/useDocument.js'

createApp(App).mount('#app')

if (import.meta.env.PROD) registerServiceWorker(() => !hasUnsavedInput() && !hasPendingChanges())
