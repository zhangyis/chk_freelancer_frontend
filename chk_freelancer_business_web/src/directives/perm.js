import { useUserStore } from '@/store/user'

/**
 * 按钮级权限指令
 *   <el-button v-perm="'quote.approve'">给单</el-button>
 *   <el-button v-perm="['quote.approve','order.pay']">...</el-button>   全部满足才显示
 *
 * 没有权限时直接移除元素，而不是置灰 —— 置灰会让用户反复点，还会暴露功能存在。
 * 需要「保留但禁用」时用 v-perm.disable。
 */
export default {
  mounted(el, binding) {
    const userStore = useUserStore()
    const value = binding.value
    const need = Array.isArray(value) ? value : [value]
    const ok = need.every((p) => userStore.hasPerm(p))
    if (!ok) {
      if (binding.modifiers.disable) {
        el.disabled = true
        el.classList.add('is-disabled')
        el.style.cursor = 'not-allowed'
      } else {
        el.parentNode && el.parentNode.removeChild(el)
      }
    }
  }
}
