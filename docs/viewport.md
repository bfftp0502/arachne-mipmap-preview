# 通用 AEP 视口预览 · v0.3.1

[安装步骤](../README.md) · [上游讨论](https://github.com/AvroraCL/arachne/issues/33) · [宿主改动与测试](https://github.com/bfftp0502/arachne/commit/05d70cfb965c756df90c17e4cf36740647d05d9c) · [宿主接口文档](https://github.com/bfftp0502/arachne/blob/05d70cfb965c756df90c17e4cf36740647d05d9c/docs/extensions.zh-CN.md)

## 插件负责读取和解码

[清单](../manifest.json)使用 AEP 1 的 panel 和 material.read 权限。保留的 inspect 命令 ID 为 viewport-mips，宿主依据此声明列出提供方。插件 ID 和文件格式均由插件决定。原版 0.3.4 仍可通过窗口菜单打开独立面板。

视口启动时，宿主通过 MessageChannel 发送当前材质名、尺寸和字节上限。[面板](../view.js)在隔离 iframe 中让用户选择颜色 DDS。[解码器](../chains.mjs)检查文件头、尺寸、层数和截断数据，将 BGRA8 或 DXT1/3/5 转为不透明 sRGB RGBA8。自动匹配忽略大小写和双下划线后的变体后缀；手动指定单个材质可处理命名不一致的贴图。

通过私有端口发送 `{type: "viewport.mips", chains: [{slot, levels}]}`。每层包含 width、height 和可转移的 rgba ArrayBuffer。多个材质变体引用同一 levels 数组，每个缓冲区只转移一次。插件不接触工作台的 Three.js 场景或相机。

## 宿主负责临时显示

- 在分配纹理前验证材质、逐级减半的尺寸、RGBA8 字节数和累计容量。每视口至多 128 个槽、128 MiB 解码像素，单边至多 8192 且受设备限制。GPU 存储另计。
- 共享链只创建一份纹理。关闭自动生成层级，使用三线性过滤，允许链在 1×1 之前结束。GPU 根据 UV 导数选择层级，远处停在最后一级。
- 仅实时绘制时临时替换材质，finally 恢复引用。切换显示模式、停用插件或释放模型时清理资源。不会保存 DDS 到工程。固定层级、偏移和分屏仍仅用于独立面板。
- 这是底色检查。游戏的光照、透明度、流送和实际切换距离可能不同。

## 验证

插件目录运行 `npm ci`、`node --test chains.test.mjs` 和 `node build.mjs`。在宿主分支 workbench/console 目录运行以下命令。

~~~sh
npm ci
node --test tests/viewport-mipmaps.test.mjs
node tests/viewport-mipmaps-browser.mjs
~~~

浏览器测试使用 256、128、64、32 像素的红、红、紫、蓝方图，继续缩至 8 像素仍应为蓝，退出后恢复原材质绿色。可通过 CHROME_PATH 指定 Chrome。

CM34 工程副本实测覆盖车体与炮塔共用的四个材质槽、退出重开、停用与重新启用。原型截图仅供观察涂装过渡。此版本需要支持通用接口的宿主分支，不含模型、工程或贴图源文件。
