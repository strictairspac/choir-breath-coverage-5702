import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { installLibrary } from './library'
import Shell from './Shell.vue'
import router from './router'
import { applyTheme } from './core/workspace'
import { workspace } from './store'
import '@fontsource/barlow/400.css'
import '@fontsource/barlow/600.css'
import '@fontsource/ibm-plex-mono/600.css'
import './styles/base.css'
import './styles/layout.css'
import './styles/results.css'

applyTheme()
const app = createApp(Shell).use(createPinia()).use(router)
installLibrary(app)
app.mount('#app')

// 供离线演练与自动化核对直接观察工作区版本/封存状态（页面操作仍是主路径）
;(globalThis as unknown as { __choirWorkspace?: typeof workspace }).__choirWorkspace = workspace
