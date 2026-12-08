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

/** 解析路径：返回 { lang, view, workId, collectionId } */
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
  const c = rest.match(/^\/collections\/([^/]+)\/?$/i)
  if (c) return { lang, view: 'collection', collectionId: decodeURIComponent(c[1]).trim().toLowerCase() }
  if (/^\/collections\/?$/i.test(rest)) return { lang, view: 'collections' }
  const st = rest.match(/^\/styles\/([^/]+)\/?$/i)
  if (st) return { lang, view: 'style', collectionId: decodeURIComponent(st[1]).trim().toLowerCase() }
  if (/^\/styles\/?$/i.test(rest)) return { lang, view: 'styles' }
  return { lang, view: 'home', workId: null }
}

/* ------------------------------------------------------------------ */
/* 类目页                                                              */
/* ------------------------------------------------------------------ */

export const COLLECTIONS = [
  {
    slug: 'landscape',
    zh: '山水楼阁',
    en: 'Landscape & Pavilions',
    blurbZh: '峰峦叠嶂、飞瀑松涛、云海楼阁——以青绿设色与水墨写意写就的山水立轴，题旨多取「可游可居」的林泉之境。',
    blurbEn: 'Peaks and plunging waterfalls, cloud seas and pavilions — blue-green and ink-wash hanging scrolls built around the classical idea of a landscape one could wander and dwell in.',
  },
  {
    slug: 'birds-and-flowers',
    zh: '花鸟翎毛',
    en: 'Birds & Flowers',
    blurbZh: '松鹤、牡丹、荷莲、梅竹、榴枝——花鸟一科讲究「写生」与「寓意」并重，一笔一羽皆托吉庆与清趣。',
    blurbEn: 'Cranes and peonies, lotus and plum, bamboo and pomegranate — bird-and-flower painting pairs close observation with auspicious meaning.',
  },
  {
    slug: 'figures',
    zh: '人物雅集',
    en: 'Figures & Scholars',
    blurbZh: '高士雅集、林泉清话，以人物点景，写文人理想中的山林之交。',
    blurbEn: 'Gatherings of scholars among pines and streams — figure painting as a portrait of the literati ideal.',
  },
]

const FIGURE_KEYWORDS = /雅集|高士|人物|仕女/
const FLOWER_BIRD_KEYWORDS = /鹤|牡丹|芙蓉|榴|莲|荷|菊|梅|竹|燕|禽|羽|喜上|枝|花|叶/
/** 明确的山居/山水题，含花草字也仍归山水（如「竹林幽居」） */
const LANDSCAPE_OVERRIDE = /幽居|山居|溪|山|瀑|峰|云|楼阁|亭/

/** 作品归类：人物优先，其次花鸟，其余归山水 */
export function classifyWork(work) {
  if (!work) return 'landscape'
  const text = [work.title_zh, work.title_en].filter(Boolean).join(' ')
  if (FIGURE_KEYWORDS.test(text)) return 'figures'
  if (FLOWER_BIRD_KEYWORDS.test(text) && !LANDSCAPE_OVERRIDE.test(text)) return 'birds-and-flowers'
  return 'landscape'
}

export function getCollection(slug) {
  return COLLECTIONS.find(c => c.slug === String(slug || '').toLowerCase()) || null
}

export function collectionWorks(works, slug) {
  return (works || []).filter(w => classifyWork(w) === slug)
}

export function collectionsPath(lang = 'en') {
  return lang === 'zh' ? '/zh/collections' : '/collections'
}

export function collectionPath(slug, lang = 'en') {
  const prefix = lang === 'zh' ? '/zh' : ''
  return `${prefix}/collections/${slug}`
}

export function collectionUrl(slug, lang = 'en') {
  return SITE_URL + collectionPath(slug, lang)
}

export function collectionsUrl(lang = 'en') {
  return SITE_URL + collectionsPath(lang)
}

export function collectionsTitle(lang = 'en') {
  return lang === 'zh'
    ? `作品分类：山水楼阁 · 花鸟翎毛 · 人物雅集 | ${SITE_NAME_ZH}`
    : `Chinese Ink Painting Collections — Landscape, Birds & Flowers | ${SITE_NAME_EN}`
}

export function collectionsDescription(lang = 'en') {
  return lang === 'zh'
    ? '按题材浏览 Lucy 坊的水墨原作：山水楼阁、花鸟翎毛、人物雅集三大类，全部绢本设色与矿物颜料作品，可查询收藏与定制。'
    : 'Browse original contemporary Chinese ink paintings by category: landscape and pavilions, birds and flowers, figures and scholars. Ink and mineral pigments on silk.'
}

export function collectionTitle(collection, lang = 'en', count = 0) {
  if (!collection) return collectionsTitle(lang)
  const name = lang === 'zh' ? collection.zh : collection.en
  return lang === 'zh'
    ? `${name}｜水墨原作${count ? ` ${count} 幅` : ''} · ${SITE_NAME_ZH}`
    : `${name}${count ? ` — ${count} Ink Paintings` : ' — Ink Paintings'} | ${SITE_NAME_EN}`
}

export function collectionItemList(collection, works, lang = 'en') {
  const url = collectionUrl(collection.slug, lang)
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': url,
        name: lang === 'zh' ? collection.zh : collection.en,
        description: lang === 'zh' ? collection.blurbZh : collection.blurbEn,
        url,
        inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
        isPartOf: { '@type': 'WebSite', name: `${SITE_NAME_ZH} · ${SITE_NAME_EN}`, url: SITE_URL + '/' },
      },
      {
        '@type': 'ItemList',
        numberOfItems: works.length,
        itemListElement: works.slice(0, 80).map((w, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: workUrl(w, lang),
          name: workName(w, lang),
        })),
      },
    ],
  }
}

/* ------------------------------------------------------------------ */
/* 风格页（技法分类：青绿·工笔 / 水墨写意）                              */
/* ------------------------------------------------------------------ */

export const STYLES = [
  {
    slug: 'gongbi',
    zh: '青绿·工笔',
    en: 'Blue-Green & Gongbi',
    blurbZh: '以石青石绿等矿物颜料层层罩染，工笔重彩、界画楼阁与院体花鸟同属此路。设色沉厚明丽，界画精工，是唐宋青绿传统在当代的延续。',
    blurbEn: 'Mineral blues and greens layered over fine brushwork: gongbi heavy colour, ruled-line pavilions and court-style birds and flowers. Dense, luminous pigment carried forward from the Tang and Song blue-green tradition.',
  },
  {
    slug: 'xieyi',
    zh: '水墨写意',
    en: 'Ink Wash & Xieyi',
    blurbZh: '以水墨为骨，浅绛淡彩为辅，讲究笔墨的书写性与留白的气口。含没骨花卉与文人逸笔一路，重气韵而非形似。',
    blurbEn: 'Ink as the bone, light rouge and mineral washes as breath: writing-driven brushwork, generous empty space, and boneless flower painting in the literati manner. Presence over likeness.',
  },
]

export function getStyle(slug) {
  return STYLES.find(s => s.slug === String(slug || '').toLowerCase()) || null
}

/** 风格页按数据库 category 字段归类（2026-12-09 起字段已修正） */
export function styleWorks(works, slug) {
  return (works || []).filter(w => String(w.category || '').toLowerCase() === slug)
}

export function stylesPath(lang = 'en') {
  return lang === 'zh' ? '/zh/styles' : '/styles'
}

export function stylePath(slug, lang = 'en') {
  return `${lang === 'zh' ? '/zh' : ''}/styles/${slug}`
}

export function styleUrl(slug, lang = 'en') {
  return SITE_URL + stylePath(slug, lang)
}

export function stylesUrl(lang = 'en') {
  return SITE_URL + stylesPath(lang)
}

export function stylesTitle(lang = 'en') {
  return lang === 'zh'
    ? `技法分类：青绿·工笔 · 水墨写意 | ${SITE_NAME_ZH}`
    : `Techniques — Blue-Green Gongbi & Ink Wash Xieyi | ${SITE_NAME_EN}`
}

export function stylesDescription(lang = 'en') {
  return lang === 'zh'
    ? '按技法浏览 Lucy 坊的水墨原作：青绿·工笔与水墨写意两路，绢本纸本、矿物颜料与水墨浅绛，可查询收藏与定制。'
    : 'Browse original works by technique: blue-green gongbi with mineral pigments, and ink-wash xieyi with light colour washes. Silk and paper, available for collection.'
}

export function styleTitle(style, lang = 'en', count = 0) {
  if (!style) return stylesTitle(lang)
  const name = lang === 'zh' ? style.zh : style.en
  return lang === 'zh'
    ? `${name}｜水墨原作${count ? ` ${count} 幅` : ''} · ${SITE_NAME_ZH}`
    : `${name} Paintings${count ? ` — ${count} Original Works` : ''} | ${SITE_NAME_EN}`
}

export function styleItemList(style, works, lang = 'en') {
  const url = styleUrl(style.slug, lang)
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': url,
        name: lang === 'zh' ? style.zh : style.en,
        description: lang === 'zh' ? style.blurbZh : style.blurbEn,
        url,
        inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
        isPartOf: { '@type': 'WebSite', name: `${SITE_NAME_ZH} · ${SITE_NAME_EN}`, url: SITE_URL + '/' },
      },
      {
        '@type': 'ItemList',
        numberOfItems: works.length,
        itemListElement: works.slice(0, 80).map((w, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: workUrl(w, lang),
          name: workName(w, lang),
        })),
      },
    ],
  }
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

export function applyCollectionsMeta(lang = 'en') {
  applyMeta({
    lang,
    title: collectionsTitle(lang),
    description: collectionsDescription(lang),
    url: collectionsUrl(lang),
    alternates: { en: collectionsUrl('en'), zh: collectionsUrl('zh') },
    image: 'https://img.meetlucy.shop/pic1.png',
    imageAlt: lang === 'zh' ? 'Lucy 坊 作品分类' : 'Meet Lucy collections',
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: lang === 'zh' ? '作品分类' : 'Collections',
      url: collectionsUrl(lang),
      inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
    },
  })
}

export function applyCollectionMeta(collection, works, lang = 'en') {
  if (!collection) return
  const list = works || []
  applyMeta({
    lang,
    title: collectionTitle(collection, lang, list.length),
    description: (lang === 'zh' ? collection.blurbZh : collection.blurbEn) +
      (list.length ? (lang === 'zh' ? ` 共 ${list.length} 幅原作。` : ` ${list.length} original works.`) : ''),
    url: collectionUrl(collection.slug, lang),
    alternates: { en: collectionUrl(collection.slug, 'en'), zh: collectionUrl(collection.slug, 'zh') },
    image: (list[0] && (list[0].image || list[0].cover_image)) || 'https://img.meetlucy.shop/pic1.png',
    imageAlt: lang === 'zh' ? `${collection.zh} · Lucy 坊` : `${collection.en} — Meet Lucy`,
    type: 'website',
    jsonLd: collectionItemList(collection, list, lang),
  })
}

export function applyStylesMeta(lang = 'en') {
  applyMeta({
    lang,
    title: stylesTitle(lang),
    description: stylesDescription(lang),
    url: stylesUrl(lang),
    alternates: { en: stylesUrl('en'), zh: stylesUrl('zh') },
    image: 'https://img.meetlucy.shop/pic1.png',
    imageAlt: lang === 'zh' ? 'Lucy 坊 技法分类' : 'Meet Lucy techniques',
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: lang === 'zh' ? '技法分类' : 'Techniques',
      url: stylesUrl(lang),
      inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
    },
  })
}

export function applyStyleMeta(style, works, lang = 'en') {
  if (!style) return
  const list = works || []
  applyMeta({
    lang,
    title: styleTitle(style, lang, list.length),
    description: (lang === 'zh' ? style.blurbZh : style.blurbEn) +
      (list.length ? (lang === 'zh' ? ` 共 ${list.length} 幅原作。` : ` ${list.length} original works.`) : ''),
    url: styleUrl(style.slug, lang),
    alternates: { en: styleUrl(style.slug, 'en'), zh: styleUrl(style.slug, 'zh') },
    image: (list[0] && (list[0].image || list[0].cover_image)) || 'https://img.meetlucy.shop/pic1.png',
    imageAlt: lang === 'zh' ? `${style.zh} · Lucy 坊` : `${style.en} — Meet Lucy`,
    type: 'website',
    jsonLd: styleItemList(style, list, lang),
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
