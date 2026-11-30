import { portraitFromPortable, portraitToPortable } from './files';
import type { Entity } from './types';

/** Convert portraits for a file that leaves the device, or back again when one arrives. */
export async function mapPortraits<T extends Entity>(entities: T[], convert: (uri: string) => Promise<string>): Promise<T[]> {
  return Promise.all(
    entities.map(async (e) => {
      if (!e.portrait) return e;
      const portrait = await convert(e.portrait);
      return { ...e, portrait: portrait || undefined };
    }),
  );
}

export const portableOut = <T extends Entity>(list: T[]) => mapPortraits(list, portraitToPortable);
export const portableIn = <T extends Entity>(list: T[]) => mapPortraits(list, portraitFromPortable);
