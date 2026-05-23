// Render TipTap content (ProseMirror JSON OR raw HTML) to HTML.
// Uploads store HTML directly; saves from the editor store ProseMirror JSON.
// We support both transparently.

type PMNode = {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: PMNode[];
};

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderMarks(text: string, marks: PMNode['marks']): string {
  let out = escapeHtml(text);
  if (!marks) return out;
  for (const m of marks) {
    switch (m.type) {
      case 'bold':
      case 'strong':
        out = `<strong>${out}</strong>`;
        break;
      case 'italic':
      case 'em':
        out = `<em>${out}</em>`;
        break;
      case 'underline':
        out = `<u>${out}</u>`;
        break;
      case 'code':
        out = `<code>${out}</code>`;
        break;
      case 'strike':
        out = `<s>${out}</s>`;
        break;
      case 'link': {
        const href = String(m.attrs?.href ?? '#');
        out = `<a href="${escapeHtml(href)}">${out}</a>`;
        break;
      }
    }
  }
  return out;
}

function alignAttr(node: PMNode): string {
  const a = node.attrs?.textAlign;
  if (typeof a === 'string' && a && a !== 'left') return ` style="text-align: ${a}"`;
  return '';
}

function renderNode(node: PMNode): string {
  switch (node.type) {
    case 'doc':
      return (node.content ?? []).map(renderNode).join('');
    case 'paragraph':
      return `<p${alignAttr(node)}>${(node.content ?? []).map(renderNode).join('')}</p>`;
    case 'heading': {
      const lvl = Math.min(Math.max(Number(node.attrs?.level) || 1, 1), 6);
      return `<h${lvl}${alignAttr(node)}>${(node.content ?? []).map(renderNode).join('')}</h${lvl}>`;
    }
    case 'bulletList':
      return `<ul>${(node.content ?? []).map(renderNode).join('')}</ul>`;
    case 'orderedList':
      return `<ol>${(node.content ?? []).map(renderNode).join('')}</ol>`;
    case 'listItem':
      return `<li>${(node.content ?? []).map(renderNode).join('')}</li>`;
    case 'blockquote':
      return `<blockquote>${(node.content ?? []).map(renderNode).join('')}</blockquote>`;
    case 'codeBlock':
      return `<pre><code>${(node.content ?? []).map(renderNode).join('')}</code></pre>`;
    case 'horizontalRule':
      return '<hr/>';
    case 'hardBreak':
      return '<br/>';
    case 'text':
      return renderMarks(node.text ?? '', node.marks);
    default:
      return (node.content ?? []).map(renderNode).join('');
  }
}

export function proseMirrorToHtml(content: string): string {
  if (!content) return '';
  const trimmed = content.trim();
  if (trimmed.startsWith('<')) return content;
  try {
    const doc = JSON.parse(content) as PMNode;
    return renderNode(doc);
  } catch {
    return `<p>${escapeHtml(content)}</p>`;
  }
}

function collectText(node: PMNode, out: string[]) {
  if (node.type === 'text' && node.text) {
    out.push(node.text);
    return;
  }
  for (const child of node.content ?? []) collectText(child, out);
  // Block boundaries become spaces so paragraphs don't run together
  if (['paragraph', 'heading', 'listItem', 'blockquote', 'codeBlock'].includes(node.type)) {
    out.push(' ');
  }
}

function stripTags(html: string): string {
  return html
    .replace(/<\/(p|h[1-6]|li|blockquote|pre|br)>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractSnippet(content: string, maxLen = 200): string {
  if (!content) return '';
  const trimmed = content.trim();
  let text = '';
  if (trimmed.startsWith('<')) {
    text = stripTags(content);
  } else {
    try {
      const doc = JSON.parse(content) as PMNode;
      const out: string[] = [];
      collectText(doc, out);
      text = out.join('').replace(/\s+/g, ' ').trim();
    } catch {
      text = content;
    }
  }
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen).trimEnd() + '…';
}
