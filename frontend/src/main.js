import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'

import './assets/main.css'
import { isTouch, lockZoom } from './shared/touch/device.js'

if (isTouch) lockZoom()

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')
