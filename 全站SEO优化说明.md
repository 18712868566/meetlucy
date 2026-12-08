# 全站 Google SEO 优化说明

更新日期：2026-12-08
仓库：`18712868566/meetlucy`（Vercel 自动部署）
涉及文件：`index.html`、`src/seo.js`（新增）、`src/App.jsx`、`scripts/prerender.mjs`（新增）、`vercel.json`（新增）

## 一、原来的问题

| 问题 | 影响 |
| --- | --- |
| 作品详情用 `#/work/xxx` 哈希路由 | 所有作品在 Google 眼里是同一个网址 `/`，一幅画都进不了索引 |
| 全站只有一个 `<title>` 和描述 | 搜索结果里每幅画长得一模一样，点击率上不去 |
| 没有 sitemap.xml、robots.txt（都 404） | Google 不知道站里有 57 幅作品，只能靠外链慢慢发现 |
| 作品卡片是 `div onClick` | 页面里没有一个真正指向作品的 `<a>`，爬虫跟不进去 |
| 图片 alt 是 `Artwork`、`title_en` | 图片搜索（Google Images 对画家极重要）几乎拿不到流量 |
| 首页有两个 `<h1>` | 结构信号混乱 |

## 二、改成了什么

### 0. 中英双语独立网址（2026-12-08 追加）

原来中英文是同一个网址、靠页面上的按钮切换。Google 只会把其中一种语言的内容当成这个页面的内容，另一种等于不存在。

现在拆成两套并列网址，语言由 URL 决定：

| 内容 | 英文（默认，x-default） | 中文 |
| --- | --- | --- |
| 首页 | `/` | `/zh` |
| 作品页 | `/work/<slug>` | `/zh/work/<slug>` |

- 语言按钮不再只切文案，而是**同时换掉 URL**（`history.replaceState`，不刷新页面），浏览器后退也能正确退回上一种语言
- 每个页面 `<head>` 里带三条 `hreflang`：`en` / `zh-CN` / `x-default`
- `<html lang>` 跟着语言走
- 站内锚点也跟着带前缀：中文页导航是 `/zh#works`，不会把用户甩回英文首页
- 双语页面在构建时各生成一份预渲染 HTML，标题、描述、JSON-LD 都是各自语言写的
- sitemap 里两种语言都单独列一条 URL，并互相标注 `xhtml:link` 替代关系（现共 130 条，含类目页与风格页）

### 0.5. 类目页（2026-12-08 追加）

作品页解决了「一幅画能不能被搜到」，类目页解决「一整个题材能不能被搜到」——买家真正的搜索词往往不是画名，而是 `chinese ink landscape painting`、`crane and pine painting` 这种题材词。

| 页面 | 英文（x-default） | 中文 |
| --- | --- | --- |
| 全部分类总览 | `/collections` | `/zh/collections` |
| 山水楼阁（38 幅） | `/collections/landscape` | `/zh/collections/landscape` |
| 花鸟翎毛（18 幅） | `/collections/birds-and-flowers` | `/zh/collections/birds-and-flowers` |
| 人物雅集（1 幅） | `/collections/figures` | `/zh/collections/figures` |

- 每个类目页在构建时预渲染独立 HTML：专属 `<title>`、描述、canonical、3 条 hreflang、`CollectionPage` + `ItemList` 结构化数据（列出该类全部作品）
- `<noscript>` 里给爬虫一份完整文字目录：所有作品名 + 链接，确保不执行 JS 也能爬全
- 站内内链：顶部导航加「Collections／作品分类」，首页作品区加「按题材浏览全部分类」，**每幅作品详情页加「所属分类」回链**——57 幅作品 → 3 个类目页 → 全部作品，形成完整的抓取通路
- sitemap 增加 8 条类目 URL（总数 116 → 124），类目页优先级 0.9 / 0.8
- 分类规则写在 `src/seo.js` 的 `classifyWork()`：先看人物关键词（雅集/高士/仕女），再看花鸟关键词（鹤/牡丹/芙蓉/莲/荷/菊/梅/竹/燕/禽/羽/枝/花/叶等），带「幽居/山居/溪/山/瀑/峰/云/楼阁/亭」的山居题材优先归山水，其余默认山水

> ⚠️ 数据库里 57 条的 `category` 字段全是 `shanshui`、标签全是「青绿山水」，与实际题材不符。目前靠上面这套关键词规则在前端/构建期分类，改关键词表即可调整。**建议后续在后台把这 57 条的 category 按真实题材改成 landscape / birds-and-flowers / figures**，之后可把 `classifyWork()` 改成优先读数据库字段。

### 0.6. 技法分类修正 + 风格页（2026-12-09 追加）

数据库里 57 条作品的 `category` 原本全是 `shanshui`、标签全是「青绿山水 / Shanshui」，与实际题材、技法都不符。2026-12-09 按逐幅核对的结果写回，并顺带把「青绿山水」这个不准确的名字改成「青绿·工笔」（36 幅里有 18 幅是工笔花鸟，挂在「山水」名下会误导买家）：

| 分类 | slug | 中文标签 | 英文标签 | 数量 |
| --- | --- | --- | --- | --- |
| 青绿·工笔 | `gongbi` | 青绿·工笔 | Blue-Green & Gongbi | 36 |
| 水墨写意 | `xieyi` | 水墨写意 | Ink Wash & Xieyi | 19 |
| 当代国潮 | `guochao` | 当代国潮 | Contemporary Guochao | 2 |

- 首页三个筛选按钮现在真正生效（原先前端按 `shanshui/xiyi/modern` 过滤，数据却全是同一个值，点了等于没点）
- 作品卡片右上角的分类角标、详情页的分类标签，也随之变成准确值
- 新增技法落地页（`/styles` 与 `/styles/<slug>`，中英各一份，共 6 个）：

| 页面 | 英文 | 中文 | 作品数 |
| --- | --- | --- | --- |
| 技法总览 | `/styles` | `/zh/styles` | 55 |
| 青绿·工笔 | `/styles/gongbi` | `/zh/styles/gongbi` | 36 |
| 水墨写意 | `/styles/xieyi` | `/zh/styles/xieyi` | 19 |

- 「当代国潮」只有 2 幅，暂不单独开页（内容太薄的分类页会拖累站点质量），只在导航与筛选里保留；等积累到 8 幅以上再开
- 题材页（`/collections`）与技法页（`/styles`）互相交叉链接，形成「题材 × 技法」的二维内链网络
- sitemap 从 124 条增到 130 条

> 两套分类的分工：`/collections` 承接**题材**搜索（crane painting、lotus ink painting），`/styles` 承接**技法**搜索（blue-green landscape painting、gongbi、ink wash / sumi-e）。两者不冲突，是同一批作品的两种入口。

### 1. 作品页改成真实网址

`https://www.meetlucy.shop/#/work/ever-flowing-prosperous-waters`
→ `https://www.meetlucy.shop/work/ever-flowing-prosperous-waters`

用 History API + `popstate` 实现，前进后退正常，旧 hash 链接会自动 301 到新地址（`src/App.jsx` 里的 `hashRoute.legacy` 分支），老分享链接不会失效。

作品卡片、详情按钮都换成了真正的 `<a href>`，中键新开、爬虫抓取都正常。

### 2. 每幅作品在构建时预渲染成独立 HTML

`npm run build` 会跑 `scripts/prerender.mjs`：从 Supabase 拉全部作品，为每幅生成 `dist/work/<slug>.html`，里面的 `<head>` 是这幅作品专属的：

- `<title>`：《松林古刹》Ancient Temple in the Pine Grove · 当代水墨原作 | Lucy 坊 Meet Lucy
- `<meta name="description">`：中英双语描述，超过 300 字自动截断
- `<link rel="canonical">`：指向自己的网址
- `og:*` / `twitter:*`：分享图自动走 OSS 转 1200 宽 jpg，微信/推特/脸书抓图不再是大 PNG
- `application/ld+json`：`VisualArtwork` + `BreadcrumbList`（有价格时附带 `Offer`）
- `<noscript>`：不执行 JS 的爬虫也能读到标题、图和描述

页面本体仍是 SPA，浏览器加载后 React 接管；这样既保住了交互，又让原始 HTML 里就有真内容。

### 3. 运行时 meta 也跟着路由变

新增 `src/seo.js`，由它独占管理 `title / description / canonical / og / JSON-LD`。**原来 App.jsx 里那套旧的 meta 逻辑已删除**——两套逻辑同时跑会互相覆盖，标题会抖。

> 这一条是踩过的坑：上线后先出现「标题被旧逻辑改回 `XXX · 2026 · 62cmX160cm · $150`」，删掉旧 effect 才干净。

### 4. sitemap 与 robots

- `https://www.meetlucy.shop/sitemap.xml`：58 个 URL（首页 + 57 幅作品），每幅带 `<image:image>` 图片 sitemap，方便 Google 图片搜索收录
- `https://www.meetlucy.shop/robots.txt`：允许全站，屏蔽 `/admin`，声明 sitemap

两者都是构建时生成，新增作品后重新部署就自动更新，不用手改。

### 5. 其他

- 首页两个 `<h1>` 合并成一个
- 图片 alt 改成「作品名 + 材质 + 年份 + Lucy 坊」，`width/height` 补上防抖动
- `<head>` 加 `preconnect` 到 `img.meetlucy.shop`，首图握手提前
- `vercel.json`：`/assets/*` 强缓存一年、`cleanUrls`、安全响应头
- 语言切换、图片灯箱等交互没动

## 三、上线验证结果

| 检查项 | 结果 |
| --- | --- |
| `/work/ancient-temple-in-the-pine-grove` | 200，标题《松林古刹》专属，canonical 正确 |
| 随机抽 3 个 sitemap URL | 全部 200，标题各自独立 |
| 首页 | 200，单 h1，1 段 JSON-LD，作品链接为 `/work/*` |
| 站内点作品 | URL 变为 `/work/...`，标题同步更新 |
| 浏览器后退 | 回到 `/`，标题恢复首页 |
| 旧链接 `/#/work/xxx` | 自动重定向到 `/work/xxx` |
| 不存在的 slug | 404（真 404，不是 200 软 404） |
| `robots.txt` / `sitemap.xml` | 200 |
| 分享图（og:image） | `image/jpeg`，1200 宽，走 OSS 实时处理 |

## 四、接下来要你自己做的（我这边做不了）

1. **Google Search Console**：`search.google.com/search-console` → 添加 `www.meetlucy.shop`（Vercel 域名直接选「域名验证」，加一条 TXT 记录）→ 「站点地图」里提交 `https://www.meetlucy.shop/sitemap.xml`
2. **请求编入索引**：在「网址检查」里贴 3–5 个主打作品的 URL，点「请求编入索引」，比等自然抓取快很多（每天有配额，别一次贴 57 个）
3. **Bing Webmaster Tools**：`bing.com/webmasters` 可以一键从 GSC 导入，顺手做掉
4. **别忘 GA4 关联**：GSC 和 GA4 可以在 GA4 后台「产品链接」里互相关联，之后能在 GA4 里看到自然搜索落地页

## 五、还可以继续做（按性价比排序）

1. **补齐作品的 `seo_slug_en`**——目前 57 幅里有 25 幅靠英文标题自动生成 slug，个别标题含特殊连字符（`Ever‑Flowing` 里的 U+2011），建议在后台手动填一遍更干净的
2. **分类修正**——57 幅全都挂在 `青绿山水 / shanshui` 下，花鸟题材（富贵双鹤、春枝榴韵）也在这个类目里；类目页是很好的长尾流量入口，值得拆开
3. **每幅作品加「相关作品」内链**——站内链接权重传递，停留时间也更好
4. **外链**：Pinterest / Instagram bio / 艺术类目录站（Saatchi、Artsy 之类）留官网链接，这是排名最硬的信号
