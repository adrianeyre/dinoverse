/**
 * Renders the footer's documents (the policies, the design credit and CHANGELOG.md) from Markdown
 * to HTML (ADR 0006). Every piece of text is escaped and only a fixed set of tags is emitted, so
 * the result is safe to insert. It covers what those documents use: headings, paragraphs, bullet
 * and numbered lists, tables, rules, links, bold, italics and code.
 *
 * Headings move down a level, under the dialog's own `<h2>`: `#` and `##` become `<h3>`, `###`
 * `<h4>`, and so on. A leading `# Title` is dropped, since the dialog already shows it (but never
 * a release's `# [2.0.0]`).
 */
export interface DocumentOptions {
  /** Read after each link's text by screen readers, such as " (opens in a new tab)". */
  readonly newTabHint: string;
  /**
   * Links to other websites are only for grown-ups (ADR 0004): until the Parent gate is passed
   * they are shown as plain text.
   */
  readonly externalLinks: boolean;
}

/** True when the Markdown links to another website. */
export function hasExternalLinks(source: string): boolean {
  return /\[[^\]]+\]\(https?:\/\/[^)\s]+\)/i.test(source);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Only web, mail and same-site addresses; anything else is shown as text. */
function safeHref(url: string): string | null {
  const trimmed = url.trim();
  if (/^(https?:|mailto:)/i.test(trimmed) || /^\/(?!\/)/.test(trimmed) || /^#/.test(trimmed))
    return trimmed;
  return null;
}

function inline(text: string, options: DocumentOptions): string {
  // Code spans first, so nothing inside them is formatted.
  const codes: string[] = [];
  let out = text.replace(/`([^`]+)`/g, (_, code: string) => {
    codes.push(`<code>${escapeHtml(code)}</code>`);
    return `\uE000${codes.length - 1}\uE000`;
  });
  const links: string[] = [];
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (whole, label: string, url: string) => {
    const href = safeHref(url);
    if (href === null) return whole;
    const external = /^(https?:)?\/\//i.test(href);
    if (external && !options.externalLinks) {
      links.push(formatting(escapeHtml(label)));
      return `\uE001${links.length - 1}\uE001`;
    }
    const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : '';
    const hint = external
      ? `<span class="visually-hidden">${escapeHtml(options.newTabHint)}</span>`
      : '';
    links.push(`<a href="${escapeHtml(href)}"${attrs}>${formatting(escapeHtml(label))}${hint}</a>`);
    return `\uE001${links.length - 1}\uE001`;
  });
  out = formatting(escapeHtml(out));
  return out
    .replace(/\uE001(\d+)\uE001/g, (_, i: string) => links[Number(i)]!)
    .replace(/\uE000(\d+)\uE000/g, (_, i: string) => codes[Number(i)]!);
}

function formatting(escaped: string): string {
  return escaped
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])_(.+?)_(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
    .replace(/(^|[\s(])\*(?!\s)(.+?)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
}

function tableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

export function renderDocument(source: string, options: DocumentOptions): string {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  // The dialog shows the document's title.
  const first = lines.findIndex((l) => l.trim() !== '');
  if (first !== -1 && /^#\s+(?!\[?v?\d)/.test(lines[first]!)) lines.splice(0, first + 1);

  const out: string[] = [];
  let paragraph: string[] = [];
  let list: { tag: 'ul' | 'ol'; items: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraph.length > 0) out.push(`<p>${inline(paragraph.join(' '), options)}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (list) {
      out.push(
        `<${list.tag}>${list.items.map((i) => `<li>${inline(i, options)}</li>`).join('')}</${list.tag}>`,
      );
    }
    list = null;
  };
  const flush = () => {
    flushParagraph();
    flushList();
  };

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!;
    const heading = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    const bullet = /^\s*[-*+]\s+(.+)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.+)$/.exec(line);
    if (line.trim() === '') {
      flush();
    } else if (heading) {
      flush();
      const level = Math.min(6, Math.max(3, heading[1]!.length + 1));
      out.push(`<h${level}>${inline(heading[2]!, options)}</h${level}>`);
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flush();
      out.push('<hr />');
    } else if (/^\s*\|/.test(line) && /^\s*\|?\s*:?-{3,}/.test(lines[index + 1] ?? '')) {
      flush();
      const head = tableRow(line);
      index++; // the |---|---| row
      const rows: string[][] = [];
      while (index + 1 < lines.length && /^\s*\|/.test(lines[index + 1]!)) {
        rows.push(tableRow(lines[++index]!));
      }
      out.push(
        `<div class="table-scroll" tabindex="0"><table><thead><tr>${head
          .map((h) => `<th scope="col">${inline(h, options)}</th>`)
          .join('')}</tr></thead><tbody>${rows
          .map(
            (row) =>
              `<tr>${row
                .map((cell, i) =>
                  i === 0
                    ? `<th scope="row">${inline(cell, options)}</th>`
                    : `<td>${inline(cell, options)}</td>`,
                )
                .join('')}</tr>`,
          )
          .join('')}</tbody></table></div>`,
      );
    } else if (bullet || numbered) {
      flushParagraph();
      const tag = bullet ? 'ul' : 'ol';
      if (list && list.tag !== tag) flushList();
      list ??= { tag, items: [] };
      list.items.push((bullet ?? numbered)![1]!);
    } else if (list && /^\s{2,}\S/.test(line)) {
      // A list item's continuation line.
      list.items[list.items.length - 1] += ` ${line.trim()}`;
    } else {
      flushList();
      paragraph.push(line.trim());
    }
  }
  flush();
  return out.join('\n');
}
