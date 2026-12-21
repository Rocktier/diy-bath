// 参数 Schema、纯设计风格库（零第三方商标名）、双语词典、材质定义与默认配置

export const PANEL_T = 18;
export const D_WALL = 300;

export const MATERIALS = {
  white:     { c: 0xf4f5f3, r: 0.42, cc: 0.12 },
  cream:     { c: 0xeee8dc, r: 0.45, cc: 0.08 },
  sage:      { c: 0x8ea396, r: 0.50, cc: 0.06 },
  navy:      { c: 0x2a3b4e, r: 0.36, cc: 0.18 },
  graphite:  { c: 0x454c54, r: 0.44, cc: 0.08 },
  oak:       { c: 0xc9a374, r: 0.62, cc: 0.04 },
  walnut:    { c: 0x5c4230, r: 0.55, cc: 0.08 },
  black:     { c: 0x222528, r: 0.34, cc: 0.16 },
  stone:     { c: 0xd9d7d1, r: 0.28, cc: 0.22 },
  marble:    { c: 0xf1f0ec, r: 0.18, cc: 0.42 },
  brass:     { c: 0xc5a25b, r: 0.26, m: 0.90 },
  concrete:  { c: 0x9aa0a4, r: 0.78, cc: 0.02 },
  terrazzo:  { c: 0xe6e1d7, r: 0.36, cc: 0.18 }
};

export const DEFAULT_ROOM = {
  wallStyle: 'tile',       // 'tile' | 'microcement' | 'white' | 'wood'
  wallLeft: false,         // L 型左侧墙
  wallRight: false,        // L 型/U 型右侧墙
  roomWidth: 2200,         // 左右墙内净宽（当启用左右墙时生效）
  pipeCorner: 'none',      // 'none' | 'left' | 'right'（卫生间墙角包管立柱）
  pipeW: 180,              // 包管柱宽
  pipeD: 180,              // 包管柱深
  showPlumbing: true       // 施工图/设计模式下显示水电角阀与排污口点位
};

export const DEFAULT_PRICING = {
  currency: 'CNY',         // 'CNY' | 'USD'
  mode: 'linear',          // 'linear'（按延米）| 'area'（按展开面积）
  vanityPerM: 2200,        // 主柜延米单价（元/米）
  boardPerSqm: 580,        // 板材展开面积单价（元/㎡）
  counterPerM: 1100,       // 岩板/石材台面延米单价
  basinEach: 680,          // 单盆含下水配件
  faucetEach: 420,         // 龙头单价
  mirrorPerM: 1280,        // 镜柜延米单价
  lensEach: 780,           // 异形智能镜单价
  shelfPerSqm: 750,        // 侧柜/高柜投影面积单价
  hardwareSet: 180,        // 每组五金导轨/铰链加价
  markup: 1.0,             // 零售报价系数（1.0 = 直接展示标价，可设成本加成）
  showCost: false,         // 是否在报价区显示底价对比
  studioName: 'VanityLab Studio',
  studioPhone: '',
  templateId: 'standard'       // 'standard' | 'store' | 'factory'（门店版解锁）
};

export const DEFAULTS = {
  vanity: {
    width: 900, depth: 520, height: 600,
    carcassStyle: 'frameless', // 'frameless'（欧标无框）| 'faceFrame'（美式前框）
    drawerCount: 2, doorCount: 0, drawerSplit: 0.5,
    frontLayout: 'stack', doorSide: 'left', doorShare: 0.45,
    panelStyle: 'flat', dropPanel: false, hardware: 'chrome',
    floatLight: false, grip45: false, handle: 'recessed',
    handleHole: 96, handleLen: 128,
    basin: 'integrated', basinShape: 'roundRect',
    basinW: 430, basinD: 300, basinDepth: 150, drainOffset: 0,
    basinCount: 1, faucetCount: 'one',
    mount: 'wall', topHeight: 850,
    counterThick: 26, overhang: 'standard', backsplash: true,
    rot: 0, open: 0, material: 'white', countertop: 'stone'
  },
  mirror: {
    width: 900, height: 700, depth: 150,
    doors: 2, doorSplit: 0.5, openSide: 'none', openShare: 0.25,
    bottomShelf: false, smartMirror: false,
    led: true, lightStyle: 'top', ledWidth: 10,
    bottomHeight: 1080, rot: 0, open: 0,
    material: 'white', wLock: false, bLock: false
  },
  shelf: {
    width: 400, height: 1600, depth: 350,
    shelves: 4, open: 0, openMode: 'full', openFrom: 0.45,
    mount: 'wall', rot: 0, material: 'oak'
  },
  lens: {
    width: 600, height: 800, depth: 30,
    shape: 'rect', flip: 0, frame: 'graphite',
    led: true, lightStyle: 'top', ledWidth: 10, defog: false,
    bottomHeight: 1000, rot: 0, wLock: false, bLock: false
  }
};

export const SCHEMAS = {
  vanity: [
    { k: 'width', l: 'Width', min: 450, max: 2000, step: 10 },
    { k: 'depth', l: 'Depth', min: 400, max: 620, step: 10 },
    { k: 'height', l: 'Carcass height', min: 350, max: 820, step: 10 },
    { k: 'carcassStyle', l: 'Carcass style', t: 'select', o: ['frameless', 'faceFrame'] },
    { k: 'drawerCount', l: 'Drawers', min: 0, max: 4, step: 1, raw: true },
    { k: 'doorCount', l: 'Doors', min: 0, max: 4, step: 1, raw: true },
    { k: 'drawerSplit', l: 'Drawer split', min: 0.3, max: 0.7, step: 0.01, raw: true, show: p => p.drawerCount === 2 },
    { k: 'frontLayout', l: 'Front layout', t: 'select', o: ['stack', 'split'] },
    { k: 'doorSide', l: 'Hinge / Door side', t: 'select', o: ['left', 'right'], show: p => p.doorCount > 0 },
    { k: 'doorShare', l: 'Door share', min: 0.3, max: 0.7, step: 0.01, raw: true, show: p => p.frontLayout === 'split' && p.doorCount > 0 && p.drawerCount > 0 },
    { k: 'panelStyle', l: 'Panel style', t: 'select', o: ['flat', 'framed', 'fluted'] },
    { k: 'dropPanel', l: 'Drop-down panel', t: 'bool' },
    { k: 'floatLight', l: 'Floating underlight', t: 'bool' },
    { k: 'grip45', l: '45° bevel grip', t: 'bool', show: p => p.handle === 'recessed' },
    { k: 'hardware', l: 'Hardware finish', t: 'select', o: ['chrome', 'brass'] },
    { k: 'handle', l: 'Handle', t: 'select', o: ['recessed', 'bar', 'knob', 'none'] },
    { k: 'handleHole', l: 'Handle hole pitch', min: 32, max: 320, step: 8, show: p => p.handle === 'bar' },
    { k: 'handleLen', l: 'Handle length', min: 60, max: 800, step: 10, show: p => p.handle === 'bar' },
    { k: 'basin', l: 'Basin', t: 'select', o: ['integrated', 'vessel', 'none'] },
    { k: 'basinShape', l: 'Basin shape', t: 'select', o: p => p.basin === 'vessel' ? ['square', 'round'] : ['roundRect', 'square', 'round', 'oval'], show: p => p.basin !== 'none' },
    { k: 'basinW', l: 'Basin length', min: 240, max: 800, step: 10, show: p => p.basin !== 'none' },
    { k: 'basinD', l: 'Basin width', min: 200, max: 500, step: 10, show: p => p.basin !== 'none' },
    { k: 'basinDepth', l: 'Basin depth', min: 80, max: 260, step: 10, show: p => p.basin !== 'none' },
    { k: 'drainOffset', l: 'Drain X offset', min: -120, max: 120, step: 10, show: p => p.basin !== 'none' },
    { k: 'basinCount', l: 'Basins', min: 1, max: 2, step: 1, raw: true, show: p => p.basin !== 'none' },
    { k: 'faucetCount', l: 'Faucets', t: 'select', o: ['one', 'two'], show: p => p.basinCount === 2 && p.basin !== 'none' },
    { k: 'mount', l: 'Mount', t: 'select', o: ['wall', 'floor'] },
    { k: 'topHeight', l: 'Carcass top height', min: 600, max: 1100, step: 10, show: p => p.mount === 'wall' },
    { k: 'counterThick', l: 'Countertop thickness', min: 12, max: 60, step: 2 },
    { k: 'overhang', l: 'Countertop overhang', t: 'select', o: ['standard', 'none'] },
    { k: 'backsplash', l: 'Backsplash', t: 'bool' },
    { k: 'material', l: 'Cabinet finish', t: 'select', o: Object.keys(MATERIALS) },
    { k: 'countertop', l: 'Countertop finish', t: 'select', o: ['stone', 'marble', 'white', 'black', 'oak', 'concrete', 'terrazzo'] }
  ],
  mirror: [
    { k: 'width', l: 'Width', min: 250, max: 2000, step: 10 },
    { k: 'height', l: 'Height', min: 500, max: 1200, step: 10 },
    { k: 'depth', l: 'Depth', min: 100, max: 300, step: 10 },
    { k: 'doors', l: 'Doors', min: 0, max: 3, step: 1, raw: true },
    { k: 'doorSplit', l: 'Left door share', min: 0.35, max: 0.75, step: 0.01, raw: true, show: p => p.doors === 2 },
    { k: 'openSide', l: 'Open shelf side', t: 'select', o: ['none', 'left', 'right', 'both', 'center', 'archLeft', 'archRight'] },
    { k: 'openShare', l: 'Open shelf share', min: 0.15, max: 0.4, step: 0.05, raw: true, show: p => p.openSide !== 'none' },
    { k: 'bottomShelf', l: 'Bottom display shelf', t: 'bool' },
    { k: 'smartMirror', l: 'Smart display panel', t: 'bool' },
    { k: 'led', l: 'LED light', t: 'bool' },
    { k: 'lightStyle', l: 'Light style', t: 'select', o: ['none', 'top', 'back', 'ring', 'ringRect', 'sides', 'front'], show: p => p.led },
    { k: 'ledWidth', l: 'LED strip width', min: 6, max: 40, step: 2, show: p => p.led },
    { k: 'bottomHeight', l: 'Bottom above floor', min: 800, max: 1800, step: 10 },
    { k: 'material', l: 'Cabinet finish', t: 'select', o: Object.keys(MATERIALS) }
  ],
  shelf: [
    { k: 'width', l: 'Width', min: 250, max: 1200, step: 10 },
    { k: 'height', l: 'Height', min: 600, max: 2400, step: 10 },
    { k: 'depth', l: 'Depth', min: 300, max: 600, step: 10 },
    { k: 'shelves', l: 'Shelves', min: 0, max: 6, step: 1, raw: true },
    { k: 'mount', l: 'Mount', t: 'select', o: ['wall', 'floor'] },
    { k: 'openMode', l: 'Structure mode', t: 'select', o: ['full', 'half', 'closed'] },
    { k: 'openFrom', l: 'Open starts at', min: 0.2, max: 0.7, step: 0.05, raw: true, show: p => p.openMode === 'half' },
    { k: 'material', l: 'Finish', t: 'select', o: Object.keys(MATERIALS) }
  ],
  lens: [
    { k: 'shape', l: 'Shape', t: 'select', o: ['rect', 'circle', 'ellipse', 'capsule', 'arch', 'notched'] },
    { k: 'flip', l: 'Tilt angle', min: 0, max: 60, step: 5, raw: true },
    { k: 'width', l: 'Width', min: 300, max: 1400, step: 10 },
    { k: 'height', l: 'Height', min: 300, max: 1500, step: 10 },
    { k: 'depth', l: 'Depth', min: 20, max: 80, step: 5 },
    { k: 'frame', l: 'Frame', t: 'select', o: ['graphite', 'brass', 'white', 'black', 'oak'] },
    { k: 'led', l: 'LED light', t: 'bool' },
    { k: 'lightStyle', l: 'Light style', t: 'select', o: ['none', 'top', 'back', 'ring', 'ringRect', 'sides', 'front'], show: p => p.led },
    { k: 'ledWidth', l: 'LED strip width', min: 6, max: 40, step: 2, show: p => p.led },
    { k: 'defog', l: 'Defog heater', t: 'bool' },
    { k: 'bottomHeight', l: 'Bottom above floor', min: 800, max: 1600, step: 10 }
  ]
};

// 纯设计流派预设库（彻底剥离第三方品牌商标名，满足全球 App Store 与商标合规）
export const STYLE_COLLECTIONS = [
  {
    id: 'nordic', n: 'Nordic Minimal', zh: '北欧极简',
    presets: [
      {
        n: 'Pure Float 900', zh: '极简悬空 900', d: '900 · integrated · recessed grip', dzh: '900 · 一体台下盆 · 隐形拉手',
        items: [
          { t: 'vanity', x: 0, z: 0, p: { width: 900, depth: 520, height: 560, drawerCount: 2, basin: 'integrated', handle: 'recessed', material: 'white', countertop: 'stone', counterThick: 18, floatLight: true } },
          { t: 'mirror', x: 0, z: 0, p: { width: 900, height: 700, depth: 140, doors: 2, bottomHeight: 1100, led: true, lightStyle: 'top', material: 'white' } }
        ]
      },
      {
        n: 'Double Float 1400', zh: '双盆旗舰 1400', d: '1400 · double basin · marble', dzh: '1400 · 双盆双龙头 · 大理石',
        items: [
          { t: 'vanity', x: 0, z: 0, p: { width: 1400, depth: 540, height: 580, drawerCount: 4, basin: 'integrated', basinCount: 2, faucetCount: 'two', handle: 'recessed', material: 'cream', countertop: 'marble', counterThick: 20, floatLight: true } },
          { t: 'mirror', x: 0, z: 0, p: { width: 1400, height: 720, depth: 150, doors: 3, led: true, lightStyle: 'top', bottomHeight: 1100, material: 'cream' } }
        ]
      },
      {
        n: 'Compact Studio 600', zh: '小户型紧凑 600', d: '600 · compact · wall hung', dzh: '600 · 极窄小卫 · 悬空单抽',
        items: [
          { t: 'vanity', x: 0, z: 0, p: { width: 600, depth: 450, height: 540, drawerCount: 1, basin: 'integrated', handle: 'none', material: 'white', countertop: 'white', counterThick: 16 } },
          { t: 'lens', x: 0, z: 0, p: { shape: 'arch', width: 520, height: 780, frame: 'brass', led: true, lightStyle: 'back', bottomHeight: 1080 } }
        ]
      }
    ]
  },
  {
    id: 'japandi', n: 'Japandi Wood', zh: '原木侘寂',
    presets: [
      {
        n: 'Warm Oak 1000', zh: '暖橡木格栅 1000', d: '1000 · fluted oak · arch mirror', dzh: '1000 · 原木格栅 · 拱形开放镜柜',
        items: [
          { t: 'vanity', x: 0, z: 0, p: { width: 1000, depth: 520, height: 580, drawerCount: 2, panelStyle: 'fluted', basin: 'integrated', handle: 'none', material: 'oak', countertop: 'stone', counterThick: 20, backsplash: false } },
          { t: 'mirror', x: 0, z: 0, p: { width: 1000, height: 720, depth: 150, doors: 2, openSide: 'archRight', openShare: 0.28, led: true, lightStyle: 'top', bottomHeight: 1100, material: 'oak' } }
        ]
      },
      {
        n: 'Walnut Suite 1200', zh: '胡桃木双抽 1200', d: '1200 · walnut · brass hardware', dzh: '1200 · 胡桃木 · 黄铜拉手 + 侧柜',
        items: [
          { t: 'vanity', x: 0, z: 0, p: { width: 1200, depth: 540, height: 580, drawerCount: 2, doorCount: 1, frontLayout: 'split', hardware: 'brass', handle: 'bar', handleLen: 220, basin: 'vessel', basinShape: 'round', material: 'walnut', countertop: 'terrazzo', counterThick: 24 } },
          { t: 'mirror', x: 0, z: 0, p: { width: 1200, height: 700, depth: 150, doors: 2, openSide: 'left', openShare: 0.25, bottomShelf: true, led: true, bottomHeight: 1150, material: 'walnut' } },
          { t: 'shelf', x: 800, z: 0, p: { width: 350, height: 1500, depth: 350, shelves: 4, openMode: 'half', material: 'walnut' } }
        ]
      }
    ]
  },
  {
    id: 'architectural', n: 'Architectural Dark', zh: '意式岩板',
    presets: [
      {
        n: 'Monolith 1000', zh: '暗夜岩板 1000', d: '1000 · graphite · concrete top', dzh: '1000 · 石墨灰无拉手 · 悬空灯带',
        items: [
          { t: 'vanity', x: 0, z: 0, p: { width: 1000, depth: 520, height: 520, drawerCount: 2, basin: 'integrated', handle: 'none', material: 'graphite', countertop: 'concrete', counterThick: 16, overhang: 'none', backsplash: false, floatLight: true } },
          { t: 'mirror', x: 0, z: 0, p: { width: 1000, height: 720, depth: 140, doors: 2, smartMirror: true, led: true, lightStyle: 'sides', bottomHeight: 1080, material: 'graphite' } }
        ]
      },
      {
        n: 'Obsidian Double 1500', zh: '黑金双盆 1500', d: '1500 · double · brass trim', dzh: '1500 · 双盆双龙头 · 环绕灯带',
        items: [
          { t: 'vanity', x: 0, z: 0, p: { width: 1500, depth: 560, height: 560, drawerCount: 4, basin: 'integrated', basinCount: 2, faucetCount: 'two', hardware: 'brass', handle: 'recessed', material: 'black', countertop: 'marble', counterThick: 20, floatLight: true } },
          { t: 'mirror', x: 0, z: 0, p: { width: 1500, height: 740, depth: 150, doors: 2, openSide: 'center', openShare: 0.24, led: true, lightStyle: 'ringRect', bottomHeight: 1100, material: 'black' } }
        ]
      }
    ]
  },
  {
    id: 'american', n: 'American Shaker', zh: '美式线框',
    presets: [
      {
        n: 'Shaker 36" (914mm)', zh: '美式 36 寸落地柜', d: '36" · face-frame · floor standing', dzh: '914mm(36") · 美式前框 · 落地双门',
        items: [
          { t: 'vanity', x: 0, z: 0, p: { width: 914, depth: 533, height: 813, carcassStyle: 'faceFrame', mount: 'floor', drawerCount: 0, doorCount: 2, panelStyle: 'framed', hardware: 'brass', handle: 'knob', basin: 'integrated', basinShape: 'oval', material: 'navy', countertop: 'marble', counterThick: 30, backsplash: true } },
          { t: 'lens', x: 0, z: 0, p: { shape: 'rect', width: 762, height: 914, frame: 'brass', led: false, bottomHeight: 1120 } }
        ]
      },
      {
        n: 'Shaker Double 60" (1524mm)', zh: '美式 60 寸双盆柜', d: '60" · face-frame · double vanity', dzh: '1524mm(60") · 门抽混排 · 双盆落地',
        items: [
          { t: 'vanity', x: 0, z: 0, p: { width: 1524, depth: 559, height: 813, carcassStyle: 'faceFrame', mount: 'floor', drawerCount: 3, doorCount: 2, frontLayout: 'split', doorShare: 0.65, panelStyle: 'framed', hardware: 'brass', handle: 'bar', handleLen: 160, basin: 'integrated', basinCount: 2, faucetCount: 'two', material: 'sage', countertop: 'marble', counterThick: 30 } },
          { t: 'mirror', x: 0, z: 0, p: { width: 1524, height: 762, depth: 140, doors: 3, led: true, lightStyle: 'top', bottomHeight: 1140, material: 'sage' } }
        ]
      }
    ]
  }
];

export const TILES = [
  {
    g: 'Cabinets', items: [
      { l: 'Single Basin 600', ic: 'cab1', s: '600 · compact', t: 'vanity', p: { width: 600, depth: 480, drawerCount: 2 } },
      { l: 'Single Basin 800', ic: 'cab1', s: '800 · best seller', t: 'vanity', p: { width: 800, depth: 520, drawerCount: 2 } },
      { l: 'Single Basin 900', ic: 'cab1', s: '900 · standard', t: 'vanity', p: {} },
      { l: 'Single Basin 1000', ic: 'cab1', s: '1000 · wide', t: 'vanity', p: { width: 1000, depth: 540, drawerCount: 2 } },
      { l: 'Double Basin 1200', ic: 'cab2', s: '1200 · two basins', t: 'vanity', p: { width: 1200, depth: 540, basinCount: 2, faucetCount: 'two', drawerCount: 4 } },
      { l: 'Double Basin 1400', ic: 'cab2', s: '1400 · large', t: 'vanity', p: { width: 1400, depth: 560, basinCount: 2, faucetCount: 'two', drawerCount: 4 } },
      { l: 'Floor Standing 800', ic: 'floor', s: '800 · floor', t: 'vanity', p: { width: 800, depth: 520, height: 780, mount: 'floor', drawerCount: 2 } },
      { l: 'American 36" Shaker', ic: 'floor', s: '914 · face-frame', t: 'vanity', p: { width: 914, depth: 533, height: 813, carcassStyle: 'faceFrame', mount: 'floor', drawerCount: 0, doorCount: 2, panelStyle: 'framed', material: 'navy', countertop: 'marble', hardware: 'brass', handle: 'knob' } },
      { l: 'One Door Two Drawers', ic: 'oneTwo', s: '900 · split layout', t: 'vanity', p: { width: 900, drawerCount: 2, doorCount: 1, frontLayout: 'split', basin: 'integrated' } },
      { l: 'Sub Mother Drawers', ic: 'drawers', s: '900 · unequal drawers', t: 'vanity', p: { width: 900, drawerCount: 2, drawerSplit: 0.35 } },
      { l: 'Drop Panel Vanity', ic: 'oneTwo', s: '900 · drop panel', t: 'vanity', p: { width: 900, dropPanel: true, doorCount: 0, drawerCount: 2 } }
    ]
  },
  {
    g: 'Fronts & Storage', items: [
      { l: 'Drawer Bank', ic: 'drawers', s: '3 drawers', t: 'vanity', p: { width: 700, drawerCount: 3, doorCount: 0, basin: 'none' } },
      { l: 'Door Cabinet', ic: 'doors', s: '2 doors', t: 'vanity', p: { width: 800, drawerCount: 0, doorCount: 2, basin: 'none' } },
      { l: 'Open Shelf Unit', ic: 'open', s: '3 shelves', t: 'shelf', p: { height: 900, shelves: 3, openMode: 'full' } },
      { l: 'Tall Side Cabinet', ic: 'tall', s: '400 · 1600 h', t: 'shelf', p: { openMode: 'half' } },
      { l: 'Closed Tall Cabinet', ic: 'doors', s: '350 · closed door', t: 'shelf', p: { width: 350, height: 1500, depth: 350, shelves: 4, openMode: 'closed' } }
    ]
  },
  {
    g: 'Mirror', items: [
      { l: 'Equal Double Door Mirror', ic: 'mir2eq', s: '900 · 50:50', t: 'mirror', p: { doors: 2, doorSplit: 0.5 } },
      { l: 'Unequal Double Door Mirror', ic: 'mir2uneq', s: '900 · 65:35', t: 'mirror', p: { doors: 2, doorSplit: 0.65 } },
      { l: 'Triple Door Beauty Mirror', ic: 'mir3', s: '1200 · 3 zones', t: 'mirror', p: { width: 1200, height: 700, doors: 3, led: true } },
      { l: 'Mirror + Left Open Shelf', ic: 'mirOpenL', s: '900 · left shelf', t: 'mirror', p: { doors: 2, openSide: 'left', openShare: 0.3 } },
      { l: 'Mirror + Right Open Shelf', ic: 'mirOpenR', s: '900 · right shelf', t: 'mirror', p: { doors: 2, openSide: 'right', openShare: 0.3 } },
      { l: 'Mirror Doors + Center Shelf', ic: 'mirCenter', s: '1000 · center shelf', t: 'mirror', p: { width: 1000, doors: 2, openSide: 'center', openShare: 0.28 } },
      { l: 'Arch Open Mirror', ic: 'mirOpenL', s: '900 · arch shelf', t: 'mirror', p: { doors: 2, openSide: 'archLeft', openShare: 0.3 } },
      { l: 'Smart Mirror Cabinet', ic: 'mirSmart', s: '900 · smart panel', t: 'mirror', p: { doors: 2, smartMirror: true, bottomShelf: true } }
    ]
  },
  {
    g: 'Lens', items: [
      { l: 'Rect Smart Mirror', ic: 'lensRect', s: '600 · frame', t: 'lens', p: { shape: 'rect', width: 600, height: 800 } },
      { l: 'Round LED Mirror', ic: 'lensCircle', s: 'Ø600 · round', t: 'lens', p: { shape: 'circle', width: 600, height: 600, frame: 'brass', lightStyle: 'ring' } },
      { l: 'Oval Mirror', ic: 'lensOval', s: '500 · soft', t: 'lens', p: { shape: 'ellipse', width: 500, height: 800 } },
      { l: 'Capsule Mirror', ic: 'lensCapsule', s: '500 · trend', t: 'lens', p: { shape: 'capsule', width: 500, height: 1000 } },
      { l: 'Arch Mirror', ic: 'lensArch', s: '600 · arch', t: 'lens', p: { shape: 'arch', width: 600, height: 900 } }
    ]
  },
  {
    g: 'Lighting (on selection)', items: [
      { l: 'No Light', s: 'plain · none', t: 'lens', a: 'light', v: 'none', ic: 'lightNone' },
      { l: 'Top Light Bar', s: 'top · sensor', t: 'lens', a: 'light', v: 'top', ic: 'lightTop' },
      { l: 'Backlit Glow', s: 'behind · soft', t: 'lens', a: 'light', v: 'back', ic: 'lightBack' },
      { l: 'Round Track Light', s: 'ring · 3-color', t: 'lens', a: 'light', v: 'ring', ic: 'lightRing' },
      { l: 'Side Lights', s: 'dual · soft', t: 'lens', a: 'light', v: 'sides', ic: 'lightSides' },
      { l: 'Front Light Bar', s: 'front · bright', t: 'lens', a: 'light', v: 'front', ic: 'lightFront' }
    ]
  },
  {
    g: 'Hardware (on selection)', items: [
      { l: 'Bar Handle', ic: 'bar', s: 'metal bar', a: 'handle', v: 'bar' },
      { l: 'Recessed Grip', ic: 'recessed', s: '45° groove', a: 'handle', v: 'recessed' },
      { l: 'Knob', ic: 'knob', s: 'round', a: 'handle', v: 'knob' },
      { l: 'No Handle', ic: 'none', s: 'handleless', a: 'handle', v: 'none' }
    ]
  }
];

export const I18N = {
  en: {
    tagline: 'Parametric Vanity Studio',
    design: 'Design', dimMode: 'Drafting', renderMode: 'Studio',
    persp: '3D', front: 'Front', side: 'Side', top: 'Top', fit: 'Fit',
    sceneBtn: 'Quick Setup', undo: 'Undo', redo: 'Redo', export: 'Export',
    sheetBtn: 'Client Proposal (PDF)', dxfBtn: 'CAD 2D Drawing (DXF)', pngBtn: '4K Render (PNG)', glbBtn: '3D Model (GLB)', bomBtn: 'Cut List & Quote (CSV)',
    search: 'Search modules…', styles: 'Style Collections', components: 'Modules',
    mine: 'My Templates', noTpl: 'No saved templates yet.', saveTpl: 'Save current suite as template',
    hint: 'Drag to orbit · Click dimension to edit · Drag side arrows to resize · Space to open',
    noSel: 'Click any module to edit',
    properties: 'Inspector', room: 'Room & Walls', quote: 'Pricing & Cut List', project: 'Projects',
    advanced: 'Advanced', customColor: 'Custom tint', reset: 'Reset',
    placement: 'Placement', rotation: 'Rotation', pbr: 'Surface Finish',
    roughness: 'Roughness', metalness: 'Metalness', clearcoat: 'Clearcoat',
    delComp: 'Delete Module', openFronts: 'Open Doors / Drawers', closeFronts: 'Close Doors / Drawers',
    constraints: 'issues', constraint: 'issue', fix: 'Auto Fix', overlap: 'overlap — drag apart',
    vanity: 'Vanity', mirror: 'Mirror Cabinet', shelf: 'Side Cabinet', lens: 'Mirror',
    part: 'Part', size: 'Size (mm)', qty: 'Qty', edge: 'Edge',
    newP: 'New', saveAs: 'Save As', rename: 'Rename', delP: 'Delete', saveJson: 'Export JSON', openJson: 'Import JSON', clear: 'Clear',
    estTotal: 'Est. Quote', totalArea: 'Board Area', edgeLen: 'Edge Banding',
    themeLight: 'Light', themeDark: 'Dark', notesTitle: 'Callout Notes', addNote: 'Add',
    account: 'Account', tier: 'Plan', upgrade: 'Upgrade', logout: 'Sign out',
    cloudSync: 'Cloud sync', cloudPush: 'Upload plans', cloudPull: 'Download plans',
    cloudSynced: 'Plans synced', shareLink: 'Read-only 3D link', copyLink: 'Copy link',
    locked: 'Upgrade required', quoteTemplate: 'Quote template', planTitle: 'Choose your plan',
    loginDev: 'Dev sign-in', watermarkTip: 'Trial exports carry a watermark'
  },
  zh: {
    tagline: '参数化浴室柜设计工作台',
    design: '设计', dimMode: '施工图', renderMode: '效果图',
    persp: '3D', front: '正视', side: '侧视', top: '俯视', fit: '适配',
    sceneBtn: '快速配置', undo: '撤销', redo: '重做', export: '出图与导出',
    sheetBtn: '高定客户提案单 (PDF)', dxfBtn: 'CAD 二维施工图 (DXF)', pngBtn: '高清棚拍图 (PNG)', glbBtn: '三维模型 (GLB)', bomBtn: '工厂开料与报价 (CSV)',
    search: '搜索组件与配件…', styles: '风格方案库', components: '参数化组件',
    mine: '我的模板', noTpl: '暂无保存的模板', saveTpl: '保存当前整套为模板',
    hint: '拖拽旋转 · 点击画布数字直接改尺寸 · 拖拽蓝绿手柄推拉宽深 · 空格键开合门抽',
    noSel: '点选画布组件开始定制',
    properties: '属性检查器', room: '空间与墙体', quote: '实时报价与拆单', project: '方案管理',
    advanced: '高级工艺参数', customColor: '自定义色漆', reset: '重置',
    placement: '空间坐标与角度', rotation: '旋转', pbr: '表面光泽微调',
    roughness: '粗糙度', metalness: '金属度', clearcoat: '釉面清漆',
    delComp: '删除当前组件', openFronts: '打开门板 / 抽屉', closeFronts: '关闭门板 / 抽屉',
    constraints: '条工艺预警', constraint: '条工艺预警', fix: '一键修复', overlap: '重叠冲突 — 请拖动分开',
    vanity: '浴室主柜', mirror: '镜柜', shelf: '侧边高柜', lens: '智能镜片',
    part: '板件 / 五金', size: '规格 (mm)', qty: '数量', edge: '封边',
    newP: '新建', saveAs: '另存为', rename: '重命名', delP: '删除', saveJson: '导出 JSON', openJson: '导入 JSON', clear: '清空',
    estTotal: '实时参考报价', totalArea: '展开板材', edgeLen: '封边总长',
    themeLight: '浅色', themeDark: '深色', notesTitle: '图纸标注说明', addNote: '添加',
    account: '账号与会员', tier: '当前版本', upgrade: '升级', logout: '退出登录',
    cloudSync: '方案云同步', cloudPush: '上传方案', cloudPull: '下载方案',
    cloudSynced: '方案已同步', shareLink: '只读 3D 分享链接', copyLink: '复制链接',
    locked: '该功能需升级后使用', quoteTemplate: '报价单模板', planTitle: '选择版本',
    loginDev: '开发模式登录', watermarkTip: '体验版出图含水印'
  }
};

export const MAT_ZH = {
  white: '哑光白', cream: '奶油暖白', sage: '鼠尾草绿', navy: '深海蓝',
  graphite: '石墨灰', oak: '原木橡木', walnut: '胡桃木', black: '曜石黑',
  stone: '微光岩板', marble: '雅士白大理石', brass: '拉丝黄铜', concrete: '微水泥灰', terrazzo: '水磨石'
};

export const LABEL_ZH = {
  width: '宽度', depth: '深度', height: '柜体高度', carcassStyle: '柜体工艺',
  drawerCount: '抽屉数', doorCount: '门板数', drawerSplit: '上抽占比',
  frontLayout: '门抽布局', doorSide: '开门 / 门区方向', doorShare: '门区占比',
  panelStyle: '门板造型', dropPanel: '下翻假抽板', floatLight: '柜底感应悬浮灯',
  grip45: '45°斜切隐形口', hardware: '五金饰面', handle: '拉手样式',
  handleHole: '拉手孔距', handleLen: '拉手长度', basin: '台盆形式',
  basinShape: '盆胆形状', basinW: '盆长', basinD: '盆宽', basinDepth: '盆胆深度',
  drainOffset: '排水口左右偏移', basinCount: '盆数量', faucetCount: '龙头数量',
  mount: '安装方式', topHeight: '柜顶离地高', counterThick: '台面厚度',
  overhang: '台面外探', backsplash: '后挡水条', material: '柜体饰面',
  countertop: '台面材质', doors: '镜门数量', doorSplit: '左门占比',
  openSide: '开放格位置', openShare: '开放格占比', bottomShelf: '底部置物台',
  smartMirror: '智能除雾数显', led: 'LED 氛围灯', lightStyle: '灯光样式',
  ledWidth: '灯带宽度', bottomHeight: '离地高度', shelves: '层板数量',
  openMode: '柜门结构', openFrom: '开放区起点', shape: '镜片造型',
  flip: '翻起角度', frame: '边框材质', defog: '电热除雾'
};

export const OPT_ZH = {
  frameless: '欧标无框', faceFrame: '美式前框',
  flat: '极简平板', framed: '法式/美式线框', fluted: '立体格栅',
  chrome: '亮光镀铬', brass: '拉丝黄铜',
  full: '全开放层架', half: '上半开放/下双门', closed: '整门封闭',
  notched: '切角异形', stack: '整排模式', split: '门抽左右分区',
  left: '左侧', right: '右侧', both: '双侧', center: '居中',
  archLeft: '左侧拱形', archRight: '右侧拱形',
  top: '顶灯条', back: '环绕背光', ring: '环形跑道灯', ringRect: '矩形环绕灯',
  sides: '双侧柔光', front: '下沿前发光',
  rect: '圆角矩形', circle: '正圆形', ellipse: '椭圆形', capsule: '跑道胶囊形', arch: '拱门形',
  graphite: '石墨灰', white: '哑光白', black: '曜石黑', oak: '原木橡木',
  recessed: '隐形免拉手', bar: '明装长拉手', knob: '圆点拉手', none: '无',
  one: '单龙头', two: '双龙头', standard: '标准外探',
  integrated: '台下 / 一体盆', vessel: '台上艺术盆',
  roundRect: '圆角方盆', square: '方盆', round: '圆盆', oval: '椭圆盆',
  wall: '悬空挂墙', floor: '落地支撑',
  stone: '微光岩板', marble: '大理石', concrete: '微水泥', terrazzo: '水磨石'
};

export const GROUP_ZH = {
  'Cabinets': '浴室主柜',
  'Fronts & Storage': '侧柜与收纳',
  'Mirror': '收纳镜柜',
  'Lens': '异形智能镜',
  'Lighting (on selection)': '灯光快速替换',
  'Hardware (on selection)': '拉手快速替换'
};

export const TILE_ZH = {
  'Single Basin 600': '600 紧凑单盆柜', 'Single Basin 800': '800 爆款单盆柜',
  'Single Basin 900': '900 标准单盆柜', 'Single Basin 1000': '1000 宽体单盆柜',
  'Double Basin 1200': '1200 双盆浴室柜', 'Double Basin 1400': '1400 奢阔双盆柜',
  'Floor Standing 800': '800 落地款主柜', 'American 36" Shaker': '美式 36" 线框落地柜',
  'One Door Two Drawers': '900 一门双抽分体柜', 'Sub Mother Drawers': '900 错层子母抽',
  'Drop Panel Vanity': '900 上翻/下翻假抽柜',
  'Drawer Bank': '三抽纯收纳柜', 'Door Cabinet': '双门纯收纳柜',
  'Open Shelf Unit': '开放展示格', 'Tall Side Cabinet': '半开放高边柜', 'Closed Tall Cabinet': '封闭防潮高边柜',
  'Equal Double Door Mirror': '对开双门镜柜', 'Unequal Double Door Mirror': '大小门镜柜 (65:35)',
  'Triple Door Beauty Mirror': '1200 三门美妆镜柜', 'Mirror + Left Open Shelf': '左侧开放格镜柜',
  'Mirror + Right Open Shelf': '右侧开放格镜柜', 'Mirror Doors + Center Shelf': '居中开放格镜柜',
  'Arch Open Mirror': '拱形开放格镜柜', 'Smart Mirror Cabinet': '智能数显置物镜柜',
  'Rect Smart Mirror': '圆角矩形智能镜', 'Round LED Mirror': '圆形环形灯镜',
  'Oval Mirror': '柔和椭圆镜', 'Capsule Mirror': '法式胶囊跑道镜', 'Arch Mirror': '建筑拱门镜',
  'No Light': '无灯带', 'Top Light Bar': '顶部灯条', 'Backlit Glow': '漫反射背光',
  'Round Track Light': '环形氛围灯', 'Side Lights': '双侧美妆灯', 'Front Light Bar': '底部前发光',
  'Bar Handle': '明装长拉手', 'Recessed Grip': '45° 隐形免拉手', 'Knob': '极简圆拉手', 'No Handle': '纯反弹器无拉手'
};
