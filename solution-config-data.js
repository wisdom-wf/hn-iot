const SOLUTION_ROOMS={
  bedroom:{name:'卧室',x:40,y:40,w:330,h:250,kind:'bedroom',door:'E'},
  living:{name:'客厅',x:390,y:40,w:370,h:250,kind:'living',door:'S'},
  kitchen:{name:'厨房',x:40,y:310,w:300,h:210,kind:'kitchen',door:'N'},
  bathroom:{name:'卫生间',x:360,y:310,w:180,h:210,kind:'bathroom',door:'W'},
  dining:{name:'餐厅',x:540,y:310,w:220,h:210,kind:'dining',door:'N'}
};

const SOLUTION_PLACEMENTS={
  smoke:{productId:'d031',room:'kitchen',x:230,z:350,quantity:1},
  gas:{productId:'d032',room:'kitchen',x:270,z:410,quantity:1},
  water:{productId:'d035',room:'bathroom',x:480,z:480,quantity:1},
  door:{productId:'d034',room:'living',x:410,z:70,quantity:2},
  sos:{productId:'d028',room:'bedroom',x:330,z:180,quantity:1},
  infrared:{productId:'d052',room:'living',x:700,z:180,quantity:1},
  sleepPad:{productId:'d038',room:'bedroom',x:170,z:160,quantity:1},
  sleepBelt:{productId:'d039',room:'bedroom',x:110,z:160,quantity:1},
  vital:{productId:'d042',room:'bedroom',x:260,z:90,quantity:1},
  fall:{productId:'d040',room:'bedroom',x:300,z:240,quantity:1},
  watch:{productId:'d002',room:'bedroom',x:80,z:90,quantity:1},
  terminal:{productId:'d045',room:'living',x:470,z:120,quantity:1},
  glucose:{productId:'d050',room:'living',x:590,z:220,quantity:1},
  bp:{productId:'d068',room:'living',x:700,z:240,quantity:1},
  bodyfat:{productId:'d057',room:'bathroom',x:420,z:400,quantity:1},
  nightlight:{productId:'d037',room:'bedroom',x:320,z:260,quantity:2},
  kettle:{productId:'d075',room:'kitchen',x:160,z:430,quantity:1},
  rice:{productId:'d079',room:'kitchen',x:80,z:430,quantity:1},
  locator:{productId:'d060',room:'living',x:720,z:90,quantity:1},
  phone:{productId:'d064',room:'living',x:620,z:150,quantity:1}
};

const SOLUTION_PRESETS={
  security:{id:'security',name:'基础安防',desc:'烟感、燃气、水浸、门磁与紧急呼叫，先守住高风险点位。',items:['smoke','gas','water','door','sos','infrared']},
  sleep:{id:'sleep',name:'睡眠守护',desc:'非接触睡眠监测、生命体征雷达与跌倒监测，覆盖整夜守护。',items:['sleepPad','sleepBelt','vital','fall','watch']},
  health:{id:'health',name:'健康管理',desc:'把血压、血糖、体脂与健康终端接入日常健康管理。',items:['terminal','glucose','bp','bodyfat','watch']},
  daily:{id:'daily',name:'生活辅助',desc:'语音家电、起夜照明、定位与固定电话，照顾日常起居。',items:['nightlight','kettle','rice','locator','phone']}
};
