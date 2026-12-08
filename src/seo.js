/**
 * SEO 统一模块（中英双语路由）
 *
 * URL 规则：
 *   英文（默认，root）：/            /work/<slug>
 *   中文：              /zh          /zh/work/<slug>
 *
 * 前端与构建期预渲染共用同一套纯函数，保证两边生成的 slug、标题、canonical、hreflang 完全一致。
 */

export const SITE_URL = 'https://www.meetlucy.shop'
export const SITE_NAME_ZH = 'Lucy 坊'
export const SITE_NAME_EN = 'Meet Lucy'

export const LANGS = ['en', 'zh']

/* ------------------------------------------------------------------ */
/* slug                                                                */
/* ------------------------------------------------------------------ */

export function slugify(text) {
  if (!text) return ''
  return String(text)
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[《》【】\[\]（）()「」『』""''"'\.,，。、;；:：!?！？·•…]/g, ' ')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function workSlug(work) {
  if (!work) return ''
  for (const c of [work.seo_slug_en, work.seo_slug_zh, slugify(work.title_en)]) {
    const s = slugify(c)
    if (s && s.length >= 3) return s
  }
  return work.id ? `work-${work.id}` : ''
}

/* ------------------------------------------------------------------ */
/* 路径                                                                */
/* ------------------------------------------------------------------ */

export function workPath(work, lang = 'en') {
  const slug = workSlug(work)
  if (!slug) return homePath(lang)
  return `${lang === 'zh' ? '/zh' : ''}/work/${encodeURIComponent(slug)}`
}

export function homePath(lang = 'en') {
  return lang === 'zh' ? '/zh' : '/'
}

export function workUrl(work, lang = 'en') {
  return SITE_URL + workPath(work, lang)
}

export function homeUrl(lang = 'en') {
  return SITE_URL + homePath(lang)
}

/** 解析路径：返回 { lang, view, workId } */
export function parsePath(input) {
  const raw = String(input || '').trim()
  const path = raw.split('#')[0].split('?')[0] || '/'
  let lang = 'en'
  let rest = path
  if (/^\/zh(\/|$)/i.test(path)) {
    lang = 'zh'
    rest = path.replace(/^\/zh/i, '') || '/'
  } else if (/^\/en(\/|$)/i.test(path)) {
    rest = path.replace(/^\/en/i, '') || '/'
  }
  const m = rest.match(/^\/work\/([^/]+)\/?$/i)
  if (m) return { lang, view: 'work', workId: decodeURIComponent(m[1]).trim() }
  return { lang, view: 'home', workId: null }
}

/* ------------------------------------------------------------------ */
/* 文案                                                                */
/* ------------------------------------------------------------------ */

export function workName(work, lang = 'en') {
  if (!work) return ''
  const zh = (work.title_zh || '').trim()
  const en = (work.title_en || '').trim()
  return lang === 'zh' ? zh || en : en || zh
}

export function workTitle(work, lang = 'en') {
  const zh = (work.title_zh || '').trim()
  const en = (work.title_en || '').trim()
  if (lang === 'zh') {
    const core = zh && en ? `《${zh}》${en}` : zh || en
    return `${core} · 当代水墨原作 | ${SITE_NAME_ZH} ${SITE_NAME_EN}`
  }
  const core = en && zh ? `${en} (${zh})` : en || zh
  return `${core} · Contemporary Chinese Ink Art | ${SITE_NAME_EN}`
}

export function workDescription(work, lang = 'en') {
  const zh = (work.description_zh || '').replace(/\s+/g, ' ').trim()
  const en = (work.description_en || '').replace(/\s+/g, ' ').trim()
  const primary = lang === 'zh' ? zh : en
  const secondary = lang === 'zh' ? en : zh
  let text = [primary, secondary].filter(Boolean).join(' ｜ ')
  if (!text) {
    const material = (lang === 'zh' ? work.material_zh : work.material_en) || work.material || 'ink on silk'
    text = lang === 'zh'
      ? `《${work.title_zh || work.title_en}》${work.year ? `，${work.year} 年` : ''}，${material}${work.size ? `，${work.size}` : ''}。Lucy 坊当代水墨原作，可咨询收藏与定制。`
      : `${work.title_en || work.title_zh}${work.year ? `, ${work.year}` : ''}, ${material}${work.size ? `, ${work.size}` : ''}. An original contemporary Chinese ink painting by Lucy — available for collection.`
  }
  return text.length > 300 ? text.slice(0, 297) + '…' : text
}

export const HOME_META = {
  en: {
    title: 'Meet Lucy · Contemporary Chinese Ink Artist | Ink on Silk Shanshui',
    description:
      'Lucy (Meet Lucy) — a contemporary Chinese ink landscape artist working in ink and mineral pigments on silk. Original shanshui paintings, artist biography and collection inquiries.',
  },
  zh: {
    title: 'Lucy 坊 · 当代水墨山水艺术家作品集 | Meet Lucy · Contemporary Ink Landscape Artist',
    description:
      'Lucy 坊（Meet Lucy）当代水墨山水艺术家作品集。绢本设色与矿物颜料原作、青绿山水立轴、艺术履历、创作自述与收藏定制咨询。',
  },
}

/* ------------------------------------------------------------------ */
/* 结构化数据                                                          */
/* ------------------------------------------------------------------ */

export function workJsonLd(work, lang = 'en') {
  const url = workUrl(work, lang)
  const image = (work.image || work.cover_image || '').trim()
  const artwork = {
    '@type': 'VisualArtwork',
    '@id': url + '#artwork',
    name: lang === 'zh' ? work.title_zh || work.title_en : work.title_en || work.title_zh,
    alternateName: lang === 'zh' ? work.title_en || undefined : work.title_zh || undefined,
    description: (lang === 'zh' ? work.description_zh || work.description_en : work.description_en || work.description_zh || '').slice(0, 500) || undefined,
    image: image || undefined,
    url,
    creator: { '@type': 'Person', name: 'Lucy', alternateName: SITE_NAME_ZH, url: SITE_URL + '/' },
    artform: 'Chinese ink painting',
    artMedium: work.material_en || work.material || 'Ink and mineral pigments on silk',
    dateCreated: work.year ? String(work.year) : undefined,
    inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
    isPartOf: { '@type': 'CollectionPage', name: 'Lucy 坊 作品集', url: SITE_URL + '/' },
  }
  const price = Number(work.price_usd || 0)
  if (price > 0) {
    artwork.offers = {
      '@type': 'Offer',
      price: String(price),
      priceCurrency: 'USD',
      availability: work.availability === 'sold' ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
      url,
      seller: { '@type': 'Person', name: 'Lucy', url: SITE_URL + '/' },
    }
  }
  return {
    '@context': 'https://schema.org',
    '@graph': [
      artwork,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: lang === 'zh' ? ' Lucy 坊' : 'Meet Lucy', item: SITE_URL + '/' },
          { '@type': 'ListItem', position: 2, name: lang === 'zh' ? '作品集' : 'Portfolio', item: homeUrl(lang) + '#works' },
          { '@type': 'ListItem', position: 3, name: workName(work, lang), item: url },
        ],
      },
    ],
  }
}

export function homeJsonLd(lang = 'en') {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': SITE_URL + '/#lucy',
        name: 'Lucy',
        alternateName: SITE_NAME_ZH,
        url: SITE_URL + '/',
        jobTitle: 'Contemporary Ink Landscape Artist',
        description:
          lang === 'zh'
            ? 'Lucy 是当代水墨山水艺术家，师承宋元山水骨法、明清文人意趣与近现代笔墨体系，恪守「外师造化，中得心源」，专注绢本设色与矿物颜料创作。'
            : 'Lucy is a contemporary Chinese ink landscape artist carrying forward the brush logic of Song and Yuan masters, working in ink and mineral pigments on silk.',
        knowsAbout: ['Chinese Ink Painting', 'Shanshui Landscape', 'Ink on Silk', 'Mineral Pigments'],
      },
      {
        '@type': 'WebSite',
        '@id': SITE_URL + '/#website',
        name: `${SITE_NAME_ZH} · ${SITE_NAME_EN}`,
        alternateName: 'Meet Lucy Artist Portfolio',
        url: SITE_URL + '/',
        inLanguage: ['en', 'zh-CN'],
        publisher: { '@id': SITE_URL + '/#lucy' },
      },
    ],
  }
}

/* ------------------------------------------------------------------ */
/* 运行时 meta 管理                                                     */
/* ------------------------------------------------------------------ */

function upsertMeta(selector, attrs) {
  let el = document.head.querySelector(selector)
  if (!el) {
    el = document.createElement(attrs.tag || 'meta')
    document.head.appendChild(el)
  }
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === 'tag') return
    if (v === false || v === null || v === undefined) el.removeAttribute(k)
    else el.setAttribute(k, v)
  })
}

function shareImage(src) {
  const raw = (src || '').trim()
  if (!raw) return 'https://img.meetlucy.shop/pic1.png?x-oss-process=image/resize,w_1200/format,jpg/quality,q_88'
  if (!/img\.meetlucy\.shop/.test(raw)) return raw
  if (/[?&]x-oss-process=/.test(raw)) return raw
  return `${raw}${raw.includes('?') ? '&' : '?'}x-oss-process=image/resize,w_1200/format,jpg/quality,q_88`
}

export function applyMeta({
  lang = 'en',
  title,
  description,
  url,
  altUrl,
  alternates,
  image,
  imageAlt,
  type = 'website',
  jsonLd,
  robots = 'index,follow,max-image-preview:large,max-snippet:-1',
}) {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('lang', lang === 'zh' ? 'zh-CN' : 'en')
  document.title = title
  upsertMeta('meta[name="description"]', { name: 'description', content: description })
  upsertMeta('meta[name="robots"]', { name: 'robots', content: robots })
  upsertMeta('link[rel="canonical"]', { tag: 'link', rel: 'canonical', href: url })

  // hreflang：中英互为替代页（由调用方给出两种语言的完整 URL）
  document.head.querySelectorAll('link[data-seo-hreflang]').forEach(n => n.remove())
  const alts = alternates || { en: url, zh: SITE_URL + '/zh' }
  const pairs = [
    ['en', alts.en],
    ['zh-CN', alts.zh],
    ['x-default', alts.en],
  ]
  pairs.forEach(([hreflang, href]) => {
    const l = document.createElement('link')
    l.rel = 'alternate'
    l.hreflang = hreflang
    l.href = href
    l.dataset.seoHreflang = '1'
    document.head.appendChild(l)
  })

  upsertMeta('meta[property="og:type"]', { property: 'og:type', content: type })
  upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name', content: `${SITE_NAME_ZH} · ${SITE_NAME_EN}` })
  upsertMeta('meta[property="og:locale"]', { property: 'og:locale', content: lang === 'zh' ? 'zh_CN' : 'en_US' })
  upsertMeta('meta[property="og:locale:alternate"]', { property: 'og:locale:alternate', content: lang === 'zh' ? 'en_US' : 'zh_CN' })
  upsertMeta('meta[property="og:title"]', { property: 'og:title', content: title })
  upsertMeta('meta[property="og:description"]', { property: 'og:description', content: description })
  upsertMeta('meta[property="og:url"]', { property: 'og:url', content: url })
  upsertMeta('meta[property="og:image"]', { property: 'og:image', content: shareImage(image) })
  upsertMeta('meta[property="og:image:secure_url"]', { property: 'og:image:secure_url', content: shareImage(image) })
  upsertMeta('meta[property="og:image:alt"]', { property: 'og:image:alt', content: imageAlt || title })
  upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card', content: 'summary_large_image' })
  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: title })
  upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: description })
  upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image', content: shareImage(image) })
  upsertMeta('meta[name="twitter:image:alt"]', { name: 'twitter:image:alt', content: imageAlt || title })

  document.head.querySelectorAll('script[data-seo-jsonld]').forEach(n => n.remove())
  if (jsonLd) {
    const s = document.createElement('script')
    s.type = 'application/ld+json'
    s.dataset.seoJsonld = 'dynamic'
    s.textContent = JSON.stringify(jsonLd)
    document.head.appendChild(s)
  }
  void altUrl
}

export function applyHomeMeta(lang = 'en') {
  const m = HOME_META[lang] || HOME_META.en
  applyMeta({
    lang,
    title: m.title,
    description: m.description,
    url: homeUrl(lang),
    alternates: { en: homeUrl('en'), zh: homeUrl('zh') },
    image: 'https://img.meetlucy.shop/pic1.png',
    imageAlt: lang === 'zh' ? 'Lucy 坊 当代水墨山水作品' : 'Meet Lucy — contemporary Chinese ink painting',
    type: 'website',
    jsonLd: homeJsonLd(lang),
  })
}

export function applyWorkMeta(work, lang = 'en') {
  if (!work) return
  applyMeta({
    lang,
    title: workTitle(work, lang),
    description: workDescription(work, lang),
    url: workUrl(work, lang),
    alternates: { en: workUrl(work, 'en'), zh: workUrl(work, 'zh') },
    image: work.image || work.cover_image,
    imageAlt: `${work.title_en || ''} ${work.title_zh || ''} — ${lang === 'zh' ? '当代水墨原作 · Lucy 坊' : 'contemporary Chinese ink painting by Lucy'}`.trim(),
    type: 'article',
    jsonLd: workJsonLd(work, lang),
  })
}

export function applyNotFoundMeta(lang = 'en') {
  applyMeta({
    lang,
    title: lang === 'zh' ? '作品未找到 | Lucy 坊' : 'Artwork not found | Meet Lucy',
    description: lang === 'zh' ? '该作品可能已下架或链接有误，请返回作品集浏览全部原作。' : 'This artwork may have been removed. Browse the full portfolio instead.',
    url: homeUrl(lang),
    alternates: { en: homeUrl('en'), zh: homeUrl('zh') },
    image: 'https://img.meetlucy.shop/pic1.png',
    robots: 'noindex,follow',
  })
}
