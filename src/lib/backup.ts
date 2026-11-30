import { ROSTER_ID } from './types.ts';
import type { Campaign, CaseIdea, Entity, RandomTable, Secret, Session } from './types.ts';

/**
 * Backup files move campaigns between devices, e.g. from the web app to the
 * Android app. They're plain JSON with portraits embedded, so one file holds
 * everything.
 */

export const BACKUP_FORMAT = 'adventurers-codex-backup';
export const BACKUP_VERSION = 3;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  campaigns: Campaign[];
  entities: Entity[];
  sessions: Session[];
  secrets: Secret[];
  /** Added in version 2. */
  ideas: CaseIdea[];
  tables: RandomTable[];
  /** Added in version 3: your own characters, kept outside every realm. */
  characters: Entity[];
}

export interface CampaignData {
  campaigns: Campaign[];
  entities: Entity[];
  sessions: Session[];
  secrets: Secret[];
  ideas?: CaseIdea[];
  tables?: RandomTable[];
}

export class BackupError extends Error {}

export function makeBackup(data: CampaignData, now: Date = new Date()): Backup {
  const ids = new Set(data.campaigns.map((c) => c.id));
  const mine = <T extends { campaignId: string }>(list: T[]) => list.filter((x) => ids.has(x.campaignId));
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    campaigns: data.campaigns,
    entities: mine(data.entities),
    sessions: mine(data.sessions),
    secrets: mine(data.secrets),
    ideas: mine(data.ideas ?? []),
    tables: mine(data.tables ?? []),
    characters: data.entities.filter((e) => e.campaignId === ROSTER_ID),
  };
}

export function backupFileName(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `adventurers-codex-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Read a backup file's text, with plain-language errors for the person restoring it. */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('That file isn’t a backup. Choose a .json file saved from Adventurer’s Codex.');
  }
  if (!isObject(data) || data.format !== BACKUP_FORMAT) {
    throw new BackupError('That file isn’t an Adventurer’s Codex backup.');
  }
  if (typeof data.version !== 'number' || data.version > BACKUP_VERSION) {
    throw new BackupError('This backup was made by a newer version of the app. Update the app, then try again.');
  }
  for (const key of ['campaigns', 'entities', 'sessions', 'secrets'] as const) {
    if (!Array.isArray(data[key])) throw new BackupError('This backup is damaged and can’t be restored.');
  }
  const campaigns = data.campaigns as unknown[];
  const characters = (Array.isArray(data.characters) ? data.characters : [])
    .filter((c) => isObject(c) && typeof c.id === 'string')
    .map((c) => ({ ...(c as Entity), campaignId: ROSTER_ID }));
  if (campaigns.length === 0 && characters.length === 0) throw new BackupError('This backup has no realms or characters in it.');
  if (!campaigns.every((c) => isObject(c) && typeof c.id === 'string' && typeof c.name === 'string')) {
    throw new BackupError('This backup is damaged and can’t be restored.');
  }
  const ids = new Set((campaigns as Campaign[]).map((c) => c.id));
  const belongs = (x: unknown) => isObject(x) && typeof x.id === 'string' && ids.has(x.campaignId as string);
  return {
    format: BACKUP_FORMAT,
    version: data.version,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : '',
    campaigns: campaigns as Campaign[],
    entities: (data.entities as unknown[]).filter(belongs) as Entity[],
    sessions: (data.sessions as unknown[]).filter(belongs) as Session[],
    secrets: (data.secrets as unknown[]).filter(belongs) as Secret[],
    ideas: (Array.isArray(data.ideas) ? data.ideas : []).filter(belongs) as CaseIdea[],
    tables: (Array.isArray(data.tables) ? data.tables : []).filter(belongs) as RandomTable[],
    characters,
  };
}

/**
 * Add the backup's campaigns. A campaign that's already here (same id) is
 * replaced by the backup's copy; everything else is left alone.
 */
export function mergeBackup(
  current: CampaignData,
  backup: Backup,
): Required<CampaignData> & { replaced: string[]; added: string[] } {
  const incoming = new Set(backup.campaigns.map((c) => c.id));
  const existing = new Set(current.campaigns.map((c) => c.id));
  const keep = <T extends { campaignId: string }>(list: T[]) => list.filter((x) => !incoming.has(x.campaignId));
  const characters = backup.characters ?? [];
  const characterIds = new Set(characters.map((c) => c.id));
  return {
    campaigns: [...current.campaigns.filter((c) => !incoming.has(c.id)), ...backup.campaigns],
    entities: [
      ...keep(current.entities).filter((e) => !(e.campaignId === ROSTER_ID && characterIds.has(e.id))),
      ...backup.entities,
      ...characters,
    ],
    sessions: [...keep(current.sessions), ...backup.sessions],
    secrets: [...keep(current.secrets), ...backup.secrets],
    ideas: [...keep(current.ideas ?? []), ...(backup.ideas ?? [])],
    tables: [...keep(current.tables ?? []), ...(backup.tables ?? [])],
    replaced: backup.campaigns.filter((c) => existing.has(c.id)).map((c) => c.id),
    added: backup.campaigns.filter((c) => !existing.has(c.id)).map((c) => c.id),
  };
}
