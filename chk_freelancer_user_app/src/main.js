import { createApp } from 'vue'
import { createPinia } from 'pinia'
import Vant from 'vant'
import 'vant/lib/index.css'

import App from './App.vue'
import router from './router'
import { initStatusBar, registerBackButton } from './shared/native'
import './styles/index.scss'

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.use(Vant)
app.mount('#app')

// 原生壳适配（B9）：状态栏浅底深字 + Android 返回键。H5 浏览器下为空操作。
initStatusBar()
registerBackButton(router)
