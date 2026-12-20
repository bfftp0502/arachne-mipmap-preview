# Arachne Mipmap Preview

在同一个三维视口里拉近、拉远，检查自定义 DDS 里的两套涂装如何过渡。下图来自早期原型的 Windows 上的 Arachne 0.3.4 Web 工作台测试副本，使用 CM34 洛茜的车体和炮塔贴图。

| 远景 · 银白 | 拉近 · 过渡 | 近景 · 红黑 |
| --- | --- | --- |
| [![远景](docs/shots/03-far.png)](docs/shots/03-far.png) | [![过渡](docs/shots/zoom-20.png)](docs/shots/zoom-20.png) | [![近景](docs/shots/zoom-27.png)](docs/shots/zoom-27.png) |

**[试用 v0.3.1 插件和离线页面](https://github.com/bfftp0502/arachne-mipmap-preview/releases/tag/v0.3.1)** · [实现与验证](docs/viewport.md) · [宿主改动](https://github.com/bfftp0502/arachne/commit/05d70cfb965c756df90c17e4cf36740647d05d9c)

## 选择预览方式

| 使用环境 | 入口 | 功能 |
| --- | --- | --- |
| 官方 Arachne 0.3.4 | 安装插件后打开「窗口 → Mipmap 预览」 | 独立面板，选择 GLB 和 DDS，可锁定层级、调整偏移、左右对比 |
| [改动后的 Arachne](https://github.com/bfftp0502/arachne/tree/feat/aep-mip-chains) | 启用同一插件后，点击原视口「材质预览」旁的叠层图标 | 使用当前模型、UV 和相机，在插件面板选择 DDS，随后按距离和角度自动采样 |
| 浏览器 | 打开 preview.html | 与独立面板相同，无需安装 Arachne |

**原视口入口需要宿主改动。** 单独安装 .arcplugin 不会给官方 0.3.4 增加这个按钮。原视口只实现自动采样，分屏、锁级和偏移仍在独立面板中。

## 在原视口试用

1. 在[测试分支](https://github.com/bfftp0502/arachne/tree/feat/aep-mip-chains)构建的工作台中打开「设置 → 插件与工具 → 安装 AEP」，选择 mip-view.arcplugin，确认安装并启用。
2. 打开已有工程，点击叠层图标，在插件面板里点「选择颜色 DDS」并多选与材质同名的贴图。也可在面板指定材质后选择单张 DDS。
3. 滚轮缩放，观察车体侧板与炮塔。不同表面可能同时采样不同层级。点击「材质预览」或再次点击叠层图标会恢复工程材质并释放纹理。下次进入需要重新选择文件。

v0.3.1 使用通用 AEP 面板接口。旧版专用原型与截图说明见 [v0.2.0](https://github.com/bfftp0502/arachne-mipmap-preview/tree/v0.2.0)。

## 构建

使用 Node.js 22 或更新版本。在仓库目录运行 `npm ci` 和 `node build.mjs`，得到 `preview.html` 和 `mip-view.arcplugin`。构建时将 Three.js 及其许可打入插件。运行时不访问互联网。

## 独立面板和离线页面

1. 双击 preview.html，或按 [AEP 1 文档](https://github.com/AvroraCL/arachne/blob/main/docs/extensions.en.md) 安装本地 .arcplugin，在设置的插件与工具中确认。打开任意工程后选「窗口 → Mipmap 预览」。
2. 载入静态 GLB，再多选颜色 DDS 和可选的 BLK。支持同名材质、双下划线后缀和简单 from/to 映射。未匹配时从下拉菜单选中材质，再单独载入一张 DDS。自动模式跳过 _n 法线贴图。
3. 左键旋转，右键平移，滚轮缩放。自动模式按屏幕像素采样，负偏移偏向近景，正偏移偏向远景。选择 Mip 0、1、2 等可单独检查某一层。列表按最长贴图链显示，较短纹理会停在末层。

4. 在底栏选「右侧 · Mip 3」，左侧保留自动采样或锁定 Mip 0。拖动「分界」在同一相机下对比两套涂装，0% 和 100% 可整幅切换。选「关闭对比」恢复单视图。偏移仅影响自动采样，点「归零」恢复默认值。
5. 同一模型补载 DDS 会保留仍然有效的层级选择。换模型后恢复自动采样并关闭对比。

## 独立面板的范围与验证

- 仅支持内嵌二进制、非压缩、带主 UV 的静态 GLB 三角网格。颜色贴图支持 BGRA8 及具备 S3TC 支持时的 DXT1/3/5。未覆盖部件显示灰蓝色。
- 只显示底色，未模拟游戏的 BRDF、动态迷彩、透明度、纹理流送或驱动过滤设置。观察角度和切换距离可能不同。
- 插件使用 panel 权限和只读的 material.read / inspect 命令。预览文件由用户选择，面板不读取工作台的实时几何，不写入工程。
- 本地回归时载入一个四层 DDS，锁定每层检查图案，再回到自动，偏移归零，拉近拉远检查过渡。用相同 GLB 检查多槽匹配、拖动和复位。
- 仓库只提供演示截图，不附带工程、模型或涂装源文件。
