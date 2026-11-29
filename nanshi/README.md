# 院区数字孪生模块（nanshi）

南市街道区域养老服务中心 Three.js V3 场景，作为红泥物联官网的独立模块部署于 `https://wisdomdance.cn/iot/nanshi/`。

## 架构

- 纯静态 ES module + 独立 importmap。`vendor/` 内置 three **0.170**（min）+ OrbitControls + GLTFLoader + BufferGeometryUtils，与官网主站的 r160 模块隔离，互不影响。
- `src/*.js` 为 V3 内核，仅作 3 处适配：去掉 Vite 专有的 `import './style.css'`、`scenarios.json` 转 `scenarios.js`（原生 ESM 不能直接 import JSON）、GLTF 改相对路径。场景逻辑未改。
- `src/device-tree.js` 是新增的区域设备树组件，只消费 `deviceInstances` 的 `areaPath`，不另建设备数据源。
- 源码来自 `丁峰项目方案/outputs/南市街道康养中心-Codex交接包/09-ThreeJS-V3/`，后续内核更新需同步这三处适配。

## 诊断接口（浏览器控制台）

`window.__nanshiScene` 暴露的是**只读快照对象/属性**，按属性读取，不要当函数调用：

```js
window.__nanshiScene.countMismatches        // 数组，设备数量差异，正常为 []
window.__nanshiScene.seatingAudit           // 对象，如 { checked: 42, faults: [] }
window.__nanshiScene.sceneReadyMs           // 场景构建耗时(ms)
window.__nanshiScene.getWheelchairAssetState()  // 函数，返回 'loaded' / 'fallback'
window.__nanshiScene.getRenderStats()       // 函数，返回 draw call 等
window.__nanshiScene.getDeviceTotal()       // 函数，返回设备实例总数 295
window.__nanshiScene.getDeviceScreenPositions()  // 函数，返回各设备红点的屏幕坐标（点击回归测试用）
window.__nanshiScene.getDeviceAreaPaths()    // 函数，返回 295 件设备的区域归属
window.__nanshiScene.getSelectedDeviceIndex() // 函数，返回当前选中设备下标
window.__nanshiScene.focusDeviceByPointId('A03-C03') // 函数，按点位编号定位，供自动化测试用
window.__nanshiScene.getSelectionMarker() // 函数，返回选中图钉的可见性、位置与缩放
window.__nanshiScene.renderOnce() // 函数，手动渲染一帧，便于无头浏览器截图核对
```

> 旧交接文档曾把 `countMismatches`/`seatingAudit` 写成可调用形式，照抄会得到 `TypeError`。本模块以属性形式暴露，按上面写法读取。

## 已实施的优化

- P5 易用性：首次进入显示 3 步引导浮层（localStorage 记忆，不重复打扰）；切到智能点位等视角时自动开启设备图层。
- P2 性能：移动端/小屏像素比上限降到 1.25（桌面 1.5）；场景离屏或页面隐藏时暂停渲染。
- 设备点击：设备单独优先拾取；红点重叠时按屏幕距离取最近中心；透明热区放大到 1.05m；hover 同步使用设备优先判定。
- 大厅摆放：A03/A04 呼叫点贴左右侧墙；大厅 AP、跌倒雷达、吸顶摄像机、BLE 接收器贴雨棚板底或入口门楣；热水壶样机落到接待台台面。
- 移动端：canvas CSS 尺寸随容器同步，补充 window resize/orientationchange 兜底。
- 设备清单：区域→房间→设备三层树；点设备行平滑定位并显示图钉，点“详情”打开与场景演示同口径的弹窗；支持搜索与场景点击反向同步。
- 树形结构：所有节点（区域/房间/设备）为同级扁平行，按层级用缩进区分；父节点用 `+`/`−` 按钮展开收起，父节点不再包裹子树，避免旧实现里父按钮包住整棵子树形成的大块空白。
- 移动端：设备清单改为底部抽屉（约 58vh），上方保留 3D 场景可见；配半透明遮罩、拖拽把手，点遮罩或关闭按钮收起。
- 搜索结果：独立扁平列表，不强制展开整棵树；单行截断、按钮固定宽度、面板禁止横向溢出。样式与脚本均带 `?v=` 版本号，避免 7 天 immutable 缓存导致旧文件。
- 选中标记与信息层级：选中设备改用地图图钉 sprite，自动隐藏该设备原红点/光晕、取消选中再恢复，避免图钉与红圈叠加；设备名称优先显示，点位编号与型号编码降级为小号灰字/内部标签，详情弹窗与空间信息卡同步调整。
- 窑洞门窗：按用户提供的正面照片重做拱券门窗比例；入户门从窑洞地板落地到横梁（约 1.73m），左侧保留窄玻璃，右侧改为落地实体菱形装饰板；拱窗分格与分块石拱券同步调整，外缘收窄避让檐口。
- 物理位置：机柜/药柜/后勤门磁贴到柜门与门框；3#、窑洞卫浴拉绳贴墙；卫浴跌倒雷达贴隔断顶沿。判断贴附关系按建模函数反推构件局部坐标，双面门磁注意 rotationY（朝 -Z 的门用 π、朝 +X 的墙用 π/2）。
- 左下角详情：`.scene-caption` 新增"查看详情"按钮，仅选中设备时显示；`DEVICE_PRODUCT` 把方案点位按功能语义映射到官网产品 id（如 I15→d034 门磁、I07→d068 血压计），有映射则新标签打开 `../device.html?id=xxx`，无映射（交换机、机柜等）退回本页 `#device-dialog`。

## 相关文档

- 项目总览与交付说明：`../院区数字孪生项目文档.html`
- 部署与迭代记录：`../DEPLOY.md`

## 待优化（后续）

- P1 写实化：主体建筑 PBR 材质、精细人物与关键设备 GLTF 替换（需授权素材）。
- P4 架构：约 1,870 行 `main.js` 继续按功能拆模块，引入 TypeScript 与自动化测试。
