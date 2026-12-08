/**
 * 图片 URL 优化工具
 *
 * 站内作品原图是 8–13MB 的 PNG（2480×4320），直接塞进列表页非常慢。
 * 阿里云 OSS 支持实时处理（x-oss-process），不用重新上传任何文件，
 * 只要在 URL 后面加参数就能拿到缩略图 / WebP：
 *
 *   ?x-oss-process=image/resize,w_800/format,webp/quality,q_82
 *
 * 实测同一张图：原图 11.9MB → 宽 1200 WebP 176KB → 宽 600 WebP 43KB。
 */

const CDN_HOST = 'img.meetlucy.shop';

const OSS_HOSTS = new Set([
  'lucy-images.oss-cn-hongkong.aliyuncs.com',
  'lucy-images.oss-cn-hongkong-internal.aliyuncs.com',
  'lucy-images.oss-accelerate.aliyuncs.com',
  CDN_HOST,
]);

/** 把 OSS 原始域名统一换成 CDN 域名（与 App.jsx 里的 normalizeImageUrl 一致） */
export function toCdn(input) {
  if (!input || typeof input !== 'string') return input;
  let url;
  try {
    url = new URL(input);
  } catch {
    return input;
  }
  if (!OSS_HOSTS.has(url.hostname)) return input.split('#')[0];
  url.hostname = CDN_HOST;
  url.protocol = 'https:';
  url.search = '';
  url.hash = '';
  return url.toString();
}

/**
 * 生成带处理参数的图片地址
 * @param {string} input 原始地址
 * @param {{w?:number, q?:number, format?:string}} opts
 */
export function imgUrl(input, opts = {}) {
  const { w, q = 82, format = 'webp' } = opts;
  const base = toCdn(input);
  if (!base) return base;

  let url;
  try {
    url = new URL(base);
  } catch {
    return base;
  }
  // 只处理自家 CDN 上的图，外链（unsplash 等）原样返回
  if (url.hostname !== CDN_HOST) return base;
  if (/\.svg$/i.test(url.pathname)) return base;

  const ops = [];
  if (w) ops.push(`resize,w_${Math.round(w)}`);
  if (format) ops.push(`format,${format}`);
  if (q) ops.push(`quality,q_${q}`);
  if (!ops.length) return base;

  url.search = `?x-oss-process=image/${ops.join('/')}`;
  return url.toString();
}

/**
 * 生成 srcSet 字符串
 * @param {string} input 原始地址
 * @param {number[]} widths 需要的宽度列表
 */
export function imgSet(input, widths = [], opts = {}) {
  return widths
    .map((w) => `${imgUrl(input, { ...opts, w })} ${w}w`)
    .join(', ');
}
