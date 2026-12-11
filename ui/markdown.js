import { Marked } from '/vendor/marked.js';
import katex from '/vendor/katex/katex.mjs';
import DOMPurify from '/vendor/dompurify.mjs';

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (character) => entities[character]);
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
    image({ href, text }) {
      const label = escapeHtml(text || href);
      const destination = escapeHtml(href);
      return /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/]+=*$/i.test(href)
        ? `<img src="${destination}" alt="${label}">` : `<a href="${destination}">${label}</a>`;
    },
  },
  extensions: [{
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

export function renderMarkdown(text) {
  const fragment = DOMPurify.sanitize(markdown.parse(text), { RETURN_DOM_FRAGMENT: true });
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
