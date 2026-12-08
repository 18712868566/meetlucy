/**
 * 构建期 SEO 预渲染（中英双语）
 *
 * 产物：
 *   dist/index.html            英文首页（vite 已生成，脚本只替换 head 里的 SEO 块）
 *   dist/zh.html               中文首页          → /zh
 *   dist/work/<slug>.html      英文作品页        → /work/<slug>
 *   dist/zh/work/<slug>.html   中文作品页        → /zh/work/<slug>
 *   dist/sitemap.xml           含 xhtml:link 语言替代注释
 *   dist/robots.txt
 *
 * 文案、slug、canonical、JSON-LD 全部复用 src/seo.js，保证与运行时完全一致。
 */
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'
import {
  SITE_URL,
  HOME_META,
  homeJsonLd,
  homePath,
  homeUrl,
  parsePath,
  workSlug,
  workTitle,
  workDescription,
  workJsonLd,
  workPath,
  workName,
  COLLECTIONS,
  collectionWorks,
  collectionTitle,
  collectionPath,
  collectionUrl,
  collectionsPath,
  collectionsUrl,
  collectionsTitle,
  collectionsDescription,
  collectionItemList,
  STYLES,
  styleWorks,
  styleTitle,
  stylePath,
  styleUrl,
  stylesPath,
  stylesUrl,
  stylesTitle,
  stylesDescription,
  styleItemList,
} from '../src/seo.js'

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://jnmyfrkyanpkopbeuawf.supabase.co'
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  'sb_publishable_djSluT_60CLLM3XMh_AO6w_vttGL_vT'

const DIST = path.resolve('dist')
const LANGS = ['en', 'zh']

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function shareImage(src) {
  const raw = String(src || '').trim()
  if (!raw) return 'https://img.meetlucy.shop/pic1.png?x-oss-process=image/resize,w_1200/format,jpg/quality,q_88'
  if (!/img\.meetlucy\.shop/.test(raw)) return raw
  return `${raw}${raw.includes('?') ? '&' : '?'}x-oss-process=image/resize,w_1200/format,jpg/quality,q_88`
}

function thumb(src, w = 1200) {
  const raw = String(src || '').trim()
  if (!raw) return ''
  if (!/img\.meetlucy\.shop/.test(raw)) return raw
  return `${raw}${raw.includes('?') ? '&' : '?'}x-oss-process=image/resize,w_${w}/format,webp/quality,q_82`
}

function headBlock({ lang, title, description, url, alternates, image, imageAlt, jsonLd, type = 'website' }) {
  const img = shareImage(image)
  return `<title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1" />
  <link rel="canonical" href="${esc(url)}" />
  <link rel="alternate" data-seo-hreflang="static" hreflang="en" href="${esc(alternates.en)}" />
  <link rel="alternate" data-seo-hreflang="static" hreflang="zh-CN" href="${esc(alternates.zh)}" />
  <link rel="alternate" data-seo-hreflang="static" hreflang="x-default" href="${esc(alternates.en)}" />

  <meta property="og:type" content="${type}" />
  <meta property="og:site_name" content="Lucy 坊 · Meet Lucy" />
  <meta property="og:locale" content="${lang === 'zh' ? 'zh_CN' : 'en_US'}" />
  <meta property="og:locale:alternate" content="${lang === 'zh' ? 'en_US' : 'zh_CN'}" />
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

function buildNoscript(lang, { title, desc, image, meta, url }) {
  const zh = lang === 'zh'
  return `<noscript>
    <article style="max-width:640px;margin:40px auto;padding:0 20px;font-family:system-ui,sans-serif;line-height:1.9;color:#222">
      <p><a href="${SITE_URL}/">${zh ? 'Lucy 坊' : 'Meet Lucy'}</a> / <a href="${homeUrl(lang)}#works">${zh ? '作品集' : 'Portfolio'}</a></p>
      <h1>${esc(title)}</h1>
      ${image ? `<img src="${esc(thumb(image, 900))}" alt="${esc(title)}" style="max-width:100%;height:auto" />` : ''}
      <p>${esc(desc)}</p>
      <p>${esc(meta)}</p>
      <p>${zh ? '完整信息请开启 JavaScript 访问' : 'Enable JavaScript for the full experience:'} <a href="${url}">${url}</a></p>
    </article>
  </noscript>`
}

async function fetchWorks() {
  const url = `${SUPABASE_URL}/rest/v1/works?select=id,title_zh,title_en,seo_slug_en,seo_slug_zh,category,category_label_zh,category_label_en,year,size,material,material_zh,material_en,description_zh,description_en,image,cover_image,price_usd,availability&order=id.asc`
  const res = await fetch(url, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } })
  if (!res.ok) throw new Error(`Supabase ${res.status} ${res.statusText}`)
  return res.json()
}

function assemble(template, head, noscript) {
  const nsStart = template.indexOf('<noscript>')
  const nsEnd = template.indexOf('</noscript>')
  if (nsStart === -1 || nsEnd === -1) return head
  return head.slice(0, head.indexOf('<noscript>')) + noscript + head.slice(head.indexOf('</noscript>') + '</noscript>'.length)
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
  await rm(path.join(DIST, 'zh'), { recursive: true, force: true })
  await rm(path.join(DIST, 'collections'), { recursive: true, force: true })
  await mkdir(path.join(DIST, 'work'), { recursive: true })
  await mkdir(path.join(DIST, 'zh', 'work'), { recursive: true })
  await mkdir(path.join(DIST, 'zh', 'collections'), { recursive: true })
  await mkdir(path.join(DIST, 'collections'), { recursive: true })
  await rm(path.join(DIST, 'styles'), { recursive: true, force: true })
  await mkdir(path.join(DIST, 'styles'), { recursive: true })
  await mkdir(path.join(DIST, 'zh', 'styles'), { recursive: true })

  const setHtmlLang = (html, lang) => html.replace(/<html lang="[^"]*"/i, `<html lang="${lang === 'zh' ? 'zh-CN' : 'en'}"`)

  // ---- 首页：英文根路径 + 中文 /zh ----
  for (const lang of LANGS) {
    const m = HOME_META[lang]
    const head = headPrefix + headBlock({
      lang,
      title: m.title,
      description: m.description,
      url: homeUrl(lang),
      alternates: { en: homeUrl('en'), zh: homeUrl('zh') },
      image: 'https://img.meetlucy.shop/pic1.png',
      imageAlt: lang === 'zh' ? 'Lucy 坊 当代水墨山水作品' : 'Meet Lucy — contemporary Chinese ink painting',
      jsonLd: homeJsonLd(lang),
    }) + '\n  ' + headSuffix

    const ns = buildNoscript(lang, {
      title: lang === 'zh' ? 'Lucy 坊 · 当代水墨山水艺术家作品集' : 'Meet Lucy · Contemporary Chinese Ink Artist',
      desc: m.description,
      image: '',
      meta: '',
      url: homeUrl(lang),
    })
    const html = setHtmlLang(assemble(template, head, ns), lang)
    if (lang === 'zh') await writeFile(path.join(DIST, 'zh.html'), html, 'utf8')
    else await writeFile(path.join(DIST, 'index.html'), html, 'utf8')
  }

  // ---- 作品页 ----
  for (const { work } of pages) {
    for (const lang of LANGS) {
      const url = workUrl_(work, lang)
      const head = headPrefix + headBlock({
        lang,
        title: workTitle(work, lang),
        description: workDescription(work, lang),
        url,
        alternates: { en: workUrl_(work, 'en'), zh: workUrl_(work, 'zh') },
        image: work.image || work.cover_image,
        imageAlt: `${work.title_en || ''} ${work.title_zh || ''} — ${lang === 'zh' ? '当代水墨原作 · Lucy 坊' : 'contemporary Chinese ink painting by Lucy'}`.trim(),
        jsonLd: workJsonLd(work, lang),
        type: 'article',
      }) + '\n  ' + headSuffix

      const ns = buildNoscript(lang, {
        title: workName(work, lang),
        desc: workDescription(work, lang),
        image: work.image || work.cover_image,
        meta: [
          work.year,
          work.size,
          lang === 'zh' ? work.material_zh || work.material : work.material_en || work.material,
        ].filter(Boolean).join(' · '),
        url,
      })
      const html = setHtmlLang(assemble(template, head, ns), lang)
      const out = lang === 'zh'
        ? path.join(DIST, 'zh', 'work', `${workSlug(work)}.html`)
        : path.join(DIST, 'work', `${workSlug(work)}.html`)
      await writeFile(out, html, 'utf8')
    }
  }
  console.log(`[seo] 生成 ${pages.length * 2} 个作品页（中英各一份）`)

  // ---- 类目页：/collections 总览 + /collections/<slug> ----
  const collectionIndex = (lang) => {
    const zh = lang === 'zh'
    const items = COLLECTIONS.map((c) => {
      const list = collectionWorks(works, c.slug)
      const links = list
        .map(w => `<li><a href="${esc(SITE_URL + workPath(w, lang))}">${esc(workName(w, lang))}</a></li>`)
        .join('')
      return `<section style="margin:28px 0">
      <h2><a href="${esc(collectionUrl(c.slug, lang))}">${esc(zh ? c.zh : c.en)}</a> — ${list.length}${zh ? ' 幅' : ' works'}</h2>
      <p>${esc(zh ? c.blurbZh : c.blurbEn)}</p>
      <ul>${links}</ul>
    </section>`
    }).join('')
    return `<h1>${esc(collectionsTitle(lang))}</h1>
    <p>${esc(collectionsDescription(lang))}</p>
    ${items}`
  }

  for (const lang of LANGS) {
    const head = headPrefix + headBlock({
      lang,
      title: collectionsTitle(lang),
      description: collectionsDescription(lang),
      url: collectionsUrl(lang),
      alternates: { en: collectionsUrl('en'), zh: collectionsUrl('zh') },
      image: 'https://img.meetlucy.shop/pic1.png',
      imageAlt: lang === 'zh' ? 'Lucy 坊 作品分类' : 'Meet Lucy collections',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: lang === 'zh' ? '作品分类' : 'Collections',
        url: collectionsUrl(lang),
        inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
      },
    }) + '\n  ' + headSuffix

    const ns = `<noscript>
    <article style="max-width:720px;margin:40px auto;padding:0 20px;font-family:system-ui,sans-serif;line-height:1.9;color:#222">
      <p><a href="${SITE_URL}/">${lang === 'zh' ? 'Lucy 坊' : 'Meet Lucy'}</a> / ${lang === 'zh' ? '作品分类' : 'Collections'}</p>
      ${collectionIndex(lang)}
    </article>
  </noscript>`
    const html = setHtmlLang(assemble(template, head, ns), lang)
    const out = lang === 'zh'
      ? path.join(DIST, 'zh', 'collections.html')
      : path.join(DIST, 'collections.html')
    await writeFile(out, html, 'utf8')
  }

  for (const c of COLLECTIONS) {
    const list = collectionWorks(works, c.slug)
    for (const lang of LANGS) {
      const zh = lang === 'zh'
      const url = collectionUrl(c.slug, lang)
      const head = headPrefix + headBlock({
        lang,
        title: collectionTitle(c, lang, list.length),
        description: (zh ? c.blurbZh : c.blurbEn) + (list.length ? (zh ? ` 共 ${list.length} 幅原作。` : ` ${list.length} original works.`) : ''),
        url,
        alternates: { en: collectionUrl(c.slug, 'en'), zh: collectionUrl(c.slug, 'zh') },
        image: list[0] && (list[0].image || list[0].cover_image),
        imageAlt: zh ? `${c.zh} · Lucy 坊` : `${c.en} — Meet Lucy`,
        jsonLd: collectionItemList(c, list, lang),
      }) + '\n  ' + headSuffix

      const links = list
        .map(w => `<li><a href="${esc(SITE_URL + workPath(w, lang))}">${esc(workName(w, lang))}</a>${[w.year, w.size].filter(Boolean).length ? ` · ${esc([w.year, w.size].filter(Boolean).join(' · '))}` : ''}</li>`)
        .join('')
      const ns = `<noscript>
    <article style="max-width:720px;margin:40px auto;padding:0 20px;font-family:system-ui,sans-serif;line-height:1.9;color:#222">
      <p><a href="${SITE_URL}/">${zh ? 'Lucy 坊' : 'Meet Lucy'}</a> / <a href="${collectionsUrl(lang)}">${zh ? '作品分类' : 'Collections'}</a> / ${esc(zh ? c.zh : c.en)}</p>
      <h1>${esc(zh ? c.zh : c.en)}</h1>
      <p>${esc(zh ? c.blurbZh : c.blurbEn)}</p>
      <p>${zh ? `共 ${list.length} 幅原作` : `${list.length} original works`}</p>
      <ul>${links}</ul>
    </article>
  </noscript>`
      const html = setHtmlLang(assemble(template, head, ns), lang)
      const out = zh
        ? path.join(DIST, 'zh', 'collections', `${c.slug}.html`)
        : path.join(DIST, 'collections', `${c.slug}.html`)
      await writeFile(out, html, 'utf8')
    }
  }
  console.log(`[seo] 生成 ${COLLECTIONS.length * 2 + 2} 个类目页`)

  // ---- 风格页：/styles 总览 + /styles/<slug> ----
  const styleIndex = (lang) => {
    const zh = lang === 'zh'
    const items = STYLES.map((s) => {
      const list = styleWorks(works, s.slug)
      const links = list
        .map(w => `<li><a href="${esc(SITE_URL + workPath(w, lang))}">${esc(workName(w, lang))}</a></li>`)
        .join('')
      return `<section style="margin:28px 0">
      <h2><a href="${esc(styleUrl(s.slug, lang))}">${esc(zh ? s.zh : s.en)}</a> — ${list.length}${zh ? ' 幅' : ' works'}</h2>
      <p>${esc(zh ? s.blurbZh : s.blurbEn)}</p>
      <ul>${links}</ul>
    </section>`
    }).join('')
    return `<h1>${esc(stylesTitle(lang))}</h1>
    <p>${esc(stylesDescription(lang))}</p>
    ${items}`
  }

  for (const lang of LANGS) {
    const head = headPrefix + headBlock({
      lang,
      title: stylesTitle(lang),
      description: stylesDescription(lang),
      url: stylesUrl(lang),
      alternates: { en: stylesUrl('en'), zh: stylesUrl('zh') },
      image: 'https://img.meetlucy.shop/pic1.png',
      imageAlt: lang === 'zh' ? 'Lucy 坊 技法分类' : 'Meet Lucy techniques',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: lang === 'zh' ? '技法分类' : 'Techniques',
        url: stylesUrl(lang),
        inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
      },
    }) + '\n  ' + headSuffix

    const ns = `<noscript>
    <article style="max-width:720px;margin:40px auto;padding:0 20px;font-family:system-ui,sans-serif;line-height:1.9;color:#222">
      <p><a href="${SITE_URL}/">${lang === 'zh' ? 'Lucy 坊' : 'Meet Lucy'}</a> / ${lang === 'zh' ? '技法分类' : 'Techniques'}</p>
      ${styleIndex(lang)}
    </article>
  </noscript>`
    const html = setHtmlLang(assemble(template, head, ns), lang)
    const out = lang === 'zh'
      ? path.join(DIST, 'zh', 'styles.html')
      : path.join(DIST, 'styles.html')
    await writeFile(out, html, 'utf8')
  }

  for (const s of STYLES) {
    const list = styleWorks(works, s.slug)
    for (const lang of LANGS) {
      const zh = lang === 'zh'
      const url = styleUrl(s.slug, lang)
      const head = headPrefix + headBlock({
        lang,
        title: styleTitle(s, lang, list.length),
        description: (zh ? s.blurbZh : s.blurbEn) + (list.length ? (zh ? ` 共 ${list.length} 幅原作。` : ` ${list.length} original works.`) : ''),
        url,
        alternates: { en: styleUrl(s.slug, 'en'), zh: styleUrl(s.slug, 'zh') },
        image: list[0] && (list[0].image || list[0].cover_image),
        imageAlt: zh ? `${s.zh} · Lucy 坊` : `${s.en} — Meet Lucy`,
        jsonLd: styleItemList(s, list, lang),
      }) + '\n  ' + headSuffix

      const links = list
        .map(w => `<li><a href="${esc(SITE_URL + workPath(w, lang))}">${esc(workName(w, lang))}</a>${[w.year, w.size].filter(Boolean).length ? ` · ${esc([w.year, w.size].filter(Boolean).join(' · '))}` : ''}</li>`)
        .join('')
      const ns = `<noscript>
    <article style="max-width:720px;margin:40px auto;padding:0 20px;font-family:system-ui,sans-serif;line-height:1.9;color:#222">
      <p><a href="${SITE_URL}/">${zh ? 'Lucy 坊' : 'Meet Lucy'}</a> / <a href="${stylesUrl(lang)}">${zh ? '技法分类' : 'Techniques'}</a> / ${esc(zh ? s.zh : s.en)}</p>
      <h1>${esc(zh ? s.zh : s.en)}</h1>
      <p>${esc(zh ? s.blurbZh : s.blurbEn)}</p>
      <p>${zh ? `共 ${list.length} 幅原作` : `${list.length} original works`}</p>
      <ul>${links}</ul>
    </article>
  </noscript>`
      const html = setHtmlLang(assemble(template, head, ns), lang)
      const out = zh
        ? path.join(DIST, 'zh', 'styles', `${s.slug}.html`)
        : path.join(DIST, 'styles', `${s.slug}.html`)
      await writeFile(out, html, 'utf8')
    }
  }
  console.log(`[seo] 生成 ${STYLES.length * 2 + 2} 个风格页`)

  // ---- sitemap（含 hreflang 注释）----
  const today = new Date().toISOString().slice(0, 10)
  const entries = []
  const pushEntry = (loc, enUrl, zhUrl, priority, images) => {
    entries.push(`  <url>
    <loc>${esc(loc)}</loc>
    <xhtml:link rel="alternate" hreflang="en" href="${esc(enUrl)}" />
    <xhtml:link rel="alternate" hreflang="zh-CN" href="${esc(zhUrl)}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(enUrl)}" />
    <lastmod>${today}</lastmod>
    <changefreq>${priority >= 1 ? 'weekly' : 'monthly'}</changefreq>
    <priority>${priority.toFixed(1)}</priority>${images || ''}
  </url>`)
  }
  pushEntry(homeUrl('en'), homeUrl('en'), homeUrl('zh'), 1)
  pushEntry(homeUrl('zh'), homeUrl('en'), homeUrl('zh'), 1)
  // 类目页
  pushEntry(collectionsUrl('en'), collectionsUrl('en'), collectionsUrl('zh'), 0.9)
  pushEntry(collectionsUrl('zh'), collectionsUrl('en'), collectionsUrl('zh'), 0.9)
  for (const c of COLLECTIONS) {
    const list = collectionWorks(works, c.slug)
    const first = list[0] && String(list[0].image || list[0].cover_image || '').trim()
    const cover = first
      ? `
    <image:image>
      <image:loc>${esc(thumb(first, 1200))}</image:loc>
      <image:title>${esc(c.en)}</image:title>
    </image:image>`
      : ''
    pushEntry(collectionUrl(c.slug, 'en'), collectionUrl(c.slug, 'en'), collectionUrl(c.slug, 'zh'), 0.8, cover)
    pushEntry(collectionUrl(c.slug, 'zh'), collectionUrl(c.slug, 'en'), collectionUrl(c.slug, 'zh'), 0.8)
  }
  // 风格页
  pushEntry(stylesUrl('en'), stylesUrl('en'), stylesUrl('zh'), 0.9)
  pushEntry(stylesUrl('zh'), stylesUrl('en'), stylesUrl('zh'), 0.9)
  for (const s of STYLES) {
    const list = styleWorks(works, s.slug)
    const first = list[0] && String(list[0].image || list[0].cover_image || '').trim()
    const cover = first
      ? `
    <image:image>
      <image:loc>${esc(thumb(first, 1200))}</image:loc>
      <image:title>${esc(s.en)}</image:title>
    </image:image>`
      : ''
    pushEntry(styleUrl(s.slug, 'en'), styleUrl(s.slug, 'en'), styleUrl(s.slug, 'zh'), 0.8, cover)
    pushEntry(styleUrl(s.slug, 'zh'), styleUrl(s.slug, 'en'), styleUrl(s.slug, 'zh'), 0.8)
  }
  for (const { work } of pages) {
    const image = String(work.image || work.cover_image || '').trim()
    const imgXml = image
      ? `
    <image:image>
      <image:loc>${esc(thumb(image, 1200))}</image:loc>
      <image:title>${esc(`${work.title_en || ''} ${work.title_zh || ''}`.trim())}</image:title>
      <image:caption>${esc((work.description_en || work.description_zh || '').slice(0, 150))}</image:caption>
    </image:image>`
      : ''
    // 中英各一条 url 记录，各自都带上完整的 hreflang 注释
    pushEntry(workUrl_(work, 'en'), workUrl_(work, 'en'), workUrl_(work, 'zh'), 0.8, imgXml)
    pushEntry(workUrl_(work, 'zh'), workUrl_(work, 'en'), workUrl_(work, 'zh'), 0.7)
  }
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="https://www.w3.org/1999/xhtml"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join('\n')}
</urlset>
`
  await writeFile(path.join(DIST, 'sitemap.xml'), sitemap, 'utf8')

  await writeFile(path.join(DIST, 'robots.txt'), `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/

Sitemap: ${SITE_URL}/sitemap.xml
`, 'utf8')
  console.log(`[seo] sitemap.xml（${entries.length} 组 URL）/ robots.txt 已生成`)
}

// workPath 已返回站内路径，这里补上域名
function workUrl_(work, lang) {
  return SITE_URL + workPath(work, lang)
}

main().catch((e) => {
  console.warn('[seo] 预渲染失败（不影响部署）：', e.message)
})

void parsePath
void homePath
