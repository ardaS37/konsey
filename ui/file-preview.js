import DOMPurify from '/vendor/dompurify.mjs';
import { t } from './i18n.js';
import { renderMarkdown } from './markdown.js';

export function previewFormat(file) {
  const extension = file?.split('.').pop().toLowerCase();
  if (extension === 'md' || extension === 'markdown') return 'markdown';
  if (extension === 'html' || extension === 'htm') return 'html';
  if (extension === 'xml') return 'xml';
}

function renderXml(source) {
  const xml = new DOMParser().parseFromString(source, 'application/xml');
  const container = document.createElement('div');
  container.className = 'xml-preview';
  if (xml.documentElement?.localName === 'parsererror' &&
      xml.documentElement.namespaceURI === 'http://www.mozilla.org/newlayout/xml/parsererror.xml') {
    const error = document.createElement('p');
    error.textContent = t('XML ayrıştırılamadı.');
    const detail = document.createElement('pre');
    detail.textContent = xml.documentElement.textContent;
    container.append(error, detail);
    return container;
  }
  const serializer = new XMLSerializer();
  function append(parent, node, depth) {
    if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) return;
    if (node.nodeType !== Node.ELEMENT_NODE || !node.children.length || depth >= 40) {
      const line = document.createElement('div');
      line.textContent = serializer.serializeToString(node);
      parent.append(line);
      return;
    }
    const group = document.createElement('details');
    group.open = depth < 2;
    const label = document.createElement('summary');
    const attributes = Array.from(node.attributes, ({ name, value }) => ` ${name}="${value}"`).join('');
    label.textContent = `<${node.nodeName}${attributes}>`;
    group.append(label);
    for (const child of node.childNodes) append(group, child, depth + 1);
    parent.append(group);
  }
  for (const node of xml.childNodes) append(container, node, 0);
  return container;
}

export function renderFilePreview(format, source) {
  if (format === 'html') {
    const frame = document.createElement('iframe');
    frame.className = 'html-file-preview';
    frame.title = t('HTML dosya önizlemesi');
    frame.setAttribute('sandbox', '');
    const html = DOMPurify.sanitize(source, {
      WHOLE_DOCUMENT: true,
      FORBID_TAGS: ['base', 'embed', 'form', 'iframe', 'link', 'meta', 'object', 'script'],
      FORBID_ATTR: ['href', 'xlink:href', 'ping'],
    });
    frame.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">${html}`;
    return frame;
  }
  if (format === 'xml') return renderXml(source);
  const article = document.createElement('article');
  article.className = 'markdown-file-preview message-markdown';
  article.append(renderMarkdown(source));
  return article;
}
