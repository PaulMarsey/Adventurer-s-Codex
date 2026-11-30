/**
 * A small text format for wiki articles and prep notes.
 *
 *   # Heading / ## Subheading / ### Minor heading
 *   - bullet           1. numbered item
 *   **bold**, *italic*, [link text](https://…), bare https://… links
 *   [[Mags Grindle]] or [[Mags Grindle|the old sweeper]]   link to another article
 *   > Read-aloud text, boxed and sendable to the table screen
 *   | Column | Column |   simple tables (the |---| line is optional)
 *   :::secret
 *   Only the DM sees this.
 *   :::
 */

export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; text: string }
  | { kind: 'italic'; text: string }
  | { kind: 'link'; target: string; label: string }
  | { kind: 'url'; url: string; label: string };

export type Block =
  | { kind: 'heading'; level: 1 | 2 | 3; inline: Inline[] }
  | { kind: 'bullet'; inline: Inline[] }
  | { kind: 'numbered'; n: string; inline: Inline[] }
  | { kind: 'para'; inline: Inline[] }
  | { kind: 'quote'; text: string; paragraphs: Inline[][] }
  | { kind: 'table'; header: Inline[][]; rows: Inline[][][] }
  | { kind: 'secret'; blocks: Block[] };

const INLINE_RE =
  /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|(https?:\/\/[^\s<>()\]]*[^\s<>()\].,;:!?'"])/g;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE_RE)) {
    const start = m.index ?? 0;
    if (start > last) out.push({ kind: 'text', text: text.slice(last, start) });
    if (m[1] !== undefined) {
      const target = m[1].trim();
      out.push({ kind: 'link', target, label: (m[2] ?? m[1]).trim() });
    } else if (m[3] !== undefined) {
      out.push({ kind: 'url', url: m[4], label: m[3] });
    } else if (m[5] !== undefined) {
      out.push({ kind: 'bold', text: m[5] });
    } else if (m[6] !== undefined) {
      out.push({ kind: 'italic', text: m[6] });
    } else if (m[7] !== undefined) {
      out.push({ kind: 'url', url: m[7], label: m[7].replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') });
    }
    last = start + m[0].length;
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) });
  return out;
}

const splitRow = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());

const isSeparatorRow = (line: string) => /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(line.trim());

function parseLines(lines: string[]): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];

  const flush = () => {
    if (para.length) {
      blocks.push({ kind: 'para', inline: parseInline(para.join('\n')) });
      para = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (/^:::\s*secret\b/i.test(trimmed)) {
      flush();
      const inner: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') {
        inner.push(lines[i]);
        i++;
      }
      blocks.push({ kind: 'secret', blocks: parseLines(inner) });
      continue;
    }

    if (trimmed === '') {
      flush();
      continue;
    }

    if (trimmed.startsWith('>')) {
      flush();
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      i--;
      const paragraphs = quoteLines
        .join('\n')
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean);
      blocks.push({
        kind: 'quote',
        text: paragraphs.join('\n\n'),
        paragraphs: paragraphs.map((p) => parseInline(p)),
      });
      continue;
    }

    if (trimmed.startsWith('|') && trimmed.indexOf('|', 1) > 0) {
      flush();
      const rowLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rowLines.push(lines[i]);
        i++;
      }
      i--;
      const rows = rowLines.filter((l) => !isSeparatorRow(l)).map(splitRow);
      if (rows.length) {
        const [header, ...body] = rows;
        blocks.push({
          kind: 'table',
          header: header.map((c) => parseInline(c)),
          rows: body.map((r) => header.map((_, j) => parseInline(r[j] ?? ''))),
        });
      }
      continue;
    }

    const heading = /^(#{1,3})\s+(.*)$/.exec(trimmed);
    if (heading) {
      flush();
      blocks.push({
        kind: 'heading',
        level: heading[1].length as 1 | 2 | 3,
        inline: parseInline(heading[2]),
      });
      continue;
    }

    const bullet = /^[-*•]\s+(.*)$/.exec(trimmed);
    if (bullet) {
      flush();
      blocks.push({ kind: 'bullet', inline: parseInline(bullet[1]) });
      continue;
    }

    const numbered = /^(\d{1,3})[.)]\s+(.*)$/.exec(trimmed);
    if (numbered) {
      flush();
      blocks.push({ kind: 'numbered', n: numbered[1], inline: parseInline(numbered[2]) });
      continue;
    }

    para.push(line);
  }
  flush();
  return blocks;
}

export function parseBody(body: string): Block[] {
  return parseLines(body.replace(/\r\n/g, '\n').split('\n'));
}

/** Remove :::secret blocks, for player mode and the table screen. */
export function stripSecrets(body: string): string {
  return body.replace(/^[ \t]*:::\s*secret\b[^\n]*\n[\s\S]*?^[ \t]*:::[ \t]*$/gim, '').trim();
}

/** Plain text with formatting and link brackets removed, for previews and the AI helper. */
export function plainText(text: string): string {
  return text
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\s][^*]*)\*/g, '$1');
}

/** Every [[link]] target in a piece of text, lower-cased and de-duplicated. */
export function linkTargets(text: string): string[] {
  const set = new Set<string>();
  for (const m of text.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)) {
    set.add(normalizeTitle(m[1]));
  }
  return [...set];
}

export function normalizeTitle(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ');
}

/** True when the text contains a [[link]] to the given title. */
export function mentions(text: string, title: string): boolean {
  return linkTargets(text).includes(normalizeTitle(title));
}
