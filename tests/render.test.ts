import { describe, it, expect } from 'vitest';
import { proseMirrorToHtml } from '../src/lib/render';

describe('proseMirrorToHtml', () => {
  it('passes through raw HTML unchanged (uploaded content)', () => {
    const html = '<p>hello <strong>world</strong></p>';
    expect(proseMirrorToHtml(html)).toBe(html);
  });

  it('renders an empty doc safely', () => {
    expect(proseMirrorToHtml('')).toBe('');
  });

  it('renders headings with the correct level', () => {
    const json = JSON.stringify({
      type: 'doc',
      content: [{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Hi' }] }],
    });
    expect(proseMirrorToHtml(json)).toBe('<h2>Hi</h2>');
  });

  it('renders bold, italic, and underline marks', () => {
    const json = JSON.stringify({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', marks: [{ type: 'bold' }], text: 'B' },
            { type: 'text', text: ' ' },
            { type: 'text', marks: [{ type: 'italic' }], text: 'I' },
            { type: 'text', text: ' ' },
            { type: 'text', marks: [{ type: 'underline' }], text: 'U' },
          ],
        },
      ],
    });
    expect(proseMirrorToHtml(json)).toBe('<p><strong>B</strong> <em>I</em> <u>U</u></p>');
  });

  it('renders bullet and ordered lists', () => {
    const json = JSON.stringify({
      type: 'doc',
      content: [
        {
          type: 'bulletList',
          content: [
            { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }] },
            { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'b' }] }] },
          ],
        },
        {
          type: 'orderedList',
          content: [
            { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: '1' }] }] },
          ],
        },
      ],
    });
    expect(proseMirrorToHtml(json)).toBe(
      '<ul><li><p>a</p></li><li><p>b</p></li></ul><ol><li><p>1</p></li></ol>',
    );
  });

  it('escapes HTML in text nodes to prevent injection', () => {
    const json = JSON.stringify({
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: '<script>alert(1)</script>' }] }],
    });
    expect(proseMirrorToHtml(json)).toBe('<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
  });

  it('falls back to a paragraph for invalid JSON', () => {
    expect(proseMirrorToHtml('not json {{')).toBe('<p>not json {{</p>');
  });

  it('clamps invalid heading levels into 1..6', () => {
    const json = JSON.stringify({
      type: 'doc',
      content: [{ type: 'heading', attrs: { level: 99 }, content: [{ type: 'text', text: 'x' }] }],
    });
    expect(proseMirrorToHtml(json)).toBe('<h6>x</h6>');
  });
});
