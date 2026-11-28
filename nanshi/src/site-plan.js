// Metres. X runs from the 3# side to the 2# side; negative Z is the front row.
// Widths, wing depth and areas are on the two supplied plan PDFs. The hall depth
// is an area/width working value, not a surveyed wall-to-wall dimension.
export const PLAN = Object.freeze({
  hall: { x: 0, z: 0, width: 15.05, depth: 434.54 / 15.05, area: 434.54, depthStatus: '由面积/宽度推算，待测绘' },
  wing3: { x: -12.575, z: 0, width: 10.10, depth: 25.60, area: 258.56 },
  wing2: { x: 12.575, z: 0, width: 10.10, depth: 25.60, area: 258.56 },
  north: { x: 0, z: -30.5, depth: 7.7, widths: [3.65, ...Array(11).fill(4), 3.65], areaGroup: 817.28 },
  east: { x: 29.5, zStart: -18.5, bay: 3.6, depth: 7.7 },
  wing1: { x: 0, z: 32.2, width: 37.3, depth: 273 / 37.3, area: 273 },
  basementArea: 28.86,
  areaSum: 2070.80,
  entrance: { x: -1.8, z: 43.4, status: '入口仅为外观示意，位置待现场复核' },
});

export const WING3_ROOMS = [
  { id: '3-C01', name: '消防控制室／监控室', beds: 0, area: 33.38, status: '图纸可辨' },
  ...Array.from({ length: 6 }, (_, i) => ({
    id: `3-R${String(i + 1).padStart(2, '0')}`,
    name: `三人间 ${i + 1}`,
    beds: 3,
    status: 'V1.3 房床表方案编号，待门牌签认',
  })),
];

// The top two labels are legible on the hall plan. Remaining cells are grouped
// by visible functions; their exact internal partitions remain a survey item.
export const WING2_ROOMS = [
  { id: '2-01', name: '日间照料中心 1', beds: 0, area: 33.38, status: '图纸可辨' },
  { id: '2-02', name: '日间照料中心 2', beds: 0, area: 32.45, status: '图纸可辨' },
  { id: '2-03', name: '接待／茶室／办公', beds: 0, status: 'A23 接待候选，功能组合待核' },
  { id: '2-04', name: '起居／两处无障碍卫生间', beds: 0, status: 'A18／A09 功能组合待现场复核' },
  { id: '2-05', name: '护理站／备餐', beds: 0, status: '护理站位置按 A08 候选，房间分隔待核' },
  { id: '2-06', name: '观察／治疗', beds: 0, status: 'A10 治疗候选，功能组合待核' },
  { id: '2-07', name: '日间照料中心 3／留观', beds: 0, status: 'A07 方案标注，房间边界待复核' },
];

export const NORTH_ROOMS = Array.from({ length: 13 }, (_, i) => ({
  id: `C-N${String(i + 1).padStart(2, '0')}`,
  name: i >= 8 ? `窑洞北段 ${i + 1} · 失智专区样板` : `窑洞北段 ${i + 1}`,
  beds: i < 9 ? 2 : 1,
  status: 'V1.3 方案编号，待运营方房床表和门牌签认',
}));

export const EAST_ROOMS = Array.from({ length: 9 }, (_, i) => ({
  id: `C-E${String(i + 1).padStart(2, '0')}`,
  name: i === 8 ? '窑洞东段末端临终关怀室' : `窑洞东段 ${i + 1}`,
  beds: i === 8 ? 1 : 2,
  status: 'V1.3 方案编号，待运营方房床表和门牌签认',
}));

// V1.3 point-list functions. Their physical room order is illustrative.
export const WING1_FUNCTIONS = [
  { id: 'B06', name: '餐厅', widthShare: 0.23 },
  { id: 'B09', name: '厨房／备餐', widthShare: 0.20 },
  { id: 'B07', name: '浴室', widthShare: 0.12 },
  { id: 'B10', name: '认知症疗愈／音乐活动', widthShare: 0.22 },
  { id: 'B11', name: '包间', widthShare: 0.11 },
  { id: 'B12', name: '财务／档案', widthShare: 0.12 },
];

export const HALL_ZONES = [
  { id: 'reception', name: '接待与辅具展示', short: '接待展示', x: -2.7, z: -10.4, w: 4.9, d: 3.3, status: '图纸功能区' },
  { id: 'lounge', name: '休闲接待／阅读／茶歇', short: '休闲阅读', x: 3.3, z: -4.4, w: 5.0, d: 5.1, status: '图纸功能区' },
  { id: 'craft', name: '手工区', short: '手工活动', x: -3.9, z: 0.9, w: 5.5, d: 4.6, status: '图纸功能区' },
  { id: 'calligraphy', name: '书法绘画区', short: '书画创作', x: 3.9, z: 0.9, w: 5.5, d: 4.6, status: '图纸功能区' },
  { id: 'dining', name: '教室／餐厅／棋牌区', short: '餐厅棋牌', x: 0, z: 9.1, w: 12.6, d: 7.1, status: '图纸功能区' },
  { id: 'rehab', name: '康复训练区', short: '康复训练', x: 12.575, z: 8.4, w: 8.6, d: 5.0, status: '图纸功能区，2# 侧界面' },
];

export const SOURCE_NOTES = [
  '大厅修改平面.pdf：两侧平房各 10.10×25.60 米，中央横向 15.05 米；面积分别为 258.56、434.54、258.56 平方米。',
  '#1号楼窑洞平面图.pdf：窑洞 817.28 平方米，1# 平房 273 平方米，地下一层 28.86 平方米；图纸附注 28 间居室、57 床。',
  '智慧康养设备及点位清单 V1.3：北段 C-N01—C-N13、东段 C-E01—C-E09、3# 六间三人房；方案编号尚需现场签认。',
  '整体朝向与 7+7 分列由用户在 2026-11-27 确认。外围间距、部分功能分隔、门窗净尺寸仍待测绘。',
];
