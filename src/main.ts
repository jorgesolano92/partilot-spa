import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import './assets/main.css'
import './assets/app-ui.css'
import './assets/landing.css'
import './assets/user-panel.css'

createApp(App).use(createPinia()).use(router).mount('#app')
