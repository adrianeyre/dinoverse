import { describe, expect, it } from 'vitest';
import { hasExternalLinks, renderDocument } from './document';

const render = (source: string, externalLinks = true) =>
  renderDocument(source, { newTabHint: ' (opens in a new tab)', externalLinks });

describe("the footer's documents (ADR 0006)", () => {
  it('drops the title, which the dialog shows, and puts headings under the dialog’s h2', () => {
    expect(render('# Privacy Policy\n\n## Who we are\n\nText.\n\n### More')).toBe(
      '<h3>Who we are</h3>\n<p>Text.</p>\n<h4>More</h4>',
    );
  });

  it("keeps a release's heading even when it comes first", () => {
    expect(render('## [0.2.0] - 2026-12-14\n\n### Added')).toBe(
      '<h3>[0.2.0] - 2026-12-14</h3>\n<h4>Added</h4>',
    );
  });

  it('escapes every piece of text, so the HTML is safe to insert', () => {
    const html = render('## <script>alert(1)</script>\n\n<img src=x onerror=alert(1)> & "q"');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&amp; &quot;q&quot;');
  });

  it('opens web links in a new tab, saying so to screen readers, and refuses unsafe addresses', () => {
    expect(render('[GitHub](https://github.com/x)')).toBe(
      '<p><a href="https://github.com/x" target="_blank" rel="noopener noreferrer">GitHub<span class="visually-hidden"> (opens in a new tab)</span></a></p>',
    );
    expect(render('[x](javascript:alert(1))')).not.toContain('<a');
    expect(render('[x](data:text/html,hi)')).not.toContain('<a');
    expect(render('[x](//evil.test)')).not.toContain('<a');
  });

  it('shows links to other websites as plain text until the Parent gate is passed (ADR 0004)', () => {
    expect(render('See [GitHub](https://github.com/x) or [Credits](#/credits).', false)).toBe(
      '<p>See GitHub or <a href="#/credits">Credits</a>.</p>',
    );
    expect(hasExternalLinks('[GitHub](https://github.com/x)')).toBe(true);
    expect(hasExternalLinks('[Credits](#/credits) and https://plain.test')).toBe(false);
  });

  it('formats bold, italics and code, leaving code untouched', () => {
    expect(render('**bold** _it_ `a **b** <c>`')).toBe(
      '<p><strong>bold</strong> <em>it</em> <code>a **b** &lt;c&gt;</code></p>',
    );
  });

  it('renders lists and tables with header cells', () => {
    expect(render('- one\n- two\n\n1. first')).toBe(
      '<ul><li>one</li><li>two</li></ul>\n<ol><li>first</li></ol>',
    );
    const table = render('| Name | Type |\n| --- | --- |\n| `dinoverse` | Local storage |');
    expect(table).toContain('<th scope="col">Name</th>');
    expect(table).toContain('<th scope="row"><code>dinoverse</code></th>');
    expect(table).toContain('<td>Local storage</td>');
    expect(table).toContain('class="table-scroll" tabindex="0"');
  });
});
