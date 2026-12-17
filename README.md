# Arachne Mipmap Preview

在 Arachne 的独立窗口或浏览器中查看自定义 DDS 层级。适用于用不同 Mip 存放两套涂装的静态模型。

## 构建

使用 Node.js 22 或更新版本。在仓库目录运行 `npm ci` 和 `node build.mjs`，得到 `preview.html` 和 `mip-view.arcplugin`。构建时将 Three.js 及其许可打入插件。运行时不访问互联网。

## 试用

1. 双击 preview.html，或按 [AEP 1 文档](https://github.com/AvroraCL/arachne/blob/main/docs/extensions.en.md) 安装本地 .arcplugin，在设置的插件与工具中确认。打开任意工程后选「窗口 → Mipmap 预览」。
2. 载入静态 GLB，再多选颜色 DDS 和可选的 BLK。支持同名材质、双下划线后缀和简单 from/to 映射。未匹配时从下拉菜单选中材质，再单独载入一张 DDS。自动模式跳过 _n 法线贴图。
3. 左键旋转，右键平移，滚轮缩放。自动模式按屏幕像素采样，负偏移偏向近景，正偏移偏向远景。选择 Mip 0、1、2 等可单独检查某一层。列表按最长贴图链显示，较短纹理会停在末层。

## 范围与验证

- 仅支持内嵌二进制、非压缩、带主 UV 的静态 GLB 三角网格。颜色贴图支持 BGRA8 及具备 S3TC 支持时的 DXT1/3/5。未覆盖部件显示灰蓝色。
- 只显示底色，未模拟游戏的 BRDF、动态迷彩、透明度、纹理流送或驱动过滤设置。观察角度和切换距离可能不同。
- 插件使用 panel 权限和只读的 material.read / inspect 命令。预览文件由用户选择，面板不读取工作台的实时几何，不写入工程。
- 本地回归时载入一个四层 DDS，锁定每层检查图案，再回到自动，偏移归零，拉近拉远检查过渡。用相同 GLB 检查多槽匹配、拖动和复位。
- 仓库不含游戏资源、用户涂装或本机路径。
