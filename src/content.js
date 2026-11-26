export const profile = {
  email: '',
  portrait: './media/portrait.svg',
  portraitPlaceholder: true,
  heroVideo: '',
}

export const projects = [
  { title: '千角灯 V13', category: '非遗转译 / 工业设计', status: '交互项目', image: './qianjiao/cover.jpg', alt: '浅红渐变透明亚克力千角灯，内部透出红色微光', description: '从东莞千角灯到亚克力拼接玩具，探索文化调研、纸板试装与三维分步拼装', href: './qianjiao/', linkLabel: '探索千角灯' },
  {
    title: 'YQ-669 吸尘器结构手稿',
    category: '工业设计',
    status: '交互项目',
    image: './xichenqi/assets/redesign-sheet.png',
    alt: 'YQ-669 吸尘器重构效果图，展示整机、伸缩管和手柄',
    description: '基于实物拆解与 Rhino 复原模型，探索 47 个零件、整机气路，以及伸缩管和手柄的重构方案。',
    href: './xichenqi/',
    linkLabel: '查看吸尘器拆解',
  },
  { title: 'OFFSET', category: '品牌识别 / 视觉设计', image: './media/offset.svg', alt: '黑色字形与浅绿色圆形构成的 OFFSET 海报', description: '以错位字形和简单几何建立可延展的视觉语言。' },
  { title: 'Soft Signal', category: 'AI 视觉 / 工业概念', image: './media/signal.svg', alt: '深蓝色背景上的银紫色连续曲面', description: '用流动曲面探索数字视觉与实体产品之间的关系。' },
]

export const skills = [
  ['视觉设计', 'Visual', '用版式、色彩和图像组织信息，建立清晰的视觉层级。'],
  ['AI 设计', 'Generative AI', '把生成式工具带入概念探索，用筛选和编辑收束方向。'],
  ['品牌设计', 'Brand', '从识别到应用，让同一个设计语言贯穿不同触点。'],
  ['工业设计', 'Industrial', '从形态、材质和使用情境出发，探索产品的表达。'],
]
