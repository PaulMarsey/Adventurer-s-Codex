/**
 * Builds the request for the AI area helper and reads its reply. Kept free of
 * app code so it can be tested on its own; ai.ts does the network call.
 */

export type Moment = 'arrival' | 'return' | 'night' | 'tension' | 'aftermath';
export type Length = 'short' | 'long';

export const MOMENTS: { id: Moment; label: string; hint: string }[] = [
  { id: 'arrival', label: 'First arrival', hint: 'The party sees this place for the first time.' },
  { id: 'return', label: 'Returning', hint: 'The party has been here before; note what has changed or feels familiar.' },
  { id: 'night', label: 'By night', hint: 'It is dark; light sources and sounds matter.' },
  { id: 'tension', label: 'Danger', hint: 'Something is wrong or a threat is near; build tension without saying what it is.' },
  { id: 'aftermath', label: 'Aftermath', hint: 'Something dramatic just happened here; show the traces.' },
];

export interface DescribeInput {
  campaign: { name: string; tagline?: string; system?: string; pitch?: string; truths?: string };
  place: { title: string; summary?: string; details?: { key: string; value: string }[]; notes?: string };
  moment: Moment;
  length: Length;
  extra?: string;
}

export interface Description {
  readAloud: string;
  aspects: string[];
  dmNote: string;
}

const clip = (s: string | undefined, n: number) => {
  const t = (s ?? '').trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
};

export const SYSTEM_PROMPT = `You help a tabletop RPG game master describe places to their players.

Write the read-aloud text the GM will speak at the table:
- Second person, present tense ("You step into…").
- Open with the single most striking detail, then two or three senses beyond sight.
- Show, don't explain. Never say what the players think, feel or decide, and never have them act.
- End on something the characters could interact with or investigate.
- Match the campaign's tone and the spelling style of its notes (British or American).
- Plain prose only: no headings, lists, game terms or dice.

The GM's notes may contain secrets, marked "DM only". Use them only to keep the description consistent. Never reveal or hint at a secret in the read-aloud text.

Also give three "fantastic aspects" in the Lazy Dungeon Master style: short, evocative features of the place that the characters can interact with (a few words each).

Optionally give one short DM-only note: a hidden detail or complication that fits the place, drawing on the secrets if useful.

Reply with JSON only, no other text:
{"readAloud": "...", "aspects": ["...", "...", "..."], "dmNote": "..."}`;

export function buildDescribeMessage(input: DescribeInput): string {
  const moment = MOMENTS.find((m) => m.id === input.moment) ?? MOMENTS[0];
  const words = input.length === 'short' ? 'about 60 to 90 words' : 'about 150 to 200 words';
  const details = (input.place.details ?? []).filter((d) => d.value.trim());
  const notes = (input.place.notes ?? '').replace(/^[ \t]*:::\s*secret\b[^\n]*$/gim, '[DM only, secret:]').replace(/^[ \t]*:::[ \t]*$/gm, '[end of secret]');

  return [
    `Campaign: ${input.campaign.name}${input.campaign.system ? ` (${input.campaign.system})` : ''}`,
    input.campaign.tagline ? `Tagline: ${clip(input.campaign.tagline, 300)}` : '',
    input.campaign.pitch ? `Campaign pitch:\n${clip(input.campaign.pitch, 1500)}` : '',
    input.campaign.truths ? `Truths of the setting:\n${clip(input.campaign.truths, 1500)}` : '',
    '',
    `Place: ${input.place.title}`,
    input.place.summary ? `Summary: ${clip(input.place.summary, 400)}` : '',
    details.length ? `Details:\n${details.map((d) => `- ${d.key}: ${clip(d.value, 300)}`).join('\n')}` : '',
    notes.trim() ? `GM's notes about this place:\n${clip(notes, 6000)}` : '',
    '',
    `Moment: ${moment.label}. ${moment.hint}`,
    input.extra?.trim() ? `The GM adds: ${clip(input.extra, 600)}` : '',
    `Length of the read-aloud text: ${words}.`,
  ]
    .filter((line, i, all) => line !== '' || (all[i - 1] ?? '') !== '')
    .join('\n')
    .trim();
}

/** Read the model's reply. Falls back to treating plain text as the description. */
export function parseDescription(text: string): Description {
  const trimmed = text.trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      const data = JSON.parse(trimmed.slice(start, end + 1));
      if (data && typeof data.readAloud === 'string' && data.readAloud.trim()) {
        return {
          readAloud: data.readAloud.trim(),
          aspects: Array.isArray(data.aspects)
            ? data.aspects.filter((a: unknown): a is string => typeof a === 'string' && !!a.trim()).map((a: string) => a.trim()).slice(0, 5)
            : [],
          dmNote: typeof data.dmNote === 'string' ? data.dmNote.trim() : '',
        };
      }
    } catch {
      // fall through to plain text
    }
  }
  return { readAloud: trimmed.replace(/^```\w*\n?|```$/g, '').trim(), aspects: [], dmNote: '' };
}

/** Text to add to the place's notes when the GM saves a description. */
export function descriptionToNotes(d: Description, momentLabel: string): string {
  const quote = d.readAloud
    .split(/\n\s*\n|\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `> ${p}`)
    .join('\n>\n');
  const lines = [`## Read-aloud: ${momentLabel.toLowerCase()}`, quote];
  if (d.dmNote) lines.push('', ':::secret', d.dmNote, ':::');
  return lines.join('\n');
}
