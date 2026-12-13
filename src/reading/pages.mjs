import { profile } from '../content.js'
import { entryHref, hasPage, isDirect } from './links.mjs'
import { articleBody, escape, railInk, railReference, referenceMarker, isImage } from './article.mjs'

const homeGreeting = '这里是'
const homeName = '陈柯翊Luka'
const homeSubtitle = '的个人小站'

function link(href, label) {
  return `<a href="${escape(href)}">${escape(label)}</a>`
}

function paragraph(text, className = '') {
  return `<p${className ? ` class="${className}"` : ''}>${escape(text)}</p>`
}

function row(content, { aside = '', id = '', className = '', blankLines = 0 } = {}) {
  const space = blankLines ? ` style="padding-block-start:${blankLines}lh"` : ''
  return `<div class="reading-grid reading-row ${className}"${id ? ` id="${id}"` : ''}${space}>
    <div class="main-column">${content}</div>
    ${aside ? `<aside class="margin-column" aria-label="边栏注释">${aside}</aside>` : ''}
  </div>`
}

function readingList(entries) {
  const items = entries.map((entry) => {
    const href = entryHref(entry)
    const title = href ? link(href, entry.title) : `<span>${escape(entry.title)}</span>`
    const caption = entry.date
      ? `${entry.id === 'context-engineering' ? '原文 ' : ''}<time datetime="${escape(entry.date)}">${escape(entry.date)}</time>`
      : escape(entry.category)

    return `<li><span class="metadata">${caption}</span>${title}</li>`
  })

  return `<ul class="reading-list">${items.join('')}</ul>`
}

function homeSection(id, title, entries, number, href, label) {
  const referenceId = `${id}-link`
  const heading = `<h2 id="${id}-title">${title}${referenceMarker(referenceId, number, label)}</h2>`
  return `<section class="home-section" id="${id}" aria-labelledby="${id}-title">
    ${row(heading, { className: 'home-reference home-section-heading', aside: railReference(referenceId, number, href, label) })}
    ${row(readingList(entries), { className: 'home-section-list' })}
  </section>`
}

function home(site) {
  const intro = `
    ${paragraph('我目前是一名工业设计专业的大三学生。喜欢并且拥抱一切新奇的事物，感兴趣的方面是产品设计，服务系统设计与CMF设计。')}
    <p>你可以点击${link('./portfolio.html', '项目')}，查看我已经完成的设计与正在尝试的想法，也可以在${link('./notes.html', '随笔')}查看我的一些思考随笔，里面是一些我看到、读到的东西，还有日常的观察以及由此产生的反思。</p>`
  const contactCopy = `<p>如果你想聊聊这些，欢迎随时联系我${referenceMarker('contact-note', 1, '联系邮箱')}！你也可以通过微信公众号HelloLuka来接收定期更新信息。</p>`
  const contact = railReference('contact-note', 1, 'mailto:' + profile.email, profile.email)

  return row(intro, { id: 'about', className: 'home-introduction' }) +
    row(contactCopy, { className: 'home-reference home-contact', aside: contact }) +
    homeSection('design-projects', '设计项目', featured(site, 'project'), 2, './portfolio.html', '查看全部项目') +
    homeSection('recent-notes', '近期随笔', featured(site, 'note'), 3, './notes.html', '查看全部随笔')
}

function readingMore(currentId, noteIndex) {
  const entries = noteIndex.filter(({ id }) => id !== currentId).slice(0, 3)
  return row(`<section class="reading-more-content" aria-labelledby="reading-more-title">
    <h2 id="reading-more-title">阅读更多</h2>
    ${readingList(entries)}
  </section>`, {
    className: 'reading-more',
    aside: `<p class="reading-more-index">${link('./notes.html', '全部随笔')}</p>`,
  })
}


function sorted(site, kind) {
  return site.entries.filter(entry => entry.kind === kind)
    .sort((a, b) => b.date.localeCompare(a.date))
}

function featured(site, kind) {
  const items = sorted(site, kind)
  const choices = site.home[kind]
  return choices ? choices.map(id => items.find(entry => entry.id === id)).filter(Boolean) : items.slice(0, 3)
}

function work(site) {
  const items = sorted(site, 'project').map(entry => {
    const href = entryHref(entry)
    const anchor = isDirect(entry) ? ' data-direct' : ''
    const cover = entry.cover && isImage(entry.cover)
      ? `<figure class="project-cover ${entry.id === 'lantern' ? 'lantern-image' : ''}"><a${anchor}${href ? ' href="' + escape(href) + '"' : ''}><img src="${escape(entry.cover)}" alt="${escape(entry.title)}" loading="lazy"></a></figure>`
      : ''
    return `<article class="project-entry">
      ${paragraph(entry.category, 'metadata')}
      <h2>${href ? link(href, entry.title) : escape(entry.title)}</h2>
      ${paragraph(entry.description)}
      ${cover}
    </article>`
  })
  return row('<div class="project-list">' + items.join('') + '</div>', { id: 'work' })
}

function timestamp(date) {
  if (!date) return ''
  const [year, month, day] = date.split('-')
  return `<time datetime="${escape(date)}">${escape(year)}年${Number(month)}月${Number(day)}日</time>`
}

export function makePages(site, strict = true) {
  const notes = sorted(site, 'note')
  const pages = {
    home: { file: 'index.html', title: [homeGreeting, homeName, homeSubtitle].join(' '), render: () => home(site), rail: 'home' },
    work: { file: 'portfolio.html', title: '项目', render: () => work(site), active: 'work', rail: 'work', blankRail: true },
    notes: { file: 'notes.html', title: '个人随笔', render: () => row(readingList(notes)), active: 'notes', rail: 'notes', blankRail: true },
  }
  for (const entry of site.entries) {
    if (strict && !entryHref(entry)) throw new Error('请检查「' + entry.title + '」的跳转地址')
    if (!hasPage(entry)) continue
    const active = entry.kind === 'note' ? 'notes' : 'work'
    const file = entry.id + '.html'
    pages[entry.id] = {
      ...entry, file, active, rail: entry.id === 'copyright' ? 'colophon' : active,
      render: () => articleBody(entry, row, strict) + (active === 'notes' ? readingMore(entry.id, notes) :
        row('<p>' + link('./portfolio.html', '返回作品') + '</p>', { className: 'related-row' })),
    }
  }
  return pages
}

export function renderReadingPage(key, site, strict = true) {
  const pages = makePages(site, strict)
  const page = pages[key]
  const color = page.color
  const ink = color ? railInk(color) : ''
  const size = Number(page.size)
  const textSize = size >= 16 && size <= 22 ? size : 18
  const font = ['sans', 'serif'].includes(page.font) ? page.font : 'kai'
  const custom = color ? ` data-font="${font}" style="--rail:${color};--rail-ink:${ink};--reference-number-ink:${ink};--text-size:${textSize / 16}rem"` : ''
  const dates = [timestamp(page.date), page.updated && page.updated !== page.date ?
    '<span>[更新于' + timestamp(page.updated) + ']</span>' : ''].filter(Boolean).join(' ')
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

  return `<div class="reading-shell page--${key} rail--${page.rail}${page.kind ? ' article' : ''}"${custom}>
    <a class="skip-link" href="#main">跳到正文</a>
    <header class="reading-grid masthead">
      ${page.blankRail ? '' : `<div class="identity">
        <a class="brand" href="./" aria-label="HelloLuka 首页">HelloLuka.</a>
      </div>`}
      ${dates ? `<div class="colophon-heading">
        ${title}
        <p class="colophon-dates">${dates}</p>
      </div>` : title}
      <nav class="site-navigation" aria-label="主导航">${nav}</nav>
    </header>
    <main id="main" aria-labelledby="page-title">
      ${page.render()}
    </main>
    ${key === 'home' ? `<footer class="reading-grid site-footer">
      <div class="rail-footer">${link(entryHref(pages.copyright), pages.copyright.title)}</div>
    </footer>` : ''}
  </div>`
}

