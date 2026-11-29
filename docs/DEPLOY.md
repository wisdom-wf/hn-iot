# 红泥物联官网 · 部署说明

## 线上地址
- **https://wisdomdance.cn/iot/**（无斜杠 `/iot` 会 301 跳到 `/iot/`）

## 服务器与路径
| 项 | 值 |
|---|---|
| 服务器 | <SERVER_IP>（SSH 别名 `<SSH_ALIAS>`，用户 <SSH_USER>，免密） |
| 目标目录 | `/var/www/iot/`（owner <SSH_USER>:<SSH_USER>） |
| Nginx 配置 | `/etc/nginx/sites-enabled/wisdomdance.conf` 的 443 server 块 |
| 配置备份 | `/etc/nginx/sites-enabled/wisdomdance.conf.bak.20261123161839` |

## Nginx location（本次新增）
```nginx
    # 红泥物联 IoT 官网（2026-11-23）
    location = /iot {
        return 301 /iot/;
    }
    location /iot/ {
        alias /var/www/iot/;
        index index.html;
        try_files $uri $uri/ /iot/index.html;
    }
```
注意：主站 server 的 root 是 `/var/www/jxy`，本子站用 `alias /var/www/iot/`（与 ycsl/kalakala 同模式）。改配置后必须先 `nginx -t` 再 reload。

## 本地 → 服务器文件映射
| 本地 | 服务器 |
|---|---|
| `index.html` | `/var/www/iot/index.html` |
| `device.html` | `/var/www/iot/device.html` |
| `products.js` | `/var/www/iot/products.js` |
| `devices-data.js` | `/var/www/iot/devices-data.js` |
| `consult-widget.css` / `.js` | `/var/www/iot/` |
| `contact-card.css` / `.js` | `/var/www/iot/`（顶部"联系咨询"弹窗，电话 19891412142） |
| `scene.css` / `scene.js` / `scene-data.js` | `/var/www/iot/`（场景展示模块：3D 沙盘 + 预览弹框） |
| `scene-loader.js` | `/var/www/iot/`（场景展示模块按需加载） |
| `solution-config-data.js` / `solution-config-core.js` | `/var/www/iot/`（方案包、房间与摆位数据） |
| `solution-config.js` / `solution-config.css` | `/var/www/iot/`（3D 方案配置器） |
| `assets/vendor/three.module.min.js` / `OrbitControls.js` | `/var/www/iot/assets/vendor/`（两个 3D 模块共享） |
| `assets/cases/*.webp` | `/var/www/iot/assets/cases/`（机构案例与 3D 回退图） |
| `assets/favicon.svg` | `/var/www/iot/assets/favicon.svg` |
| `assets/devices/dev001-086.webp` | `/var/www/iot/assets/devices/` |
| `assets/floorplans/floor1.webp` / `floor2.webp` | `/var/www/iot/assets/floorplans/`（场景底图） |

## 重新部署步骤
```bash
# 1. 准备干净文件集（只带运行必需文件，不要截图/打磨记录/备份）
DST=$(mktemp -d /tmp/iot-deploy.XXXXXX)
chmod 755 "$DST"
install -d -m 755 "$DST/assets/devices" "$DST/assets/floorplans" "$DST/assets/cases" "$DST/assets/vendor"
SRC="/Users/works/红泥业务/20-红泥IOT/红泥物联官网"
cp "$SRC"/{index.html,device.html,products.js,devices-data.js,consult-widget.css,consult-widget.js,contact-card.css,contact-card.js,scene.css,scene.js,scene-data.js,scene-loader.js,solution-config-data.js,solution-config-core.js,solution-config.js,solution-config.css} "$DST/"
cp "$SRC"/assets/devices/*.webp "$DST/assets/devices/"
cp "$SRC"/assets/floorplans/*.webp "$DST/assets/floorplans/"
cp "$SRC"/assets/cases/*.webp "$DST/assets/cases/"
cp "$SRC"/assets/favicon.svg "$DST/assets/"
cp "$SRC"/assets/vendor/{three.module.min.js,OrbitControls.js} "$DST/assets/vendor/"

# 2. 上传前备份线上版本，再同步（显式固定权限，避免 mktemp 的 700 目录导致 403）
ssh <SSH_ALIAS> "tar -czf ~/iot-backup-$(date +%Y%m%d-%H%M%S).tgz -C /var/www iot"
rsync -avz --delete "$DST/" <SSH_ALIAS>:/var/www/iot/
ssh <SSH_ALIAS> "find /var/www/iot -type d -exec chmod 755 {} + && find /var/www/iot -type f -exec chmod 644 {} +"

# 3. 验证
curl -sS -o /dev/null -w "%{http_code}\n" https://wisdomdance.cn/iot/   # 期望 200
curl -sS -o /dev/null -w "%{http_code}\n" https://wisdomdance.cn/iot/solution-config.js
curl -sS -o /dev/null -w "%{http_code}\n" https://wisdomdance.cn/iot/assets/vendor/three.module.min.js
```

## 部署记录
- **2026-11-23 16:18 首次上线**：92 个文件（6 代码 + 86 webp），1.5MB。nginx -t 通过，reload 成功。
  - 验证：`/iot`→301→`/iot/`；`/iot/` 200；`/iot/device.html?id=d038` 200；webp/js 200。
  - 浏览器实测：主页 6 睡眠卡 + 86 产品卡，点击跳转详情、参数/接口渲染、图片加载、咨询组件均正常，零 JS 错误。
  - 回归：主站 / jxy / ycsl / kalakala 均 200，不受影响。
- **2026-11-23 16:40 导航固定**：`nav` 从 sticky 改 fixed（根元素 overflow-x:hidden 会让 sticky 失效），+ `body padding-top:60px` + `html scroll-padding-top:76px` + 字号放大（链接 15px/CTA 14px）。增量传两个 HTML。
- **2026-11-24 21:20 场景展示模块上线**：新增 `#scene` 板块（A 等距沙盘封面 + B 轻微俯视 2.5D 交互主体）+ 4 个新文件（scene.css/js/data + 2 张 floorplan.webp）。30 款真实设备按房间语义布点（两图各 15），点标签弹预览框（左上"返回"关闭 / 右下"查看详情"跳 device.html），滚轮缩放、拖拽、tab 切图、分类筛选。nginx 未动，增量 scp 7 个文件。
  - 验证：主页/资源全 200；浏览器实测 15 标签、点标签 URL 不变只弹框、返回可关、详情跳 d038；主站/jxy/ycsl/kalakala 回归 200。

- **2026-11-24 23:40 UI 优化轮次上线**：依据 `UI-REVIEW.md` 六维审计完成整改并部署。
  - 数据：清洗 10 条薄描述；修正 `S0S/传戚器/体溫/防摔提升平衡力` 等错别字与 OCR 噪声；移除目录未展示的 `price/prices` 死字段（products 28K、devices-data 224K）。
  - 令牌：颜色/字重/字号收敛到 CSS 变量；青碧全站统一 `#2E8B79`；移除残留科技蓝；标题接入 Noto Serif SC；补充 favicon、canonical、OG 元信息。
  - 体验：留言表单补校验/错误提示/提交态；场景与联系弹窗补焦点陷阱与焦点还原；详情页补未知型号空状态、字段保护、裂图兜底、复制降级；场景图支持双指捏合缩放；标签补 ARIA 与方向键。
  - Nginx：`/iot/` 下 js/css/webp/svg 等静态资源 `expires 7d` + `public, immutable`；HTML 不缓存。配置备份 `wisdomdance.conf.bak.202611242340`。
  - 验证：首页/详情/坏链接 200；86 款目录、30 场景点位、资源全 200；主站/jxy/ycsl/kalakala 回归 200。

- **2026-11-25 01:25 场景模块 2.5D 等距沙盘重构上线**：放弃对原始 CAD 图做倾斜投影，改为 CSS/SVG 伪 2.5D（未引 Three.js）。
  - 地面层：JS 按 `SCENE_ROOMS` 生成 SVG 等距房间块（顶面色块 + 偏移墙沿暗面 + 直立房间名），cabinet 投影 `proj(gx,gy)=[gx-gy*0.5, gy*0.6]`，逻辑空间 1000×700。
  - 设备点位：接地椭圆投影 + 白底描边立体模型方块 + 分类描边 SVG 图标（床/铃/心电/电话/灯泡/手表/定位针）+ 直立短标签；标签按投影高度分上下排布，地图名截断 5 字，全名在 `title` 与预览弹框。
  - 交互保留：滚轮/双指缩放、拖拽平移、楼层切换、分类筛选、预览弹框与焦点陷阱/还原、Esc 关闭、方向键可达。
  - 校验：86 款产品、30 点位全部映射无缺失；点位投影无越界；`node --check` 全通过；桌面/二楼/移动端截图核对。
  - 部署：`/tmp/iot-deploy` 104 文件 rsync `--delete` 至 `/var/www/iot/`；线上备份 `~/iot-backup-20261125-2.5d.tgz`。复查：主页/详情/场景 js·css·data/图标/案例图 200；主站 jxy/ycsl/kalakala 回归 200；线上代码含 `sceneGround/GLYPHS/SCENE_ROOMS`，无 `sceneImg` 残留。

- **2026-11-25 01:45 场景底板可见性修复上线**：上一版房间白块与浅灰背景对比不足，底板近乎不可见。
  - 地面层重绘：先按房间并集画整块底板（暖色 `#ECE5D8`）+ 侧面厚度 `#C6BAA5`；再叠各房间顶面（白/米白交替）、描边 `#D6CDBC`、房间名 `#96907F` 加粗；房间侧面暗面 `#D8CDB8`。
  - 场景 css/js/data 引用加 `?v=20261125b` 版本号，规避静态资源 7 天 immutable 旧缓存。
  - 验证：一楼/二楼本地截图底板、房间边界、标签清晰；线上主页/详情/场景资源 200；jxy/ycsl/kalakala 回归 200。

- **2026-11-26 3D 方案配置器仿真度升级上线**：将“方案配置参考”的静态案例图升级为可交互 Three.js 实景户型，与下方“场景展示”保持同等仿真度。
  - 场景：卧室、客厅、厨房、卫生间、餐厅五个空间，补齐家具、装饰、门洞与门框、窗户、踢脚线、墙帽、柔光阴影及设备立体标记。
  - 交互：四个方案预设、设备标签与 3D 点选、产品详情跳转、缩放/复位视角；Three.js 继续按需加载，离屏暂停渲染，移动端降低像素比与阴影开销。
  - 数据：复用现有 86 款产品目录，方案配置与摆位数据独立维护，保持不展示价格。
  - 验证：5 项自动化测试全部通过；桌面端、375px 真机尺寸模拟、原场景展示、86 款目录及详情页回归通过；线上首页/详情页/3D 模块/资源均 200，生产浏览器确认 5 个房间、6 个安防点位、原场景 30 个标签且无横向溢出。
  - 部署：111 个运行文件，约 3.1MB；同步前创建线上备份，完成后目录权限统一为 755、文件权限统一为 644，`nginx -t` 通过。

- **2026-11-25 场景展示 Three.js 真 3D 沙盘上线**：把「场景展示」从 SVG 伪 2.5D 重写为 Three.js 实景沙盘（`scene.js` 引入 `assets/vendor/three.module.min.js` + `OrbitControls.js`，经 importmap）。
  - 建模：按真实 CAD 平面图重建——图1 L 形（北排双人/单人间 + 东侧窑洞列 + 南侧平房公共区）、图2 山字形（左翼三人间 + 中央大厅 + 右翼日间照料/治疗室）；矮墙、床、圆桌、长桌、沙发、厨卫体块用 `InstancedMesh` 绘制，带柔和阴影。
  - 修复：家具坐标与房间共用同一世界坐标系（`furnish(r,X,Z,...)`，X/Z 把图纸坐标平移到场景中心），解决整排床飘到楼外的偏移 bug。
  - 交互：拖动旋转、滚轮缩放、右键平移、开场自转（一碰即停）；文字标签始终正对屏幕（billboard）不变形；楼层切换、7 类筛选、30 款设备立牌、点立牌弹概况、跳详情页、键盘可达全部保留；不支持 WebGL 时回退平面图+点位。
  - 移动端：按屏幕宽高比自动计算相机距离使整层入画，窄屏标签收成彩色圆点、点按照样弹概况。
  - 验证：本地 Playwright 全通过（3D 拾取/筛选/缩放/切层/弹框，零 JS 报错）；桌面+375px 截图核对家具归位、楼外无漂浮、中文清晰。
  - 部署：106 文件 rsync `--delete` 至 `/var/www/iot/`；线上备份 `~/iot-backup-20261125-3d.tgz`；`?v=20261125c`。复查：主页/详情/scene.js·css·data/vendor 全 200；主站 jxy/ycsl/kalakala 回归 200；线上 `scene.js` 含 `furnish(r,X,Z` 修复签名。

- **2026-11-26 方案配置器自动旋转与案例页签顺序调整上线**：
  - 行为：方案配置器与“场景展示”一致，默认缓慢自转；拖动或滚轮后停止，复位视角也停止；尊重 `prefers-reduced-motion`。
  - 顺序：“方案配置参考”调整为第一个案例页签，“全域设备监控”调整为第二个，并改为按名称挂载配置器，避免后续排序造成索引错位。
  - 修复：房间标签锚点由错误的 `room.z` 改为 `room.y`，五个房间名称可正常投影显示。
  - 缓存：`solution-config.js` 引用升级为 `?v=20261126f`。
  - 验证：9 项自动化测试通过；生产页确认首/次页签正确、3D 画布加载、5 个房间标签与 6 个安防点位可见、自动旋转生效、拖动后停止、无横向溢出、无控制台错误。
  - 部署：仅更新 `index.html` 与 `solution-config.js`，线上备份 `~/iot-backup-20261126-192933.tar.gz`；文件权限 644，本地与线上 SHA-256 一致，首页及配置脚本均返回 HTTP 200。

- **2026-11-28 09:49 院区数字孪生模块上线**：把南市街道康养中心 Three.js V3 作为独立模块接入官网，地址 `https://wisdomdance.cn/iot/nanshi/`，首页「场景展示」板块底部新增入口卡（`.twin-entry`）跳转。
  - 架构：纯静态 ES module + 独立 importmap，`nanshi/vendor/` 内置 three **0.170**（min）+ OrbitControls + GLTFLoader + BufferGeometryUtils，与官网现有 r160 模块**隔离**，互不影响。
  - 集成：V3 内核 `src/*.js` 原样迁移，仅改 3 处——去掉 Vite 专有的 `import './style.css'`、GLTF 路径改相对、`scenarios.json` 转 `scenarios.js`（原生 ESM 不支持 import JSON）；HTML 外壳与 `style.css` 全部重写为官网风格（宣纸米/朱砂红/宋体），DOM id 与 data 契约保持不变。
  - 部署：线上备份 `~/iot-backup-20261128-094921.tgz`；上传 `index.html` + rsync `nanshi/`（18 文件约 2.8MB，未用 --delete 以保护其它目录）；目录 755 / 文件 644；nginx 未改。
  - 验证：首页/新页/js/three/addons/css/gltf/贴图全 200；主站与 jxy/ycsl/kalakala 回归 200；线上浏览器实测场景就绪 368ms、轮椅 GLTF `loaded`、设备差异 0、座椅 42 座 0 错、9 视角切换、告警五阶段、首页入口点击跳转均正常，控制台零 error。

- **2026-11-28 数字孪生模块易用性/性能优化上线**（阶段B 第一梯队 P3+P5+P2）：
  - P5 易用性：新增首次进入 3 步引导浮层（`nanshi-guide-seen` localStorage 记忆，不重复打扰）；切到智能点位等视角时自动开启设备图层（内核已有）。
  - P2 性能：移动端/小屏 `setPixelRatio` 上限 1.7→1.25、桌面→1.5；`IntersectionObserver` + `document.hidden` 离屏暂停渲染（暂停时消耗 delta 防恢复跳变）。
  - P3 文档：新增 `nanshi/README.md`，明确 `countMismatches`/`seatingAudit` 为**只读属性非函数**，修正旧交接文档口径歧义。
  - 部署：线上备份 `*-opt.tgz`；仅更新 `nanshi/index.html`、`style.css`、`src/main.js`、新增 `README.md`；本地与线上 main.js SHA-256 一致。线上浏览器实测引导/场景/视角全正常，零 error。
  - 待后续：P1 写实化（PBR/精细模型，需授权素材）、P4 架构（main.js 拆分 + TypeScript + 自动化测试）。

- **2026-11-28 10:35 设备点击 + 告警可读性重点优化上线**（应用户反馈"设备不能点、模拟场景看不清"）：
  - 设备可点击：设备图层改为默认开启；每个设备加透明大热区（0.9m）+ InstancedMesh 红点标记（295 个合批成 2 个 draw call），点击通过 `instanceId` 反查设备信息；加 hover 手型光标。实测网格点击命中无线门磁/卫浴拉绳/接警声光等设备，右侧详情栏正确显示。
  - 告警可读性：告警点改为三层扩散脉冲环 + 发光光柱；路线加粗发光主带 + 贴地投影线；护理员球体 + 光晕（出发/途中两阶段都显示）；新增场景内红色阶段文字浮层（如"3# 居室床头呼叫 / 4/5 到床旁核查"）；点击演示时相机自动聚焦告警点。
  - 性能：InstancedMesh 合批后 draw call 约 9686（未合批前一度 10274）；像素比/离屏暂停优化保持。
  - 部署：线上备份 `*-interaction.tgz`；仅更新 `nanshi/src/main.js`，本地/线上 SHA-256 一致（`53edef61…`）；线上实测设备点击、告警、零 error，HTTP 200。

- **2026-11-28 10:55 门接地 + 网络中枢 + 布线示意上线**（应用户"门没接地、总机房是运营商主干入口、增加各区布线"）：
  - 门接地：按各建筑地板顶面统一校正——3#/2# 房间门、1# 平房玻璃门、入口门楼栅条（原悬空 0.29m）、窑洞卫浴隔断、窑洞拱窗门扇（改坐窗台 sill 上）。
  - 网络中枢：3# 监控室（3-C01）即总机房，新增 `buildNetworkHub()`：3 台 42U 机柜（核心交换/服务器/存储）、ODF 光纤配线架、运营商主干光缆入户（橙色管）、防火墙、UPS、配线区、中枢地台标识；均带点击说明，不计入 V1.3 295 件核数。
  - 新增第 10 个视角「园区网络中枢」（`data-view=hub`），相机对角俯看机房全景，进入时自动开启布线图层；侧栏/移动 tab/详情页/计数 01/10 同步。
  - 布线示意：新增独立 `cabling` 图层（默认关闭，侧栏可开关），橙色主干从总机房辐射大厅/护理站/窑洞两段/1#/入口，青色支线到各区机柜；线缆与节点可点击查看说明，明确"方案示意非施工路由"。拾取加 `firstVisibleHit()` 过滤隐藏图层对象。
  - 部署：线上备份 `*-geo.tgz`；更新 main.js/index.html/style.css，SHA-256 一致（`e01c2908…`）；线上实测 10 视角、机房、布线自动开、设备 295、零 error，HTTP 200。

- **2026-11-29 12:06 设备点击根治 + 中央大厅贴墙/吸顶修正上线**（应用户"基于最新代码解决设备不能点，中央大厅几个设备没贴墙"）：
  - 根因：红点标记用 `depthTest:false` 画在最前，但射线拾取仍按场景深度排序，屋顶/楼板先命中；透明热区半径偏小，密集点位还会选到相邻设备。把设备从普通拾取集合中拆出优先拾取，并在红点重叠时按屏幕距离取最近中心；热区放大到 1.05m。
  - 大厅位置：A03/A04 墙面呼叫点贴到大厅左右侧墙并转向；大厅 AP、跌倒雷达、吸顶摄像机、BLE 接收器抬到雨棚板底或入口门楣；A01 热水壶样机移到接待台台面内。修复移动端 `ResizeObserver` 未同步 canvas CSS 尺寸的问题，增加 window resize/orientationchange 兜底。
  - 验证：本地 8 视角 207 次点击 207/207 命中；390px 宽移动端 40/40 命中；线上总览 80/80 命中。设备 295 件、数量差异 0、10 视角切换与告警五阶段正常、控制台零 error。
  - 部署：线上备份 `/home/<SSH_USER>/iot-nanshi-backup-20261129-120653.tgz`；更新 `nanshi/index.html` 与 `nanshi/src/main.js`，本地/线上 SHA-256 一致（`main.js` 为 `21ff37e6…`）；`?v=20261129e`。首页/主站/jxy/ycsl/kalakala 均 200。

- **2026-11-29 14:02 区域设备树清单上线**（应用户“按房间区域做树形列表，点项定位模型，点详情弹介绍框”）：
  - 信息架构：区域→房间/功能区→设备三层树，7 个一级区域、37 个房间/功能区节点、295 件设备全部入树；未明确房间进入“待复核点位”，本轮实际为 0。
  - 数据：在 `addDevice()` 中生成 `areaPath`，与场景共用 `deviceInstances` 单一数据源；新增 `src/device-tree.js` 负责树构建、数量统计、搜索、展开/收起、选中态。
  - 交互：右侧检查器新增“空间信息/设备清单”标签页；设备行单击平滑飞行定位并显示 billboard 高亮环；“详情”按钮打开 `<dialog>`，复用 `info` 字段并同步右侧详情卡；场景点击设备反向同步树选中；搜索支持点位、名称、房间和常用别名（如“墙面呼叫”）；移动端通过顶部“设备清单”按钮打开底部抽屉。
  - 验证：树 295 行、7 区域、37 房间；`A03-C03` 定位后相机到 `[-4.66,2.57,9.4]`；详情弹窗字段与点位编号正确；`A12-I19` 场景点击反向同步树选中；中文别名搜索命中 8 个 C03；390px 抽屉开关正常；10 视角与告警演示正常，控制台零 error。
  - 部署：线上备份 `/home/<SSH_USER>/iot-nanshi-backup-20261129-140233.tgz`；更新 `nanshi/index.html`、`style.css`、`src/main.js`，新增 `src/device-tree.js`；四个文件本地/线上 SHA-256 一致；`?v=20261129n`。首页/主站/jxy/ycsl/kalakala 均 200。

- **2026-11-29 15:14 设备清单布局修复上线**（用户反馈“新增的设备清单这一页布局完全错误”）：
  - 根因：`style.css` 改了但未升版本号，浏览器 7 天强缓存命中旧样式，导致标签页/输入框/树节点退化成原生样式；同时搜索时强制展开全部区域与房间，窄抽屉内形成拥挤长列表。
  - 修复：`style.css` 增加 `?v=20261129p`；右侧检查器加宽到 320px，移动端抽屉加宽到 420px/94vw；树节点统一单行截断、详情按钮固定宽度、面板禁止横向溢出；搜索结果改为独立扁平列表，不再展开整棵树。
  - 验证：800px 抽屉与 1440px 桌面均无横向溢出（面板 scrollWidth=clientWidth）；“墙面呼叫”搜索 8 条扁平结果；设备行定位、详情弹窗、点位编号与控制台零 error 均通过。
  - 部署：线上备份 `/home/<SSH_USER>/iot-nanshi-backup-20261129-151420.tgz`；更新 `nanshi/index.html`、`style.css`、`src/device-tree.js`；本地/线上 SHA-256 一致；样式 `?v=20261129p`、脚本 `?v=20261129p`。首页/主站/jxy/ycsl/kalakala 均 200。

- **2026-11-29 15:41 选中图钉与名称优先上线**（用户反馈“选中设备用图钉标识，红圈太突兀；编号只是内部使用，名字优先”）：
  - 交互：选中反馈从 billboard 红圈改为地图图钉 sprite（CanvasTexture，始终朝向相机）；选中时隐藏该设备红点与光晕、取消选中恢复，避免图钉与红圈叠加；图钉缩放 0.44×0.55，带轻微呼吸浮动。
  - 信息层级：`addDevice()` 的 `info.title` 改为纯设备名称；设备树、搜索结果、详情弹窗、空间信息卡均名称优先；点位编号变为小号灰字/内部点位标签。详情弹窗标题字号提升到 20px，型号编码降为小徽标。
  - 缓存：`device-tree.js` 的 import 也带 `?v=`，与 `style.css`/`main.js` 同步升到 `?v=20261129t`，避免 7 天 immutable 缓存导致子模块旧文件。
  - 验证：295 件设备；`A03-C03` 定位后 `getSelectionMarker()` 返回 `device-selection-pin`、可见、缩放 0.44×0.55；“墙面呼叫”命中 8 条，首行名称“公共区有线呼叫”、编号“A03-C03”次级显示；详情弹窗名称 20px、编码小徽标、内部点位标签正确；390px 抽屉 `scrollWidth=clientWidth=390`，控制台零 error。
  - 部署：线上备份 `/home/<SSH_USER>/iot-nanshi-backup-20261129-154128.tgz`；更新 `nanshi/index.html`、`style.css`、`src/main.js`、`src/device-tree.js`；四个文件本地/线上 SHA-256 一致（`4722434a…`/`30c97468…`/`0e75b789…`/`f2f861ae…`）；样式与脚本均 `?v=20261129t`。首页/主站/jxy/ycsl/kalakala 均 200。

- **2026-11-29 20:02 窑洞门窗正面比例优化上线**（用户提供正面照片，反馈“入户门高度不正确”）：
  - 参照照片把拱券门窗拆成“上部半圆玻璃 + 下部落地门/实体装饰板”两段：入户门从窑洞地板顶面 `y=0.29` 落地到横梁 `y=2.02`（约 1.73m），不再从 0.94m 窗台起步；门头与起拱线齐平。
  - 下部左侧补窄玻璃与深灰门扇，右侧改为落地 ivory 实体板并绘制三枚交叠菱形；上部拱窗按横梁、上横梁和竖向分格重排；石拱券外环由 `r+0.255` 收窄到 `r+0.20`，避免顶到檐口。
  - 新增诊断接口 `window.__nanshiScene.renderOnce()`，便于无头浏览器强制渲染一帧后截图核对。
  - 验证：本地与线上窑洞视角截图均显示门落地、横梁齐平、菱形装饰板与拱窗分格正常；295 件设备未受影响；浏览器控制台零 error。
  - 部署：线上备份 `/home/<SSH_USER>/iot-nanshi-backup-20261129-200213.tgz`；更新 `nanshi/index.html`、`src/main.js`；本地/线上 SHA-256 一致（`dde346bf…`/`f5792dea…`）；样式与脚本均 `?v=20261129v`。首页/主站/jxy/ycsl/kalakala 均 200。

- **2026-11-29 20:44 设备清单树单列化 + 移动端底部抽屉上线**（用户反馈“父节点占用大量空白、移动端树把中央显示区全部覆盖，父节点要改成 +/− 开关单列排列”）：
  - 根因：旧实现把整个子树 `div` 塞进父节点 `<button>`（`button.append(children)`），父按钮包住所有后代形成巨大空白框，且存在 button 嵌套 button 的非法结构；移动端检查器为 `min(420px,94vw)` / `100vw` 全屏侧栏，盖住整个场景。
  - 重构：`src/device-tree.js` 改为扁平行列表，7 区域 + 37 房间 + 295 设备共 339 个同级行，靠 `--depth` 缩进区分层级；父节点用 `+`/`−` 开关，`aria-expanded` 同步；button 嵌套数归零。搜索结果仍为独立扁平列表。
  - 移动端：设备清单改为底部抽屉（桌面右侧检查器不变），高度 `58vh`、顶部圆角、拖拽把手、半透明遮罩；点遮罩或 × 收起，上方约 354px（42vh）保留 3D 场景可见。
  - 验证：展开/收起、搜索“墙面呼叫”8 条、定位与详情弹窗均正常；桌面/线上无横向溢出；390px 抽屉 `top=354 / height=490 / backdrop=block`，线上控制台零 error。
  - 部署：线上备份 `/home/<SSH_USER>/iot-nanshi-backup-20261129-204427.tgz`；更新 `nanshi/index.html`、`style.css`、`src/main.js`、`src/device-tree.js`；四个文件本地/线上 SHA-256 一致（`b9588de0…`/`a6c0823d…`/`df9a844a…`/`cd4ac2cd…`）；均 `?v=20261129w`。首页/主站/jxy/ycsl/kalakala 均 200。

- **2026-11-29 21:01 设备物理位置合理性修正上线**（用户反馈“门磁贴门上、呼叫器贴墙上，检查不符合物理规律的位置；部署后清理旧备份”）：
  - 审计纠正：窑洞入户门门磁原坐标已贴合门扇（archFacade 门扇中心局部 x≈-0.61、门磁 -0.66），无需改；真正问题在机柜/药柜门磁与拉绳。
  - 门磁：A08 核心机柜门磁由 y=2.10（悬在柜顶 1.79 上方）改贴机柜正面 z=centerZ-0.98+0.37、y=1.46；A19 药柜门磁由 (x+4.65,2.10,z+0.70)（离柜 1.66m）改贴药柜门 z=centerZ-0.96-0.23、y=1.30、朝 -Z；后勤 B04/B05/B09/B12 门磁由房间内部改贴洗衣区西墙与 1# 各房间门框（wing1DoorZ）。
  - 呼叫器/拉绳：3# 卫浴拉绳由 x=bath.x-0.38（悬空）改贴西外墙内表面 x=spec.x-4.76、朝 +X；窑洞卫浴拉绳由房间中央 (0.08,bath.z) 改贴后墙 z=-depth/2+0.39、朝房内；床头呼叫保持贴墙。
  - 吸顶设备：窑洞失智样板卫浴跌倒雷达由 y=2.76（低于隔断顶）抬到 y=2.86 贴隔断顶沿。
  - 验证：本地+线上均 295 件、数量差异 0；8 个修正点位图钉坐标本地/线上完全一致；场景点击定位图钉+设备树选中联动正常；控制台零 error。
  - 部署：线上备份 `/home/<SSH_USER>/iot-nanshi-backup-20261129-210130.tgz`；仅更新 `nanshi/index.html`、`nanshi/src/main.js`，本地/线上 SHA-256 一致（`73fd7d0e…`/`3231252f…`）；样式与脚本均 `?v=20261129x`。首页/主站/jxy/ycsl/kalakala 均 200。
  - **备份清理**：按用户长期要求，删除上上次及更早的 5 个备份，仅保留最近 2 个（210130/204427）。此后每次部署成功后清理旧备份、只留 2 份。

- **2026-11-29 21:13 左下角卡片「查看详情」上线**（用户要求“左下角显示卡片添加详情按钮，点击跳转到对应设备详情页面”，选择跳转官网产品详情页）：
  - 交互：`.scene-caption` 卡新增 `#caption-detail-btn`（朱砂红按钮）；选中可映射设备时显示、选中建筑/功能区或初始态隐藏。点击后新标签打开官网产品页 `../device.html?id=dXXX`；映射不到的设备退回本页 `#device-dialog` 详情弹窗。
  - 映射：`DEVICE_PRODUCT` 按功能语义把方案点位编码对到官网产品库——I15 门磁→d034、I04 水浸→d035、I02/I14 跌倒雷达→d040、I08 体脂秤→d057、I07 血压计→d068、I01/I13 睡眠监测→d038、I06 手环→d004、C01/C03 呼叫→d074、C02 拉绳→d028、I18 定位卡→d063、I09 热水壶→d075、V01 摄像机→d055；交换机/机柜/光模块等无商品则不映射。
  - 实现：`syncCaptionDetail()` 依据 `data.pointId` 反查设备序号控制按钮显隐；按钮点击读 `DEVICE_PRODUCT[device.code]`，有则 `window.open(PRODUCT_PAGE+id,'_blank','noopener')`，无则 `openDeviceDetail(device)`。
  - 验证：本地+线上三态一致；按钮朱砂红底白字 76×27px、落在卡片内；线上 `device.html?id=d034`=200 且为“无线门磁”；295 件、差异 0、控制台零 error；全站回归 200。
  - 部署：线上备份 `/home/<SSH_USER>/iot-nanshi-backup-20261129-211338.tgz`；更新 `nanshi/index.html`、`style.css`、`src/main.js`，哈希一致；均 `?v=20261129y`。备份清理：删除更早的 `204427`，仅保留最近 2 份。

- **2026-11-29 22:41 配套项目文档上线**（用户“告一段落，总结回顾项目并编写配套文档”）：
  - 新增 `院区数字孪生项目文档.html`（约 28KB，官网朱砂红/宣纸米风格），八章：项目概述、技术架构、功能清单、实施历程（四阶段 14 轮）、关键技术攻坚、数据与口径、使用与运维、边界与后续；含目录锚点、成果数据卡、时间线、映射说明与回归清单。
  - 配套改动：`nanshi/README.md` 补物理位置修正、左下角详情与相关文档指引；nanshi 页面顶部加“项目文档”入口（新标签）；首页入口卡文案“9 个视角”更正为“10 个视角”。
  - 验证：HTML 结构校验无未闭合标签、8 章 8 锚点全有效；本地与线上文档均 200；本地/线上三文件 SHA-256 一致；全站回归 200。
  - 部署：整站备份 `/home/<SSH_USER>/iot-backup-20261129-224116.tgz`；`nanshi` 版本升到 `?v=20261129z`。
  - 备份清理：按长期铁律清理整站旧备份 8 份，`iot-backup-*` 与 `iot-nanshi-backup-*` 两套现均只保留最近 2 份。

## 待办 / 已知边界
- 顶部"联系咨询"已接入真实电话：**19891412142（源头厂家销售）**，点击弹出联系卡片，支持一键拨打（`tel:`）与复制号码；主页导航/CTA/页脚、详情页导航/页脚均已接入。
- 咨询留言目前存浏览器 localStorage（演示），**正式接收留言需接后端接口或表单服务**。
- 场景仿真数据、JSON 接口为「示意」，非真实实时数据 / 以实际对接文档为准。
- 场景展示布点为**方案示意**（按房间语义分配真实设备），非现场实际点位，页面已注明"实际点位以现场勘测为准"。底图来自用户提供的两张 CAD 平面图，已设计化为纸底线稿。
- `/iot/` 下 js/css/webp/svg/png/jpg/ico/woff 等静态资源已配置 7 天 `public, immutable` 缓存；HTML 不缓存。改资源时同步更新 `?v=` 版本号。
