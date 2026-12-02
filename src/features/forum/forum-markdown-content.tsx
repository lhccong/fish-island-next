import { createElement, type ReactNode } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { ForumImage } from './ForumImage';

export interface ForumHeading {
  id: string;
  label: string;
  level: number;
}

function removeObjectMarkers(body: HTMLElement) {
  const textNodes = body.ownerDocument.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  for (let node = textNodes.nextNode(); node; node = textNodes.nextNode()) {
    if (
      !(node instanceof Text) ||
      !node.data.includes('\uFFFC') ||
      node.parentElement?.closest('pre, code')
    )
      continue;

    // Legacy rich-text paste can leave an object marker on a line without an attachment.
    if (/^\s*\uFFFC[\s\uFFFC]*$/.test(node.data)) {
      node.data = '';
      const previous = node.previousSibling;
      if (
        (!previous || previous.nodeName === 'BR' || previous.nodeValue === '') &&
        node.nextSibling?.nodeName === 'BR'
      ) {
        node.nextSibling.remove();
      }
    } else {
      node.data = node.data.replaceAll('\uFFFC', '');
    }
  }
}

function renderNode(node: Node, key: number): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    if (!node.textContent?.trim() && node.parentElement?.matches('table, thead, tbody, tr'))
      return null;
    return node.textContent;
  }
  if (!(node instanceof HTMLElement)) return null;
  const tag = node.tagName.toLowerCase();
  if (tag === 'img') {
    const src = node.getAttribute('src') || '';
    return /^https?:\/\//i.test(src) ? (
      <ForumImage key={key} src={src} alt={node.getAttribute('alt') || ''} />
    ) : null;
  }
  if (tag === 'input') return <span key={key}>{node.hasAttribute('checked') ? '☑' : '☐'} </span>;
  const props: Record<string, unknown> = { key };
  if (node.id && /^h[1-6]$/.test(tag)) {
    props.id = node.id;
    props.tabIndex = -1;
  }
  if (tag === 'a') {
    const href = node.getAttribute('href') || '';
    if (/^https?:\/\//i.test(href)) {
      props.href = href;
      props.target = '_blank';
      props.rel = 'noopener noreferrer';
    }
  }
  return createElement(
    tag === 'p' && node.querySelector('img') ? 'div' : tag,
    props,
    ...(tag === 'br' || tag === 'hr' ? [] : Array.from(node.childNodes, renderNode)),
  );
}
export function parseForumMarkdown(content: string, includeOutline = false) {
  const html = DOMPurify.sanitize(
    marked.parse(
      content.replace(
        /\[img\](https?:\/\/[^\s<>]+?)\[\/img\]/gi,
        (_match, url: string) => `<img src="${url.replaceAll('"', '&quot;')}" alt="评论图片">`,
      ),
      { async: false, gfm: true, breaks: true },
    ),
    {
      ALLOWED_TAGS: [
        'p',
        'br',
        'hr',
        'h1',
        'h2',
        'h3',
        'h4',
        'h5',
        'h6',
        'strong',
        'em',
        'del',
        'a',
        'img',
        'ul',
        'ol',
        'li',
        'blockquote',
        'pre',
        'code',
        'table',
        'thead',
        'tbody',
        'tr',
        'th',
        'td',
        'input',
        'div',
        'span',
      ],
      ALLOWED_ATTR: ['href', 'src', 'alt', 'type', 'checked'],
    },
  );
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  if (html.includes('\uFFFC')) removeObjectMarkers(body);
  if (
    !body.textContent?.trim() &&
    !body.querySelector('img[src^="http://" i], img[src^="https://" i], hr, input')
  )
    return { nodes: null, headings: [] };
  const headings = includeOutline
    ? Array.from(body.querySelectorAll('h1, h2, h3, h4, h5, h6')).flatMap((heading, index) => {
        const label = heading.textContent?.trim();
        if (!label) return [];
        const id = 'post-heading-' + (index + 1);
        heading.id = id;
        return [{ id, label, level: Number(heading.tagName.slice(1)) }];
      })
    : [];
  return { nodes: Array.from(body.childNodes, renderNode), headings };
}
