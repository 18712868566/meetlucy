/**
 * 站点统计模块（GA4 / Microsoft Clarity / Vercel Web Analytics）
 *
 * 只改下面 ANALYTICS_CONFIG 里的三行即可启用对应工具；
 * 留空则完全不加载，不影响页面性能。
 *
 * 说明：
 * 1. GTM 容器 GTM-KXM7JGZW 已在 index.html 中加载，这里不再重复加载。
 * 2. 若你打算在 GTM 后台里配 GA4 标签，请把 GA4_ID 留空，
 *    否则同一份数据会被上报两次（gtag 直连 + GTM 里的 GA4）。
 * 3. 也可以在 Vercel 项目环境变量里配 VITE_GA4_ID / VITE_CLARITY_ID，
 *    重新部署后自动生效，无需改代码。
 */

import { inject as injectVercel, track as vercelTrack } from '@vercel/analytics';
import { Analytics as VercelAnalytics } from '@vercel/analytics/react';

// Re-export the Analytics component for use in React components
export { VercelAnalytics };

export const ANALYTICS_CONFIG = {
  GA4_ID: import.meta.env.VITE_GA4_ID || 'G-FLCQ57KYN7',
  CLARITY_ID: import.meta.env.VITE_CLARITY_ID || 'zpry2c0c5v',
  VERCEL_INSIGHTS: true,
  DEBUG: false,
};

let inited = false;
let lastPageKey = '';
let lastPageAt = 0;

const isBrowser = typeof window !== 'undefined';
const isLocal = isBrowser && /^(localhost|127\.0\.0\.1|\[::\])$/.test(window.location.hostname);

function log(...args) {
  if (ANALYTICS_CONFIG.DEBUG) console.info('[analytics]', ...args);
}

function ensureDataLayer() {
  if (!isBrowser) return;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
  }
}

function loadScript(src, attrs = {}) {
  if (!isBrowser) return;
  if (document.querySelector(`script[src="${src}"]`)) return;
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  Object.entries(attrs).forEach(([k, v]) => s.setAttribute(k, v));
  document.head.appendChild(s);
}

function initGA4(id) {
  loadScript(`https://www.googletagmanager.com/gtag/js?id=${id}`);
  window.gtag('js', new Date());
  // 手动控制 page_view，避免 SPA 内路由重复计数
  window.gtag('config', id, { send_page_view: false });
  log('GA4 ready', id);
}

function initClarity(id) {
  if (window.clarity) return;
  (function (c, l, a, r, i, t, y) {
    c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
    t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
    y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
  })(window, document, 'clarity', 'script', id);
  log('Clarity ready', id);
}

function initVercelInsights() {
  // Note: For React apps, prefer using <Analytics /> component in JSX.
  // This inject() method is kept as fallback for non-React contexts.
  // 用官方 @vercel/analytics 包注入，路径由 Vercel 自动分配，
  // 比手写 /_vercel/insights/script.js 更稳（后台开启后可换用专属路径）。
  injectVercel({
    mode: import.meta.env.PROD ? 'production' : 'development',
    debug: ANALYTICS_CONFIG.DEBUG,
  });
  log('Vercel Web Analytics ready (inject method)');
}

export function initAnalytics() {
  if (!isBrowser || inited) return;
  inited = true;
  ensureDataLayer();
  if (isLocal) {
    log('本地环境，仅打日志不上报');
  }
  if (ANALYTICS_CONFIG.GA4_ID && !isLocal) initGA4(ANALYTICS_CONFIG.GA4_ID);
  if (ANALYTICS_CONFIG.CLARITY_ID && !isLocal) initClarity(ANALYTICS_CONFIG.CLARITY_ID);
  if (ANALYTICS_CONFIG.VERCEL_INSIGHTS && !isLocal) initVercelInsights();
}

/**
 * 统一事件出口：同时推给 GTM dataLayer、GA4、Vercel Analytics
 */
export function track(eventName, params = {}) {
  if (!isBrowser || !eventName) return;
  ensureDataLayer();
  window.dataLayer.push({ event: eventName, ...params });
  if (typeof window.gtag === 'function' && ANALYTICS_CONFIG.GA4_ID && !isLocal) {
    window.gtag('event', eventName, params);
  }
  if (ANALYTICS_CONFIG.VERCEL_INSIGHTS && !isLocal) {
    // 注意：Vercel 自定义事件需要 Pro 套餐，Hobby 会被静默忽略，不影响主流程
    try { vercelTrack(eventName, params); } catch (e) { /* noop */ }
  }
  if (isLocal) log(eventName, params);
}

/**
 * SPA 页面浏览：在 hash 路由变化时调用
 */
export function trackPageView(pagePath, pageTitle) {
  if (!isBrowser) return;
  const path = pagePath || '/';
  const title = pageTitle || document.title;
  const key = `${path}||${title}`;
  const now = Date.now();
  if (key === lastPageKey && now - lastPageAt < 1500) return; // 防抖去重
  lastPageKey = key;
  lastPageAt = now;

  const pageLocation = window.location.origin + path;
  ensureDataLayer();
  window.dataLayer.push({
    event: 'page_view',
    page_path: path,
    page_title: title,
    page_location: pageLocation,
  });
  if (typeof window.gtag === 'function' && ANALYTICS_CONFIG.GA4_ID && !isLocal) {
    window.gtag('event', 'page_view', {
      page_path: path,
      page_title: title,
      page_location: pageLocation,
    });
  }
  // Vercel Web Analytics 由官方包在首次加载时自动记一次 pageview，
  // 这里不再重复上报；hash 路由的细分浏览看 GA4 的 page_view。
  if (isLocal) log('page_view', path, title);
}
