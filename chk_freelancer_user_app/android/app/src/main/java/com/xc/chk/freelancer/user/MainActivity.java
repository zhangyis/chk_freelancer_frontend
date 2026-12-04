package com.xc.chk.freelancer.user;

import com.getcapacitor.BridgeActivity;

/**
 * 辰汇客·接单 —— Android 壳入口。
 *
 * 返回键处理：Capacitor 8 使用 Android 13+ 的 OnBackPressedDispatcher。
 * 本壳继承 BridgeActivity，插件 @capacitor/app 会接管返回键：
 * - H5 端监听 App.addListener('backButton') 自行决定「返回上一页 / 退出」；
 * - 未监听时默认行为由系统处理（退栈或退出）。
 * 详见 docs/App打包说明.md「返回键」章节。
 */
public class MainActivity extends BridgeActivity {
}
