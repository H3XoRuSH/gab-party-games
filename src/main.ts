import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './styles/base.css'
import './styles/motion.css'
import './styles/game.css'

createApp(App).use(router).mount('#app')
