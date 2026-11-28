# 红泥物联 · 官网与院区数字孪生

红泥物联官网源码与「南市街道区域养老服务中心」院区数字孪生模块的归档仓库。

- **线上地址**：https://wisdomdance.cn/iot/
- **数字孪生**：https://wisdomdance.cn/iot/nanshi/
- **技术形态**：纯静态站点（HTML + CSS + 原生 ES Module），无构建步骤；Three.js 通过 importmap 本地加载。

## 一、仓库结构

```
.
├── index.html                 官网首页（睡眠监测 / 产品目录 / 场景展示 / 方案配置 / 案例）
├── device.html                设备详情页（?id=d038 形式）
├── products.js / devices-data.js   86 款产品数据与点位映射
├── scene.js / scene-data.js / scene-loader.js  首页 3D 设备布点沙盘（three r160）
├── solution-config*.js        3D 方案配置器（与沙盘共用 vendor 的 three r160）
├── consult-widget.* / contact-card.*   咨询与联系组件
├── assets/
│   ├── devices/               86 张产品实拍 webp
│   ├── cases/                 机构案例图
│   ├── floorplans/            场景底图
│   └── vendor/                three r160 + OrbitControls（官网两个 3D 模块共享）
├── nanshi/                    院区数字孪生模块（独立 three 0.170，见下）
└── docs/                      设计依据、评审记录、部署说明、评估报告
```

## 二、院区数字孪生模块（nanshi/）

一个可交互的 Three.js 三维原型，用于方案汇报与沟通。

- **10 个视角**：院区总览、入口门楼、窑洞立面、中央大厅、照护康复、智能化点位、护理站、样板房、三人间、**园区网络中枢**
- **第一人称漫游**：WASD 行走、鼠标转向、Esc 退出，带主要墙体/门洞/家具碰撞约束
- **智能设备点位**：V1.3 一期 295 件设备逐类建模，红点标记可点击查看详情
- **告警模拟**：3 个本地 JSON 事件，五阶段护理响应路线 + 场景内文字浮层（模拟数据，非真实接入）
- **网络中枢**：3# 监控室按"运营商主干入口 + 园区总机房"建模（机柜、ODF、主干光缆、防火墙、UPS）
- **布线示意**：可开关图层，橙色主干从总机房辐射各区，青色支线到末端（方案示意，非施工路由）

模块自带 `nanshi/README.md`，含诊断接口、集成改动说明与待优化项。

### 技术要点

- 独立 `nanshi/vendor/` 内置 **three 0.170**（min）+ OrbitControls + GLTFLoader，通过独立 importmap 与官网 r160 隔离，两个版本互不干扰。
- 内核 `src/*.js` 从交接包迁移，仅 3 处适配：去掉 Vite 的 CSS import、`scenarios.json` 转 `scenarios.js`（原生 ESM 不能 import JSON）、GLTF 改相对路径。
- 295 个设备红点用 `InstancedMesh` 合批成 2 个 draw call；场景离屏或页面隐藏时暂停渲染。
- 轮椅 GLTF 为 Poly Haven CC0 授权，来源与 SHA-256 见交接包 `ASSETS.md`。

## 三、本地运行

仓库是纯静态站点，任选一种方式：

```bash
# Python
python3 -m http.server 8822
# 打开 http://localhost:8822/ 与 http://localhost:8822/nanshi/
```

或 `npx serve .`。**不要用 file:// 直接打开**——ES Module 与 importmap 需要 HTTP 协议。

## 四、部署

见 `docs/DEPLOY.md`（公开仓库版已脱敏：服务器 IP、SSH 别名、登录用户用 `<...>` 占位）。要点：

- 站点用 nginx `alias /var/www/iot/` 部署到 `wisdomdance.cn/iot/`
- 上传前先备份线上版本，rsync 增量同步，**不用 `--delete`** 以免误删其它目录
- 改资源时同步更新 `?v=` 版本号规避 7 天 immutable 缓存
- 线上验证：首页/详情/3D 模块资源全 200，主站与其它子站回归

## 五、边界声明

- 场景设备坐标、房间分隔、布线走向、设备安装面均为**方案示意**，不是施工放线或竣工依据。
- 告警与护理响应为本地模拟 JSON，未接真实设备或护理平台。
- 历史 V2 源码未取得；V3 为独立新建工程，不冒充 V2 升级。
- 现场尺寸、门位、消防/机电/无线覆盖需现场勘测与专业设计确认。

## 六、文档索引

| 文档 | 内容 |
|---|---|
| `docs/DEPLOY.md` | 部署流程、nginx 配置、历次上线记录与踩坑 |
| `docs/brand-spec.md` | 品牌色（朱砂/宣纸米/墨黑/青碧）、字体与资产规范 |
| `docs/UI-REVIEW.md` | UI 六维审计与整改 |
| `docs/NETWORK-*.md` | 网络与 433MHz/NB 需求分析 |
| `docs/product-facts.md` / `direction*.md` | 产品事实与方向确认 |
| `docs/南市街道康养中心-ThreeJS-V3-评估报告.html` | 交付评估报告（可用性/易用性/专业性） |
| `nanshi/README.md` | 数字孪生模块接口、优化记录与待办 |
