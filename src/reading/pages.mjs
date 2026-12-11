import { profile, projects } from '../content.js'

const [lantern, vacuum] = projects
const homeGreeting = '这里是'
const homeName = '陈柯翊Luka'
const homeSubtitle = '的个人小站'
const colophonEntry = { file: 'copyright.html', title: '刊记 · Colophon', type: '刊记' }
const carbonReport = 'https://www.websitecarbon.com/website/helloluka-cn/'
const essays = [
  {
    id: 'context',
    file: 'context-engineering.html',
    title: '为什么「上下文工程」这个叫法重要',
    type: '阅读笔记',
    author: 'Drew Breunig',
    published: '2025-07-24',
    dateLabel: '2025 年 7 月 24 日',
    source: 'https://www.dbreunig.com/2025/07/24/why-the-term-context-engineering-matters.html',
    render: contextNote,
  },
]

const noteIndex = [...essays, colophonEntry]
const notePlaceholders = ['日常观察', '阅读札记', '一次设计尝试'].map((title) => ({ title, type: '待补充' }))

export const readingPages = {
  home: { file: 'index.html', title: `${homeGreeting} ${homeName} ${homeSubtitle}`, render: home, rail: 'home' },
  work: { file: 'portfolio.html', title: '项目', render: work, active: 'work', rail: 'work', blankRail: true },
  notes: { file: 'notes.html', title: '个人随笔', render: notes, active: 'notes', rail: 'notes', blankRail: true },
  copyright: { ...colophonEntry, render: copyright, rail: 'colophon', active: 'notes' },
  ...Object.fromEntries(essays.map((essay) => [essay.id, {
    file: essay.file,
    title: essay.title,
    active: 'notes',
    rail: 'notes',
    blankRail: true,
    render: () => essay.render(essay),
  }])),
  lantern: { file: 'lantern.html', title: '千角灯 V13', render: lanternCase, active: 'work', rail: 'work' },
  vacuum: { file: 'vacuum.html', title: 'YQ-669 吸尘器结构手稿', render: vacuumCase, active: 'work', rail: 'work' },
}

const escape = (text) => String(text).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char])

function link(href, label) {
  return `<a href="${escape(href)}">${escape(label)}</a>`
}

function paragraph(text, className = '') {
  return `<p${className ? ` class="${className}"` : ''}>${escape(text)}</p>`
}

function row(content, { aside = '', id = '', className = '' } = {}) {
  return `<div class="reading-grid reading-row ${className}"${id ? ` id="${id}"` : ''}>
    <div class="main-column">${content}</div>
    ${aside ? `<aside class="margin-column" aria-label="边栏注释">${aside}</aside>` : ''}
  </div>`
}

function section(id, title, content, aside = '') {
  return row(`<section aria-labelledby="${id}-title"><h2 id="${id}-title">${escape(title)}</h2>${content}</section>`,
    { id, aside, className: 'section-row' })
}

function image(asset, lazy = true) {
  return `<img src="${escape(asset.image)}" alt="${escape(asset.alt)}" width="${asset.width}" height="${asset.height}"${lazy ? ' loading="lazy"' : ''}>`
}

function figure(asset, caption, className = '', lazy = true) {
  return `<figure class="project-plate ${className}">${image(asset, lazy)}<figcaption>${escape(caption)}</figcaption></figure>`
}

function readingList(entries) {
  const items = entries.map((entry) => {
    const href = entry.href ?? (entry.file && './' + entry.file)
    const title = href ? link(href, entry.title) : `<span>${escape(entry.title)}</span>`
    const caption = entry.published
      ? `原文 <time datetime="${escape(entry.published)}">${escape(entry.published)}</time>`
      : escape(entry.type)

    return `<li><span class="metadata">${caption}</span>${title}</li>`
  })

  return `<ul class="reading-list">${items.join('')}</ul>`
}

function referenceMarker(id, number, label) {
  return `<sup class="reference-marker"><a href="#${id}" aria-label="（${number}）${label}">（${number}）</a></sup>`
}

function railReference(id, number, href, label, detail = '') {
  const target = `<a id="${id}" href="${escape(href)}">${escape(label)}</a>`
  return `<p class="rail-reference"><span class="rail-reference-label">${target}${escape(detail)} <span class="rail-reference-number" aria-hidden="true">（${number}）</span></span></p>`
}

function homeSection(id, title, entries, number, href, label) {
  const referenceId = `${id}-link`
  const heading = `<h2 id="${id}-title">${title}${referenceMarker(referenceId, number, label)}</h2>`
  return `<section class="home-section" id="${id}" aria-labelledby="${id}-title">
    ${row(heading, { className: 'home-reference home-section-heading', aside: railReference(referenceId, number, href, label) })}
    ${row(readingList(entries), { className: 'home-section-list' })}
  </section>`
}

function home() {
  const intro = `
    ${paragraph('我目前是一名工业设计专业的大三学生。喜欢并且拥抱一切新奇的事物，感兴趣的方面是产品设计，服务系统设计与CMF设计。')}
    <p>你可以点击${link('./portfolio.html', '项目')}，查看我已经完成的设计与正在尝试的想法，也可以在${link('./notes.html', '随笔')}查看我的一些思考随笔，里面是一些我看到、读到的东西，还有日常的观察以及由此产生的反思。</p>`
  const contactCopy = `<p>如果你想聊聊这些，欢迎随时联系我${referenceMarker('contact-note', 1, '联系邮箱')}！你也可以通过微信公众号HelloLuka来接收定期更新信息。</p>`
  const contact = railReference('contact-note', 1, 'mailto:' + profile.email, profile.email)
  const projectEntries = projects.map(({ title, category, caseHref }) => ({ title, type: category, href: caseHref }))

  return row(intro, { id: 'about', className: 'home-introduction' }) +
    row(contactCopy, { className: 'home-reference home-contact', aside: contact }) +
    homeSection('design-projects', '设计项目', projectEntries, 2, './portfolio.html', '查看全部项目') +
    homeSection('recent-notes', '近期随笔', [...essays.slice(0, 3), ...notePlaceholders], 3, './notes.html', '查看全部随笔')
}

function copyright() {
  const notes = [
    { label: 'Christoph Locher', href: 'https://christophlocher.com/notes/colophon' },
    {
      label: '其实说是书不算很对，应该是一个书籍式的沉浸式体验故事，如果你感兴趣可以看看图书馆有没有，相信我，对于这一本而言，在图书馆借阅出来的书和自己买的完全不是一回事',
      href: 'https://baike.baidu.com/item/S./4864419',
    },
    {
      label: 'The Type · 孔雀计划',
      href: 'https://www.thetype.com/special/kongque/',
      detail: '，计划倡导从中文出发思考中文排版',
    },
    { label: '霞鹜文楷', href: 'https://github.com/lxgw/LxgwWenKai' },
    { label: 'HarmonyOS · 文本排版', href: 'https://developer.huawei.com/consumer/cn/doc/design-guides/typography-0000002622688363/' },
    { label: 'Vite', href: 'https://vite.dev/guide/build.html#multi-page-app' },
    { label: '点击查看网站碳足迹报告', href: carbonReport },
  ]
  const noteId = (number) => `colophon-note-${number}`
  const cite = (number, phrase) => `<span class="cited-text">${escape(phrase)}${referenceMarker(noteId(number), number, phrase)}</span>`
  const copy = (text, ...numbers) => row(`<p>${text}</p>`, {
    className: 'colophon-copy',
    aside: numbers.map((number) => {
      const { href, label, detail } = notes[number - 1]
      return railReference(noteId(number), number, href, label, detail)
    }).join(''),
  })

  const subsection = (id, title, ...paragraphs) => `<section class="colophon-section" aria-labelledby="${id}">
      ${row(`<h2 id="${id}">${title}</h2>`)}
      ${paragraphs.join('')}
    </section>`

  return row(paragraph('在出版界，刊记（Colophon）是书末记录排印与制作细节的声明。这个网站借鉴了书籍的排版美学，亦有不少幕后细节值得一说，故留此刊记。')) +
    subsection('colophon-sidebar', '为什么要留一条边栏',
      copy(`网站的版式最开始是以交互设计师 Christoph Locher 的${cite(1, '个人网站')}为基础，我基本沿用了他把正文和边注并排摆放的做法。这个布局容易让人联想到写满标注的书页，正文有自己的版心，旁边还有一块空白，可以写下当时的想法。有一个我蛮喜欢的书${cite(2, '《S》')}就是用这种书旁边的标注来搭建整个故事。而且我有很多突然而来的想法，用这样的方式也不会打乱原本的结构，`, 1, 2)) +
    subsection('colophon-alignment', '边距、栏与对齐',
      copy(`我很喜欢排印。如果排印师这个职业还热门的话，这对我而言几乎是理想职业。网站的基础的边距，栏，和对齐等内容，都受到 Eric Liu 的${cite(3, '「孔雀计划」')}的影响。`, 3),
      copy('在常见的宽屏尺寸下，边栏约占40%，正文最宽约 35 个全角字位，这样看起来比较舒服，调字距只把大标题略微收紧。换行时，也会考虑断字会不会把词语断开，尽量让同一个词在同一行。')) +
    subsection('colophon-type', '字体与自适应字体层级',
      copy(`字体上面，其实我一开始挺想用黑体的，但后面觉得用黑体太不亲切，毕竟连ai都开始为了亲切感而用衬线体了，所以我选用了免费开源的字体项目——${cite(4, '霞鹜文楷')}。它带一点手写笔意，放在设计项目里也够清楚。字号和留白负责拉开层次。`, 4),
      copy(`桌面正文是 18 像素，手机约 17 像素，行高是字号的 1.65 倍。标题也有自己的字号上下限，中间随屏宽变化。日期和边注小一档，这些层级和对比度参考了 HarmonyOS 的文本${cite(5, '排印指南。')}`, 5)) +
    subsection('colophon-color', '色彩',
      copy('首页也用了比较亮的蓝色 <code>#0A59F7</code>。然后两个二级页面用不同的颜色来分类。其实每一个颜色都做了暗色模式的适配，这样在暗色模式的情况下也能提供良好的阅读体验。颜色上参考了HarmonyOS 的文本排印指南')) +
    subsection('colophon-technology', '技术',
      copy(`关于网站的搭建方面，我用 JavaScript 模板组织内容，再用 ${cite(6, 'Vite')} 构建成多页静态 HTML。项目和随笔各有自己的地址，布局共用一套 CSS。桌面用 CSS Grid 分出两栏，超宽屏上导航跟着内容区域向内收。这样做了响应式布局，到了手机上，导航横排在顶部，边注跟在对应的标题或段落旁。字体文件和站点一起存放，让首页提前加载常用字形，并给字体留出短暂的加载时间。这样防止网络不好字体加载较慢，让字体变得一闪一闪的。`, 6),
      copy('公开站点由 GitHub Pages 托管，通过 Cloudflare 接入，平时在本地改稿和预览，确认后把 Vite 生成的静态文件推送到线上。')) +
    subsection('colophon-environment', '环保',
      copy(`聊到纸书，人们常会想到纸张与油墨的消耗；网页虽不是书页，但每一次加载同样会留下碳足迹。${cite(7, 'Website Carbon')} 可以测算一个网站产生的碳足迹，在 <time datetime="2026-12-11">2026 年 12 月 11 日</time>它为该网站给出了 A+的评分。报告估算，每次访问约产生 0.03 克二氧化碳当量。`, 7))
}

function work() {
  return row(`<div class="project-list">${projects.map((project) => `<article class="project-entry">
    ${paragraph(project.category, 'metadata')}
    <h2>${link(project.caseHref, project.title)}</h2>
    ${paragraph(project.description)}
    <figure class="project-cover ${project.imageClass}">${image(project)}</figure>
  </article>`).join('')}</div>`, { id: 'work' })
}

function caseIntro(project, action, aside, caption) {
  return row(
    `${paragraph(project.description, 'lede')}
    <p class="case-actions">${link(project.href, action)}</p>
    ${figure(project, caption, project.imageClass, false)}`,
    { aside, className: 'lead-row' },
  )
}

function lanternCase() {
  const assembly = {
    image: './qianjiao/assets/roof-assembly-v13.png',
    alt: '千角灯 V13 斜瓦装配图，标出横梁、中肋与双翘舌的位置',
    width: 2120,
    height: 1180,
  }
  const prototype = {
    image: './qianjiao/assets/prototype-product.jpg',
    alt: '瓦楞纸板制作的千角灯样机，有双层屋檐和六向灯身',
    width: 1279,
    height: 1706,
  }

  return caseIntro(lantern, '打开三维拼装演示',
    '<p>结构设计 · 课程项目<br>六向模块 · 23 类板件</p>', 'V13 亚克力拼接方案的数字模型') +
    section('form', '从传统灯彩到可拼装的物件',
      paragraph('设计从东莞千角灯层叠的屋檐、反复出现的构件和垂挂的节奏出发，把这些特征转成一套六向板件。搭建时，参与者可以逐层看清灯身、角脊和屋檐怎样组合。')) +
    section('roof', '斜瓦怎样落座',
      paragraph('V13 在斜瓦下加入横梁，梁两端落入相邻角脊，中部与承瓦肋搭接。两枚与横梁一体切出的翘舌穿过瓦片的左右槽口，帮助限制瓦片平移和侧翘。') +
      figure(assembly, 'V13 双侧承瓦结构及装配示意')) +
    section('prototype', '从纸板试装到亚克力方案',
      paragraph('纸板样机用于检查比例、空间关系和搭建顺序。亚克力方案的插合公差与吊挂效果，仍需用实际材料试切和测试。') +
      figure(prototype, '纸板阶段的完整样机', 'prototype-photo'),
      '<p>纸板样机记录了比例和装配过程。三维模型展示 V13 的连接方案。</p>') +
    row(`<p>${link('./portfolio.html', '返回作品')}</p>`, { className: 'related-row' })
}

function vacuumCase() {
  const teardown = {
    image: './xichenqi/assets/teardown-photo.jpg',
    alt: '拆解后的吸尘器零件摆放在工作台上',
    width: 1680,
    height: 760,
  }

  return caseIntro(vacuum, '打开三维结构手稿',
    '<p>实物拆解 · Rhino 复原<br>47 件可移动零件</p>', '重构效果图，上方为整机，下方为伸缩接头与手柄细节') +
    section('teardown', '沿着气路读懂整机',
      paragraph('项目从拆开 YQ-669 开始。把零件放回它们在整机里的位置，就可以顺着进气、过滤、风机和排气的路径，理解各个组件的作用。') +
      figure(teardown, 'YQ-669 实物拆解记录')) +
    section('redesign', '重新设计伸缩管和手柄',
      paragraph('伸缩管用拨片带动卡销，在不同长度档位定位。手柄把扳机放到握把内侧、食指附近，通过弹簧回位和按压状态实现松手即停。') +
      `<p class="more-link">${link('./xichenqi/#redesign', '查看重构方案的细节')}</p>`,
      '<p>重构聚焦两处接触点<br>调节长度 · 握持与启动</p>') +
    row(`<p>${link('./portfolio.html', '返回作品')}</p>`, { className: 'related-row' })
}

function notes() {
  return row(readingList(noteIndex))
}

function readingMore(currentFile) {
  const entries = noteIndex.filter(({ file }) => file !== currentFile).slice(0, 3)
  return row(`<section class="reading-more-content" aria-labelledby="reading-more-title">
    <h2 id="reading-more-title">阅读更多</h2>
    ${readingList(entries)}
  </section>`, {
    className: 'reading-more',
    aside: `<p class="reading-more-index">${link('./notes.html', '全部随笔')}</p>`,
  })
}

function contextNote(note) {
  return row(`<div class="essay-intro">
    <p class="metadata">${escape(note.type)} · 原文作者 ${escape(note.author)} · <time datetime="${escape(note.published)}">${escape(note.dateLabel)}</time></p>
    ${paragraph('给一种大家已经在做的工作起个名字，会改变什么？', 'lede')}
  </div>`) +
    section('from-prompt', '从写提示词到设计上下文',
      paragraph('Breunig 回顾了一个变化。早期，很多工作围绕一两轮人机对话展开。应用开始调用工具、查找资料并处理多步任务后，开发者也需要设计模型在每一步能获得哪些信息。上下文窗口变大，仍然要判断哪些材料值得放进去。')) +
    section('a-name', '名字让经验更容易交流',
      paragraph('文章认为，「上下文工程」把已经在不同团队里发生的实践称呼出来。人们有了共同语言，就更容易辨认彼此遇到的问题，交流有效的做法，也能把分散的经验积累起来。')) +
    section('presentation', '想到设计汇报',
      paragraph('一张成果图让听众很快看到做出了什么。把当时的问题、限制和关键决定放到图旁，听众也能读懂方案是怎么形成的。这和文章提出的一个问题相通：眼前这一步，需要接上哪些信息？')) +
    row(`<p class="metadata">本文是对 ${link(note.source, 'Why “Context Engineering” Matters')} 的阅读笔记。<br>
      ${link('./notes.html', '返回随笔')}</p>`, { className: 'related-row' })
}

export function renderReadingPage(key) {
  const page = readingPages[key]
  const heading = key === 'home'
    ? `${escape(homeGreeting)}<br> <span class="home-name">${escape(homeName)}</span><br> ${escape(homeSubtitle)}`
    : escape(page.title).replace(/「[^」]+」/g, (phrase) => `<span class="heading-phrase">${phrase}</span>`)
  const title = `<h1 id="page-title">${heading}</h1>`
  const nav = [
    ['home', './', '首页'],
    ['notes', './notes.html', '随笔'],
    ['work', './portfolio.html', '项目'],
  ].map(([id, href, label]) => {
    const current = key === id ? 'page' : page.active === id ? 'location' : ''
    return `<a href="${href}"${current ? ` aria-current="${current}"` : ''}>${label}</a>`
  }).join('')

  return `<div class="reading-shell page--${key} rail--${page.rail}">
    <a class="skip-link" href="#main">跳到正文</a>
    <header class="reading-grid masthead">
      ${page.blankRail ? '' : `<div class="identity">
        <a class="brand" href="./" aria-label="HelloLuka 首页">HelloLuka.</a>
      </div>`}
      ${key === 'copyright' ? `<div class="colophon-heading">
        ${title}
        <p class="colophon-dates">
          <time datetime="2026-12-11">2026年12月11日</time>
          <span>[更新于<time datetime="2026-12-12">2026年12月12日</time>]</span>
        </p>
      </div>` : title}
      <nav class="site-navigation" aria-label="主导航">${nav}</nav>
    </header>
    <main id="main" aria-labelledby="page-title">
      ${page.render()}
      ${page.active === 'notes' && key !== 'notes' ? readingMore(page.file) : ''}
    </main>
    ${key === 'home' ? `<footer class="reading-grid site-footer">
      <div class="rail-footer">${link('./copyright.html', colophonEntry.title)}</div>
    </footer>` : ''}
  </div>`
}

