/**
 * 构建期 SEO 预渲染
 *
 * 做的事：
 * 1. 从 Supabase 拉取全部作品
 * 2. 为每幅作品生成 dist/work/<slug>.html —— 带独立 title / description / canonical / OG / JSON-LD
 * 3. 生成 dist/sitemap.xml（含图片 sitemap）与 dist/robots.txt
 *
 * 页面本体仍是 SPA：这些 HTML 只是外壳，浏览器加载后 React 接管渲染。
 * 作用是让 Google 在原始 HTML 里就能读到每幅作品的标题、描述、图片和结构化数据。
 *
 * 构建环境拿不到 Supabase 时不会中断构建，只是跳过作品页生成。
 */
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'

const SITE = 'https://www.meetlucy.shop'
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://jnmyfrkyanpkopbeuawf.supabase.co'
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  'sb_publishable_djSluT_60CLLM3XMh_AO6w_vttGL_vT'

const DIST = path.resolve('dist')

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function slugify(text) {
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

function workSlug(work) {
  for (const c of [work.seo_slug_en, work.seo_slug_zh, slugify(work.title_en)]) {
    const s = slugify(c)
    if (s && s.length >= 3) return s
  }
  return work.id ? `work-${work.id}` : ''
}

function shareImage(src) {
  const raw = String(src || '').trim()
  if (!raw) return 'https://img.meetlucy.shop/pic1.png'
  if (!/img\.meetlucy\.shop/.test(raw)) return raw
  return `${raw}${raw.includes('?') ? '&' : '?'}x-oss-process=image/resize,w_1200/format,jpg/quality,q_88`
}

function thumb(src, w = 1200) {
  const raw = String(src || '').trim()
  if (!raw) return ''
  if (!/img\.meetlucy\.shop/.test(raw)) return raw
  return `${raw}${raw.includes('?') ? '&' : '?'}x-oss-process=image/resize,w_${w}/format,webp/quality,q_82`
}

function workTitle(work) {
  const zh = (work.title_zh || '').trim()
  const en = (work.title_en || '').trim()
  const core = zh && en ? `《${zh}》${en}` : zh || en
  return `${core} · 当代水墨山水作品 | Lucy 坊 Meet Lucy`
}

function workDescription(work) {
  const zh = (work.description_zh || '').replace(/\s+/g, ' ').trim()
  const en = (work.description_en || '').replace(/\s+/g, ' ').trim()
  let text = [zh, en].filter(Boolean).join(' ｜ ')
  if (!text) {
    const material = work.material_zh || work.material || '绢本设色'
    text = `《${work.title_zh || work.title_en}》${work.title_en ? `（${work.title_en}）` : ''}，${work.year || ''} ${material}${work.size ? `，${work.size}` : ''}。Lucy 坊当代水墨山水原作，可咨询收藏与定制。`
  }
  return text.length > 300 ? text.slice(0, 297) + '…' : text
}

function workJsonLd(work, url) {
  const image = String(work.image || work.cover_image || '').trim()
  const artwork = {
    '@type': 'VisualArtwork',
    '@id': url + '#artwork',
    name: work.title_zh || work.title_en,
    alternateName: work.title_en || undefined,
    description: (work.description_zh || work.description_en || '').slice(0, 500) || undefined,
    image: image ? thumb(image, 1600) : undefined,
    url,
    creator: { '@type': 'Person', name: 'Lucy', alternateName: 'Lucy 坊', url: SITE + '/' },
    artform: 'Chinese ink painting',
    artMedium: work.material_en || work.material || 'Ink and mineral pigments on silk',
    dateCreated: work.year ? String(work.year) : undefined,
    inLanguage: ['zh-CN', 'en'],
    isPartOf: { '@type': 'CollectionPage', name: 'Lucy 坊 作品集', url: SITE + '/#works' },
  }
  const price = Number(work.price_usd || 0)
  if (price > 0) {
    artwork.offers = {
      '@type': 'Offer',
      price: String(price),
      priceCurrency: 'USD',
      availability: work.availability === 'sold' ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
      url,
      seller: { '@type': 'Person', name: 'Lucy', url: SITE + '/' },
    }
  }
  return {
    '@context': 'https://schema.org',
    '@graph': [
      artwork,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Lucy 坊', item: SITE + '/' },
          { '@type': 'ListItem', position: 2, name: '作品集', item: SITE + '/#works' },
          { '@type': 'ListItem', position: 3, name: work.title_zh || work.title_en, item: url },
        ],
      },
    ],
  }
}

function headBlock({ title, description, url, image, imageAlt, jsonLd, type = 'website', robots = 'index,follow,max-image-preview:large,max-snippet:-1' }) {
  const img = shareImage(image)
  return `<title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="robots" content="${robots}" />
  <link rel="canonical" href="${esc(url)}" />

  <meta property="og:type" content="${type}" />
  <meta property="og:site_name" content="Lucy 坊 · Meet Lucy" />
  <meta property="og:locale" content="zh_CN" />
  <meta property="og:locale:alternate" content="en_US" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(url)}" />
  <meta property="og:image" content="${esc(img)}" />
  <meta property="og:image:secure_url" content="${esc(img)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:alt" content="${esc(imageAlt || title)}" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${esc(img)}" />
  <meta name="twitter:image:alt" content="${esc(imageAlt || title)}" />

  <script type="application/ld+json" data-seo-jsonld="static">${JSON.stringify(jsonLd)}</script>`
}

async function fetchWorks() {
  const url = `${SUPABASE_URL}/rest/v1/works?select=id,title_zh,title_en,seo_slug_en,seo_slug_zh,category,category_label_zh,category_label_en,year,size,material,material_zh,material_en,description_zh,description_en,image,cover_image,price_usd,availability&order=id.asc`
  const res = await fetch(url, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
  })
  if (!res.ok) throw new Error(`Supabase ${res.status} ${res.statusText}`)
  return res.json()
}

function buildNoscript(work, url) {
  const image = String(work.image || work.cover_image || '').trim()
  return `<noscript>
    <article style="max-width:640px;margin:40px auto;padding:0 20px;font-family:system-ui,sans-serif;line-height:1.9;color:#222">
      <p><a href="${SITE}/">Lucy 坊</a> / <a href="${SITE}/#works">作品集</a></p>
      <h1>${esc(work.title_zh || work.title_en)}</h1>
      <p><em>${esc(work.title_en || '')}</em></p>
      ${image ? `<img src="${esc(thumb(image, 900))}" alt="${esc((work.title_zh || '') + ' ' + (work.title_en || ''))}" style="max-width:100%;height:auto" />` : ''}
      <p>${esc((work.description_zh || '').slice(0, 400))}</p>
      <p>${esc((work.description_en || '').slice(0, 400))}</p>
      <p>${esc(work.material_zh || work.material || '')} ${esc(work.size || '')} ${esc(work.year || '')}</p>
      <p>完整信息请开启 JavaScript 访问 <a href="${url}">${url}</a></p>
    </article>
  </noscript>`
}

async function main() {
  const template = await readFile(path.join(DIST, 'index.html'), 'utf8')
  const BEGIN = '<!-- SEO-META:BEGIN'
  const END = '<!-- SEO-META:END -->'
  const startIdx = template.indexOf(BEGIN)
  const endIdx = template.indexOf(END)
  if (startIdx === -1 || endIdx === -1) {
    console.warn('[seo] index.html 缺少 SEO-META 标记，跳过预渲染')
    return
  }
  const headPrefix = template.slice(0, template.indexOf('<title>', startIdx))
  const headSuffix = template.slice(endIdx + END.length)
  const noscriptStart = template.indexOf('<noscript>')
  const noscriptEnd = template.indexOf('</noscript>') + '</noscript>'.length

  const works = await fetchWorks()
  console.log(`[seo] 拉到 ${works.length} 幅作品`)

  const seen = new Map()
  const pages = []
  for (const w of works) {
    const slug = workSlug(w)
    if (!slug) continue
    if (seen.has(slug)) {
      console.warn(`[seo] slug 冲突，跳过：${slug}（id ${w.id}）`)
      continue
    }
    seen.set(slug, w.id)
    pages.push({ work: w, slug })
  }

  await rm(path.join(DIST, 'work'), { recursive: true, force: true })
  await mkdir(path.join(DIST, 'work'), { recursive: true })

  for (const { work, slug } of pages) {
    const url = `${SITE}/work/${encodeURIComponent(slug)}`
    const head = headPrefix + headBlock({
      title: workTitle(work),
      description: workDescription(work),
      url,
      image: work.image || work.cover_image,
      imageAlt: `${work.title_zh || ''} ${work.title_en || ''} — 当代水墨山水原作 · Lucy 坊`,
      jsonLd: workJsonLd(work, url),
      type: 'article',
    }) + '\n  ' + headSuffix

    // 把首页的 noscript 换成作品版
    const withBody = noscriptStart !== -1
      ? head.slice(0, head.indexOf('<noscript>')) + buildNoscript(work, url) + head.slice(head.indexOf('</noscript>') + '</noscript>'.length)
      : head

    await writeFile(path.join(DIST, 'work', `${slug}.html`), withBody, 'utf8')
  }
  console.log(`[seo] 生成 ${pages.length} 个作品页`)

  // ---- sitemap ----
  const today = new Date().toISOString().slice(0, 10)
  const urlXml = []
  urlXml.push(`  <url>
    <loc>${SITE}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>`)
  for (const { work, slug } of pages) {
    const loc = `${SITE}/work/${encodeURIComponent(slug)}`
    const image = String(work.image || work.cover_image || '').trim()
    const title = esc(`${work.title_zh || ''} ${work.title_en || ''}`.trim())
    urlXml.push(`  <url>
    <loc>${loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>${image ? `
    <image:image>
      <image:loc>${esc(thumb(image, 1200))}</image:loc>
      <image:title>${title}</image:title>
      <image:caption>${esc((work.description_zh || '').slice(0, 150))}</image:caption>
    </image:image>` : ''}
  </url>`)
  }
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urlXml.join('\n')}
</urlset>
`
  await writeFile(path.join(DIST, 'sitemap.xml'), sitemap, 'utf8')

  const robots = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/

Sitemap: ${SITE}/sitemap.xml
`
  await writeFile(path.join(DIST, 'robots.txt'), robots, 'utf8')
  console.log('[seo] sitemap.xml / robots.txt 已生成')
}

main().catch((e) => {
  console.warn('[seo] 预渲染失败（不影响部署）：', e.message)
})
