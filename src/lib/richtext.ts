/**
 * A small text format for wiki articles and prep notes.
 *
 *   # Heading / ## Subheading
 *   - bullet
 *   **bold**, *italic*
 *   [[Mags Grindle]] or [[Mags Grindle|the old sweeper]]   link to another article
 *   :::secret
 *   Only the DM sees this.
 *   :::
 */

export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; text: string }
  | { kind: 'italic'; text: string }
  | { kind: 'link'; target: string; label: string };

export type Block =
  | { kind: 'heading'; level: 1 | 2; inline: Inline[] }
  | { kind: 'bullet'; inline: Inline[] }
  | { kind: 'para'; inline: Inline[] }
  | { kind: 'secret'; blocks: Block[] };

const INLINE_RE = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*/g;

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
      out.push({ kind: 'bold', text: m[3] });
    } else if (m[4] !== undefined) {
      out.push({ kind: 'italic', text: m[4] });
    }
    last = start + m[0].length;
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) });
  return out;
}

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

    const heading = /^(#{1,2})\s+(.*)$/.exec(trimmed);
    if (heading) {
      flush();
      blocks.push({
        kind: 'heading',
        level: heading[1].length as 1 | 2,
        inline: parseInline(heading[2]),
      });
      continue;
    }

    const bullet = /^[-*]\s+(.*)$/.exec(trimmed);
    if (bullet) {
      flush();
      blocks.push({ kind: 'bullet', inline: parseInline(bullet[1]) });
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

/** Every [[link]] target in a piece of text, lower-cased and de-duplicated. */
export function linkTargets(text: string): string[] {
  const set = new Set<string>();
  for (const m of text.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)) {
    set.add(normalizeTitle(m[1]));
  }
  return [...set];
}

export function normalizeTitle(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** True when the text contains a [[link]] to the given title. */
export function mentions(text: string, title: string): boolean {
  return linkTargets(text).includes(normalizeTitle(title));
}
