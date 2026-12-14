import { Marked } from '/vendor/marked.js';
import katex from '/vendor/katex/katex.mjs';
import DOMPurify from '/vendor/dompurify.mjs';

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (character) => entities[character]);
const visualizationStart = '\uE200visualize\uE202';
const visualizationEnd = '\uE201';
const absolutePath = /^(?:[a-z]:[/\\]|\/(?![/\\]))/i;

function folderDestination(href) {
  let location = href;
  if (/^file:/i.test(location)) {
    const url = URL.parse(location);
    if (!url || url.host || url.search || url.hash) return;
    location = url.pathname.replace(/^\/(?=[a-z]:\/)/i, '');
  }
  try { location = decodeURIComponent(location); } catch { return; }
  if (!location || location.startsWith('#') || /[\u0000-\u001f]/.test(location)) return;
  location = location.replaceAll('\\', '/');
  if (location.startsWith('//') || (!absolutePath.test(location) && /^[a-z][a-z\d+.-]*:/i.test(location))) return;
  return location;
}
const displayRules = [/^\$\$([\s\S]*?)\$\$/, /^\\\[([\s\S]*?)\\\]/];
const inlineRules = [
  /^\\{1,2}\(([^\n]*?)\\{1,2}\)/,
  /^\((\\[a-z][^\n]*?)\\{1,2}\)/i,
  /^\$(?![$\s])((?:\\[^\n]|[^\\$\n])+?)\$(?![\d$])/,
];

function readMath(source, rules) {
  if (!['$', '\\', '('].includes(source[0])) return;
  const text = source.slice(0, 8192);
  for (const pattern of rules) {
    const match = pattern.exec(text);
    if (match?.[1].trim()) return { raw: match[0], text: match[1].trim() };
  }
}

function renderMath({ raw, text, displayMode }) {
  try {
    return katex.renderToString(text, { displayMode, trust: false, strict: 'ignore', maxExpand: 500, maxSize: 30 });
  } catch {
    return escapeHtml(raw);
  }
}

const markdown = new Marked({ gfm: true, breaks: true }, {
  renderer: {
    html: ({ raw }) => escapeHtml(raw),
    link({ href, tokens }) {
      const folder = folderDestination(href);
      if (!folder) return false;
      return `<span data-folder-path="${escapeHtml(folder)}">${this.parser.parseInline(tokens)}</span>`;
    },
    codespan({ text }) {
      const folder = absolutePath.test(text) && folderDestination(text);
      if (!folder) return false;
      return `<span data-folder-path="${escapeHtml(folder)}"><code>${escapeHtml(text)}</code></span>`;
    },
    image({ href, text }) {
      const label = escapeHtml(text || href);
      const destination = escapeHtml(href);
      return /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/]+=*$/i.test(href)
        ? `<img src="${destination}" alt="${label}">` : `<a href="${destination}">${label}</a>`;
    },
  },
  extensions: [{
    name: 'visualization',
    level: 'inline',
    start(source) { return source.indexOf(visualizationStart); },
    tokenizer(source) {
      if (!source.startsWith(visualizationStart)) return;
      const end = source.slice(0, 8192).indexOf(visualizationEnd, visualizationStart.length);
      if (end < 0) return;
      let path;
      try { ({ path } = JSON.parse(source.slice(visualizationStart.length, end))); }
      catch { return; }
      if (typeof path !== 'string' || !/\.html?$/i.test(path) || /[\u0000-\u001f]/.test(path)) return;
      return { type: 'visualization', raw: source.slice(0, end + visualizationEnd.length), path };
    },
    renderer({ path }) { return `<span data-visualization-path="${escapeHtml(path)}"></span>`; },
  }, {
    name: 'displayMath',
    level: 'block',
    start(source) {
      const next = /(?:^|\n) {0,3}(?:\$\$|\\\[)/.exec(source);
      if (next) return next.index + Number(next[0].startsWith('\n'));
    },
    tokenizer(source) {
      const indent = /^ {0,3}/.exec(source)[0];
      const math = readMath(source.slice(indent.length), displayRules);
      if (!math) return;
      const end = /^[ \t]*(?:\n|$)/.exec(source.slice(indent.length + math.raw.length));
      if (end) return { ...math, type: 'displayMath', raw: indent + math.raw + end[0], displayMode: true };
    },
    renderer: renderMath,
  }, {
    name: 'inlineMath',
    level: 'inline',
    start(source) { return source.search(/\\[([]|\$|\(\\[a-z]/i); },
    tokenizer(source) {
      const display = readMath(source, displayRules);
      const math = display || readMath(source, inlineRules);
      if (math) return { ...math, type: 'inlineMath', displayMode: !!display };
    },
    renderer: renderMath,
  }],
});

export function renderMarkdown(text, visualization, openFolder) {
  const fragment = DOMPurify.sanitize(markdown.parse(text), { RETURN_DOM_FRAGMENT: true });
  for (const placeholder of fragment.querySelectorAll('[data-folder-path]')) {
    if (!openFolder) {
      placeholder.replaceWith(...placeholder.childNodes);
      continue;
    }
    const folder = placeholder.dataset.folderPath;
    const link = document.createElement('button');
    link.type = 'button';
    link.className = 'message-folder-link';
    link.title = folder;
    link.append(...placeholder.childNodes);
    link.addEventListener('click', () => openFolder(folder));
    placeholder.replaceWith(link);
  }
  for (const placeholder of fragment.querySelectorAll('[data-visualization-path]')) {
    const path = placeholder.dataset.visualizationPath;
    const name = path.split(/[/\\]/).at(-1);
    placeholder.replaceWith(visualization?.(path, name) ?? document.createTextNode(name));
  }
  for (const link of fragment.querySelectorAll('a')) {
    const href = link.getAttribute('href');
    const url = href && URL.parse(href);
    if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
      link.replaceWith(...link.childNodes);
      continue;
    }
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  return fragment;
}
