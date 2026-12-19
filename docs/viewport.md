# 在 Arachne 原视口预览手工制作的 Mip 链

[返回使用说明](../README.md) · [完整宿主差异](https://github.com/bfftp0502/arachne/commit/7ec6e4707c17bbd945ddfb972780c88c29bbe97b) · [上游讨论 #33](https://github.com/AvroraCL/arachne/issues/33)

## 为什么需要宿主配合

如果 Mip 0 和 1 是红黑涂装，Mip 2 混入银白，Mip 3 是银白，缩小 Mip 0 无法还原后三层的设计。原视口的[普通画布纹理](https://github.com/AvroraCL/arachne/blob/c83de6b313fb6a1a504f2933d4b21e4cd56c532f/workbench/console/public/viewport-materials.mjs#L36-L37)会自动生成层级。AEP 的合成 PNG 和外部单帧渲染也无法直接把这组像素交给当前视口持续采样。

[插件 manifest](../manifest.json) 仅声明 panel 和 material.read。独立面板在 [view.js](../view.js) 中自行载入 GLB 和 DDS。原视口原型则由宿主检查 mip-view 的启用状态，使用宿主自己的文件选择器、Three.js 和渲染循环。没有把插件脚本注入工作台，也没有向面板暴露场景对象。**当前是按插件 ID 接入的验证版本，通用 AEP 接口尚未实现。**

## 一帧画面是怎样产生的

1. [着色工具栏](https://github.com/bfftp0502/arachne/blob/7ec6e4707c17bbd945ddfb972780c88c29bbe97b/workbench/console/public/viewport-display-controls.mjs)读取已启用的 AEP 列表并监听 arachne-extensions。启用后显示叠层按钮和更换 DDS 的菜单项。首次选择文件成功后进入 mipmap 模式，取消选择保留原模式。
2. [贴图载入器](https://github.com/bfftp0502/arachne/blob/7ec6e4707c17bbd945ddfb972780c88c29bbe97b/workbench/console/public/viewport-mipmaps.mjs)用去掉扩展名的文件名匹配材质，忽略大小写和双下划线后的后缀。例如 Body__variant 匹配 body.dds。未匹配的材质保持原样。每次成功载入会整体替换上一组，请一次选齐。原视口暂不解析 BLK。
3. 校验二维 DDS 的尺寸、格式、层数和数据长度。单边上限取显卡限制和 8192 的较小值，每次匹配文件合计最多 512 MiB。支持 BGRA8，DXT1/3/5 需要 S3TC。将 DDSLoader 读出的层级直接交给 Three.js，关闭 generateMipmaps。多层使用 LinearMipmapLinearFilter，由 GPU 根据屏幕上的 UV 变化选择层级并插值。
4. [视口绘制](https://github.com/bfftp0502/arachne/blob/7ec6e4707c17bbd945ddfb972780c88c29bbe97b/workbench/console/public/viewport3d.mjs)沿用当前模型和相机，仅在 draw 期间给匹配且带 UV 的网格挂上临时 MeshBasicMaterial。finally 恢复原始材质引用，包括多材质数组。此模式检查底色，不复现游戏光照或纹理流送。
5. 切回普通材质时保留当前视口缓存，切换模型或停用插件时释放纹理和临时材质，并使未完成的读取失效。布局保存为普通材质模式，不持久化本地 DDS。

## 建议上游开放的最小接口

| 宿主能力 | 插件需要提供的内容 | 宿主负责的工作 |
| --- | --- | --- |
| 注册临时预览模式 | 名称、标识、启停回调 | 在着色菜单展示，停用时撤销 |
| 查询当前材质槽 | 当前视口上下文 | 返回稳定槽 ID 与名称，无需导出 GLB |
| 设置临时底色 | 槽 ID、各层宽高、像素、颜色空间 | 校验容量与尺寸，按提交的层级采样，保留 UV 和相机 |
| 清理预览 | 预览会话标识 | 恢复材质，回收 GPU 资源，忽略过期异步结果 |

有了这些能力，DDS 解码和名称匹配可以移回插件，宿主无需识别特定插件 ID。首版只需自动采样，固定 LOD 和偏移可以后续增加。

## 复现和测试

宿主基线为 [c83de6b](https://github.com/AvroraCL/arachne/commit/c83de6b313fb6a1a504f2933d4b21e4cd56c532f)。可从已克隆的上游工作树新建独立测试分支，应用单个提交。

~~~sh
git fetch https://github.com/bfftp0502/arachne.git feat/mipmap-preview
git switch -c test-mip-view c83de6b313fb6a1a504f2933d4b21e4cd56c532f
git cherry-pick 7ec6e4707c17bbd945ddfb972780c88c29bbe97b
cd workbench/console
npm ci
node --test tests/viewport-mipmaps.test.mjs
~~~

[自动测试](https://github.com/bfftp0502/arachne/blob/7ec6e4707c17bbd945ddfb972780c88c29bbe97b/workbench/console/tests/viewport-mipmaps.test.mjs)使用内存生成的双色 DDS，覆盖手工层级保留、截断文件、渲染异常恢复和异步取消。两项测试均通过。

实测环境为 Windows、Chrome 和 Arachne 0.3.4 本地 Web 工作台副本，使用与基线一致的视口文件应用上述变更。安装 v0.2.0，载入 CM34 工程副本并选择车体和炮塔的四层 DDS。确认缩放过渡、切回普通材质、再次进入无需选文件、停用后入口消失及重新启用后入口恢复。未验证桌面安装包或游戏内的精确切换距离。

| 同一近景相机下的临时底色 | 切回工程材质后 |
| --- | --- |
| ![Mip 预览](shots/zoom-27.png) | ![恢复工程材质](shots/05-restored.png) |

没有 CM34 资源时，可给带 UV 的平面提供同名 DDS，四层分别为 256、128、64、32 像素的红、红、紫、蓝方图。拉远应由红过渡至蓝。切回普通材质后确认原图和视角保持不变。
