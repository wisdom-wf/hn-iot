/* 场景展示 · 3D 沙盘数据（方案示意）
   布局依据用户提供的两张 CAD 平面图（平面图/ 目录）简化重建：
   - floor1「1号楼 · 窑洞住宿区」：L 形——北侧双人间/单人间排 + 东侧窑洞双人间列 + 南侧平房公共区
   - floor2「大厅 · 康复公共区」：山字形——左翼三人间 + 中央大厅 + 右翼日间照料/治疗
   坐标为俯视逻辑坐标（x 向右、y 向下），单位约 0.01m；房间矩形 + 门向 + 家具类型。
   id 对应 products.js 真实设备；跳转 device.html?id=xxx。
   布点为方案示意，实际点位以现场勘测为准。 */
const SCENE_META={
  floor1:{name:'1号楼 · 窑洞住宿区',w:1000,h:720},
  floor2:{name:'大厅 · 康复公共区',w:1000,h:700}
};
/* kind: bed=双床 bed1=单床 bed3=三床 day=照料床位 table=圆桌 longtable=长桌 sofa=沙发
   kitchen=厨台 bath=卫浴 treat=诊疗床 plain=空房间 corridor=走廊（无墙）
   door: 开门朝向（N/S/E/W），该侧墙留门洞；open:true 表示开放区（无墙） */
const SCENE_ROOMS={
  floor1:[
    /* 北侧走廊 + 房间排（门朝北） */
    {name:'走廊',x:40,y:20,w:920,h:60,kind:'corridor'},
    {name:'失智双人间',x:40,y:80,w:150,h:170,kind:'bed',door:'N'},
    {name:'双人间',x:190,y:80,w:130,h:170,kind:'bed',door:'N'},
    {name:'双人间',x:320,y:80,w:130,h:170,kind:'bed',door:'N'},
    {name:'双人间',x:450,y:80,w:130,h:170,kind:'bed',door:'N'},
    {name:'单人间',x:580,y:80,w:180,h:170,kind:'bed1',door:'N'},
    {name:'厨房 · 备餐间',x:820,y:80,w:140,h:170,kind:'kitchen',door:'W'},
    /* 东侧窑洞列（门朝西，对竖向走廊） */
    {name:'走廊',x:760,y:80,w:60,h:610,kind:'corridor'},
    {name:'双人间',x:820,y:250,w:140,h:110,kind:'bed',door:'W'},
    {name:'双人间',x:820,y:360,w:140,h:110,kind:'bed',door:'W'},
    {name:'双人间',x:820,y:470,w:140,h:110,kind:'bed',door:'W'},
    {name:'临终关怀室',x:820,y:580,w:140,h:110,kind:'bed1',door:'W'},
    /* 南侧平房公共区（门朝北） */
    {name:'走廊',x:40,y:420,w:660,h:60,kind:'corridor'},
    {name:'燃气设备间',x:40,y:480,w:100,h:210,kind:'plain',door:'N'},
    {name:'棋牌 · 多功能厅',x:140,y:480,w:260,h:210,kind:'table',door:'N'},
    {name:'餐厅',x:400,y:480,w:140,h:210,kind:'table',door:'N'},
    {name:'家庭式起居室',x:540,y:480,w:100,h:210,kind:'sofa',door:'N'},
    {name:'卫生间',x:640,y:480,w:60,h:210,kind:'bath',door:'N'}
  ],
  floor2:[
    /* 左翼 3# 平房：三人间列（门朝东） */
    {name:'消控 / 监控室',x:40,y:40,w:200,h:140,kind:'plain',door:'E'},
    {name:'三人间',x:40,y:180,w:200,h:120,kind:'bed3',door:'E'},
    {name:'三人间',x:40,y:300,w:200,h:120,kind:'bed3',door:'E'},
    {name:'三人间',x:40,y:420,w:200,h:120,kind:'bed3',door:'E'},
    {name:'三人间',x:40,y:540,w:200,h:120,kind:'bed3',door:'E'},
    {name:'走廊',x:240,y:40,w:60,h:620,kind:'corridor'},
    /* 中央大厅（开放区） */
    {name:'入口门厅',x:300,y:40,w:400,h:120,kind:'plain',open:true},
    {name:'手工区',x:300,y:160,w:190,h:160,kind:'longtable',open:true},
    {name:'书画区',x:510,y:160,w:190,h:160,kind:'longtable',open:true},
    {name:'大厅活动区',x:300,y:320,w:400,h:100,kind:'plain',open:true},
    {name:'教室 · 餐厅',x:300,y:420,w:400,h:140,kind:'table',open:true},
    {name:'康复训练区',x:300,y:560,w:400,h:100,kind:'plain',open:true},
    /* 右翼 2# 平房：日间照料 / 医疗（门朝西） */
    {name:'走廊',x:700,y:40,w:60,h:620,kind:'corridor'},
    {name:'日间照料中心',x:760,y:40,w:200,h:150,kind:'day',door:'W'},
    {name:'日间照料中心',x:760,y:190,w:200,h:110,kind:'day',door:'W'},
    {name:'接待室',x:760,y:300,w:200,h:90,kind:'sofa',door:'W'},
    {name:'卫生间',x:760,y:390,w:100,h:70,kind:'bath',door:'W'},
    {name:'开水间',x:860,y:390,w:100,h:70,kind:'plain',door:'W'},
    {name:'治疗室',x:760,y:460,w:200,h:100,kind:'treat',door:'W'},
    {name:'诊室 · 评估室',x:760,y:560,w:200,h:100,kind:'plain',door:'W'}
  ]
};
const SCENE_CATS={
  sleep:{name:'睡眠监测',color:'#C4452F'},
  alarm:{name:'报警传感',color:'#C4452F'},
  care:{name:'看护通讯',color:'#5A5A5E'},
  health:{name:'健康检测',color:'#2E8B79'},
  life:{name:'生活辅助',color:'#D98254'},
  watch:{name:'手表手环',color:'#B8860B'},
  locator:{name:'定位守护',color:'#6E6E73'}
};
/* 点位坐标与 SCENE_ROOMS 同一逻辑坐标系 */
const SCENE_PINS=[
  // ===== 图1 窑洞住宿区（15 款）=====
  {f:1,x:115,y:165,id:'d038',cat:'sleep',room:'失智专区 · 双人间'},
  {f:1,x:255,y:165,id:'d042',cat:'alarm',room:'失智专区 · 生命体征'},
  {f:1,x:385,y:165,id:'d040',cat:'alarm',room:'双人间 · 跌倒监测'},
  {f:1,x:515,y:165,id:'d039',cat:'sleep',room:'双人间 · 睡眠监测'},
  {f:1,x:630,y:150,id:'d024',cat:'alarm',room:'失智专区 · SOS报警'},
  {f:1,x:700,y:205,id:'d001',cat:'watch',room:'失智专区 · 健康手表'},
  {f:1,x:790,y:120,id:'d053',cat:'care',room:'走廊 · 视频看护'},
  {f:1,x:790,y:430,id:'d052',cat:'alarm',room:'走廊 · 红外探测'},
  {f:1,x:890,y:165,id:'d031',cat:'alarm',room:'厨房 · 烟感报警'},
  {f:1,x:890,y:415,id:'d048',cat:'sleep',room:'双人房 · 睡眠戒指'},
  {f:1,x:200,y:585,id:'d028',cat:'alarm',room:'公共活动室 · 紧急按钮'},
  {f:1,x:330,y:585,id:'d047',cat:'health',room:'公共活动室 · 健康一体机'},
  {f:1,x:470,y:585,id:'d046',cat:'health',room:'餐厅 · AI舌诊'},
  {f:1,x:590,y:585,id:'d057',cat:'health',room:'起居室 · 体脂检测'},
  {f:1,x:670,y:585,id:'d035',cat:'alarm',room:'卫生间 · 水浸报警'},

  // ===== 图2 大厅康复区（15 款）=====
  {f:2,x:110,y:90,id:'d036',cat:'alarm',room:'消防控制室 · 声光报警'},
  {f:2,x:180,y:140,id:'d055',cat:'care',room:'监控室 · 视频看护'},
  {f:2,x:860,y:90,id:'d041',cat:'alarm',room:'日间照料 · 跌倒监测'},
  {f:2,x:860,y:240,id:'d069',cat:'sleep',room:'日间照料 · 睡眠治疗'},
  {f:2,x:810,y:345,id:'d045',cat:'health',room:'接待室 · 智能终端'},
  {f:2,x:910,y:345,id:'d050',cat:'health',room:'接待室 · 血糖分析仪'},
  {f:2,x:500,y:370,id:'d064',cat:'care',room:'大厅 · 4G无线电话机'},
  {f:2,x:395,y:240,id:'d051',cat:'health',room:'手工区 · 健康测试仪'},
  {f:2,x:605,y:240,id:'d002',cat:'watch',room:'书画区 · 4G老人手表'},
  {f:2,x:400,y:490,id:'d075',cat:'life',room:'教室餐厅 · 语音电热水壶'},
  {f:2,x:560,y:490,id:'d079',cat:'life',room:'教室餐厅 · 盲文电饭煲'},
  {f:2,x:910,y:425,id:'d077',cat:'life',room:'开水间 · 保温震动壶'},
  {f:2,x:860,y:510,id:'d068',cat:'health',room:'治疗室 · 电子血压计'},
  {f:2,x:140,y:360,id:'d074',cat:'alarm',room:'三人间 · 呼叫器'},
  {f:2,x:500,y:610,id:'d060',cat:'locator',room:'康复训练区 · 定位挂件'}
];