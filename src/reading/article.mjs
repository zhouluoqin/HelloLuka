import MarkdownIt from 'markdown-it'

const md = new MarkdownIt({ html: false, linkify: false, breaks: true })
export const escape = value => md.utils.escapeHtml(String(value))
const marker = /\[\^(\d+)\]/gu
// Retain fragment links that predate Markdown editing.
const anchors = {
  copyright: {
    '为什么要留一条边栏': 'colophon-sidebar', '边距、栏与对齐': 'colophon-alignment',
    '字体与自适应字体层级': 'colophon-type', '色彩': 'colophon-color',
    '技术': 'colophon-technology', '环保': 'colophon-environment',
  },
  'context-engineering': {
    '从写提示词到设计上下文': 'from-prompt', '名字让经验更容易交流': 'a-name', '想到设计汇报': 'presentation',
  },
  lantern: { '从传统灯彩到可拼装的物件': 'form', '斜瓦怎样落座': 'roof', '从纸板试装到亚克力方案': 'prototype' },
  vacuum: { '沿着气路读懂整机': 'teardown', '重新设计伸缩管和手柄': 'redesign' },
}
export const isUrl = value => /^(https?:\/\/|mailto:|\.?\/(?!\/)|#)[^\s<>"\\]+$/i.test(value)
export const isImage = value => /^(https?:\/\/|\.?\/(?!\/))[^\s<>"\\]+$/i.test(value)
export const validSlug = value => /^[a-z0-9][a-z0-9-]{0,79}$/.test(value) &&
  !/^(index|portfolio|notes|gallery|home|work|con|prn|aux|nul|com\d|lpt\d)$/.test(value)

export function railInk(color) {
  const [r, g, b] = color.slice(1).match(/../g).map(hex => {
    const channel = parseInt(hex, 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff'
}

export function referenceMarker(id, number, label) {
  return `<sup class="reference-marker"><a href="#${id}" aria-label="（${number}）${escape(label)}">（${number}）</a></sup>`
}

export function railReference(id, number, href, label, detail = '') {
  const tag = href && isUrl(href) ? 'a' : 'span'
  const url = tag === 'a' ? ' href="' + escape(href) + '"' : ''
  const target = '<' + tag + ' id="' + id + '"' + url + '>' + escape(label) + '</' + tag + '>'
  return '<p class="rail-reference"><span class="rail-reference-label">' + target + escape(detail) +
    ' <span class="rail-reference-number" aria-hidden="true">（' + number + '）</span></span></p>'
}

// Resolve markers only in prose. Code samples, link destinations and raw HTML stay inert.
md.renderer.rules.text = (tokens, index, options, env) => {
  const text = tokens[index].content
  if (env.inLink || !text.includes('[^')) return escape(text)
  return escape(text).replace(marker, (literal, key) => {
    const ref = env.refs.get(key)
    if (!ref) {
      if (env.strict) throw new Error('请补充边注 ' + literal + ' 的内容')
      return literal
    }
    const number = ++env.number
    const id = 'colophon-note-' + number
    env.used.add(key)
    env.aside += railReference(id, number, ref.href, ref.label, ref.detail)
    return '\u2060<span class="cited-text">' + referenceMarker(id, number, ref.label) + '</span>'
  })
}
for (const type of ['link_open', 'link_close']) {
  md.renderer.rules[type] = (tokens, index, options, env, renderer) => {
    env.inLink = type === 'link_open'
    return renderer.renderToken(tokens, index, options)
  }
}

function renderBlock(tokens, env) {
  const children = tokens[1]?.children
  if (tokens[0].type === 'paragraph_open' && children?.length === 1 && children[0].type === 'image') {
    const img = children[0]
    const src = img.attrGet('src')
    const title = img.attrGet('title')
    img.attrSet('loading', 'lazy')
    let style = ''
    if (src.endsWith('/lantern-v13.png')) style = ' lantern-image'
    if (src.endsWith('/prototype-product.jpg')) style = ' prototype-photo'
    return '<figure class="project-plate' + style + '">' + md.renderer.renderInline(children, md.options, env) +
      (title ? '<figcaption>' + escape(title) + '</figcaption>' : '') + '</figure>'
  }
  if (tokens[0].type === 'heading_open' && tokens[0].tag === 'h1') {
    tokens[0].tag = tokens.at(-1).tag = 'h2'
  }
  return md.renderer.render(tokens, md.options, env)
}

// Markdown consumes the first blank line between blocks. Count extra source
// lines before rendering, so fenced code, lists and note anchors stay intact.
function extraLines(lines, token) {
  const start = token.map[0]
  let line = start
  while (line > 0 && /^\s*(?:>\s*)*$/.test(lines[line - 1])) line--
  return Math.max(0, start - line - (line === 0 ? 0 : 1))
}

export function articleBody(entry, row, strict = true) {
  const env = { strict, refs: new Map(entry.refs.map(ref => [ref.id, ref])), number: 0, used: new Set() }
  const tokens = md.parse(entry.body, env)
  const lines = entry.body.split(/\r\n?|\n/)
  for (const token of tokens) {
    if (token.level && ['paragraph_open', 'heading_open'].includes(token.type) && !token.hidden) {
      const count = extraLines(lines, token)
      if (count) token.attrSet('style', 'padding-block-start:' + count + 'lh')
    }
  }
  let result = ''
  if (entry.kind === 'project' && entry.description) {
    result += row('<p class="lede">' + escape(entry.description) + '</p>')
  }
  for (let start = 0; start < tokens.length;) {
    let end = start + 1
    while (end < tokens.length && (tokens[end].level || tokens[end].nesting === -1)) end++
    env.aside = ''
    const html = renderBlock(tokens.slice(start, end), env)
    const heading = tokens[start].type === 'heading_open' ? ' article-heading' : ''
    const fragment = heading && anchors[entry.id]?.[tokens[start + 1].content]
    result += row(html, {
      id: typeof fragment === 'string' ? fragment : '',
      aside: env.aside,
      className: 'colophon-copy article-block' + heading,
      blankLines: extraLines(lines, tokens[start]),
    })
    start = end
  }
  if (strict && entry.refs.some(ref => !env.used.has(ref.id))) {
    throw new Error('有边注尚未插入正文。请插入对应的 [^编号]，或删除多余的边注。')
  }
  return result
}

