/**
 * SEO 统一模块
 * - URL / slug 规则（前端与构建期预渲染共用，必须保持纯函数、不依赖 DOM 与 React）
 * - 运行时 meta 管理：切换视图时更新 title / description / canonical / og / JSON-LD
 */

export const SITE_URL = 'https://www.meetlucy.shop'
export const SITE_NAME_ZH = 'Lucy 坊'
export const SITE_NAME_EN = 'Meet Lucy'

/** 把标题转成 URL slug：兼容中文、Unicode 破折号、全角标点 */
export function slugify(text) {
  if (!text) return ''
  return String(text)
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, '-')          // ‑ – — ― − 统一成 ASCII 连字符
    .replace(/[《》【】\[\]（）()「」『』""''"'\.,，。、;；:：!?！？·•…]/g, ' ')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')              // 其余符号一律作分隔符
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** 作品 slug：优先英文 SEO slug，其次中文 slug，最后退回「work-<id>」保证唯一可索引 */
export function workSlug(work) {
  if (!work) return ''
  const candidates = [work.seo_slug_en, work.seo_slug_zh, slugify(work.title_en)]
  for (const c of candidates) {
    const s = slugify(c)
    // 纯中文 slug 也能用，但过短没意义；至少要 3 个字符
    if (s && s.length >= 3) return s
  }
  return work.id ? `work-${work.id}` : ''
}

export function workPath(work) {
  const slug = workSlug(work)
  return slug ? `/work/${encodeURIComponent(slug)}` : '/'
}

export function workUrl(work) {
  return SITE_URL + workPath(work)
}

export function workName(work, lang = 'zh') {
  if (!work) return ''
  const zh = (work.title_zh || '').trim()
  const en = (work.title_en || '').trim()
  if (lang === 'en') return en || zh
  return zh || en
}

/** 作品页标题：中文名 + 英文名 + 站点名，控制在 60 字符左右 */
export function workMetaTitle(work) {
  const zh = (work.title_zh || '').trim()
  const en = (work.title_en || '').trim()
  const core = zh && en ? `《${zh}》${en}` : (zh || en)
  return `${core} · 当代水墨山水作品 | ${SITE_NAME_ZH} ${SITE_NAME_EN}`
}

/** 作品页描述：优先数据库 description，缺失时用工笔拼接 */
export function workMetaDescription(work) {
  const zh = (work.description_zh || '').replace(/\s+/g, ' ').trim()
  const en = (work.description_en || '').replace(/\s+/g, ' ').trim()
  const bits = []
  if (zh) bits.push(zh)
  if (en) bits.push(en)
  if (bits.length) {
    const text = bits.join(' ｜ ')
    return text.length > 300 ? text.slice(0, 297) + '…' : text
  }
  const material = work.material_zh || work.material || '绢本设色'
  const size = work.size || ''
  const year = work.year || ''
  return `《${work.title_zh || work.title_en}》${work.title_en ? `（${work.title_en}）` : ''}，${year} 年，${material}${size ? `，${size}` : ''}。Lucy 坊当代水墨山水原作，绢本设色与矿物颜料创作，可咨询收藏与定制。`
}

/** 单幅作品的 JSON-LD（VisualArtwork + 可选 Offer + 面包屑） */
export function workJsonLd(work) {
  const url = workUrl(work)
  const image = (work.image || work.cover_image || '').trim()
  const graph = [
    {
      '@type': 'VisualArtwork',
      '@id': url + '#artwork',
      name: work.title_zh || work.title_en,
      alternateName: work.title_en || undefined,
      description: (work.description_zh || work.description_en || '').slice(0, 500) || undefined,
      image: image || undefined,
      url,
      creator: { '@type': 'Person', name: 'Lucy', alternateName: SITE_NAME_ZH, url: SITE_URL + '/' },
      artform: 'Chinese ink painting',
      artMedium: work.material_en || work.material || 'Ink and mineral pigments on silk',
      dateCreated: work.year ? String(work.year) : undefined,
      width: work.size || undefined,
      inLanguage: ['zh-CN', 'en'],
      isPartOf: { '@type': 'CollectionPage', name: 'Lucy 坊 作品集', url: SITE_URL + '/#works' },
    },
  ]
  const price = Number(work.price_usd || 0)
  if (price > 0) {
    graph[0].offers = {
      '@type': 'Offer',
      price: String(price),
      priceCurrency: 'USD',
      availability: work.availability === 'sold' ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
      url,
      seller: { '@type': 'Person', name: 'Lucy', url: SITE_URL + '/' },
    }
  }
  graph.push({
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Lucy 坊', item: SITE_URL + '/' },
      { '@type': 'ListItem', position: 2, name: '作品集', item: SITE_URL + '/#works' },
      { '@type': 'ListItem', position: 3, name: work.title_zh || work.title_en, item: url },
    ],
  })
  return { '@context': 'https://schema.org', '@graph': graph }
}

/** 首页 JSON-LD（Person + WebSite，见 index.html 静态版，这里用于切换回首页时恢复） */
export function homeJsonLd() {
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
          'Lucy 是当代水墨山水艺术家，师承宋元山水骨法、明清文人意趣与近现代笔墨体系，恪守「外师造化，中得心源」，专注绢本设色与矿物颜料创作。',
        knowsAbout: ['Chinese Ink Painting', 'Shanshui Landscape', 'Ink on Silk', 'Mineral Pigments'],
      },
      {
        '@type': 'WebSite',
        '@id': SITE_URL + '/#website',
        name: `${SITE_NAME_ZH} · ${SITE_NAME_EN}`,
        alternateName: 'Meet Lucy Artist Portfolio',
        url: SITE_URL + '/',
        inLanguage: ['zh-CN', 'en'],
        publisher: { '@id': SITE_URL + '/#lucy' },
      },
    ],
  }
}

export const HOME_META = {
  title: 'Lucy 坊 · 当代水墨山水艺术家作品集 | Meet Lucy · Contemporary Ink Landscape Artist',
  description:
    'Lucy 坊（Meet Lucy）当代水墨山水艺术家作品集。绢本设色与矿物颜料原作、青绿山水立轴、艺术履历、创作自述与收藏定制咨询。Contemporary Chinese ink landscape art on silk.',
}

/* ------------------------------------------------------------------ */
/* 运行时 meta 管理（仅浏览器使用）                                     */
/* ------------------------------------------------------------------ */

const MANAGED = [
  'meta[name="description"]',
  'meta[name="robots"]',
  'meta[property="og:type"]',
  'meta[property="og:title"]',
  'meta[property="og:description"]',
  'meta[property="og:url"]',
  'meta[property="og:image"]',
  'meta[property="og:image:secure_url"]',
  'meta[property="og:image:alt"]',
  'meta[name="twitter:title"]',
  'meta[name="twitter:description"]',
  'meta[name="twitter:image"]',
  'link[rel="canonical"]',
  'script[data-seo-jsonld="dynamic"]',
]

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

/** 传到 CDN 的分享图：转成 1200 宽的 jpg，兼容各平台抓取 */
function shareImage(src) {
  const raw = (src || '').trim()
  if (!raw) return 'https://img.meetlucy.shop/pic1.png'
  if (!/img\.meetlucy\.shop/.test(raw)) return raw
  if (/[?&]x-oss-process=/.test(raw)) return raw
  return `${raw}${raw.includes('?') ? '&' : '?'}x-oss-process=image/resize,w_1200/format,jpg/quality,q_88`
}

export function applyMeta({ title, description, url, image, imageAlt, type = 'website', jsonLd, robots = 'index,follow,max-image-preview:large' }) {
  if (typeof document === 'undefined') return
  document.title = title
  upsertMeta('meta[name="description"]', { name: 'description', content: description })
  upsertMeta('meta[name="robots"]', { name: 'robots', content: robots })
  upsertMeta('link[rel="canonical"]', { tag: 'link', rel: 'canonical', href: url })
  upsertMeta('meta[property="og:type"]', { property: 'og:type', content: type })
  upsertMeta('meta[property="og:title"]', { property: 'og:title', content: title })
  upsertMeta('meta[property="og:description"]', { property: 'og:description', content: description })
  upsertMeta('meta[property="og:url"]', { property: 'og:url', content: url })
  upsertMeta('meta[property="og:image"]', { property: 'og:image', content: shareImage(image) })
  upsertMeta('meta[property="og:image:secure_url"]', { property: 'og:image:secure_url', content: shareImage(image) })
  upsertMeta('meta[property="og:image:alt"]', { property: 'og:image:alt', content: imageAlt || title })
  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: title })
  upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: description })
  upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image', content: shareImage(image) })

  document.head.querySelectorAll('script[data-seo-jsonld="dynamic"]').forEach(n => n.remove())
  if (jsonLd) {
    const s = document.createElement('script')
    s.type = 'application/ld+json'
    s.dataset.seoJsonld = 'dynamic'
    s.textContent = JSON.stringify(jsonLd)
    document.head.appendChild(s)
  }
}

export function applyHomeMeta() {
  applyMeta({
    title: HOME_META.title,
    description: HOME_META.description,
    url: SITE_URL + '/',
    image: 'https://img.meetlucy.shop/pic1.png',
    imageAlt: 'Lucy 坊 当代水墨山水作品',
    type: 'website',
    jsonLd: homeJsonLd(),
  })
}

export function applyWorkMeta(work) {
  if (!work) return
  applyMeta({
    title: workMetaTitle(work),
    description: workMetaDescription(work),
    url: workUrl(work),
    image: work.image || work.cover_image,
    imageAlt: `${work.title_zh || ''} ${work.title_en || ''}`.trim() + ' — 当代水墨山水 · Lucy 坊',
    type: 'article',
    jsonLd: workJsonLd(work),
  })
}

export function applyNotFoundMeta() {
  applyMeta({
    title: '作品未找到 | Lucy 坊',
    description: '该作品可能已下架或链接有误，请返回作品集浏览全部原作。',
    url: SITE_URL + '/',
    image: 'https://img.meetlucy.shop/pic1.png',
    robots: 'noindex,follow',
  })
}
