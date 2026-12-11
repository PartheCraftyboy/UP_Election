/**
 * Seat lookups.
 *
 * ALL_CONSTITUENCIES is now built from the real roll call, AC 1 to 403 in
 * order, and the news, law and graph data are remapped onto real numbers at
 * export (see `realAcForModelAc` in upConstituencies.ts). So every dataset in
 * the terminal shares one numbering and these are plain index lookups. They
 * stay as named helpers so call sites read as intent, not arithmetic.
 */
import { Constituency } from '../types';
import { ALL_CONSTITUENCIES } from './upConstituencies';
import { MLAS_2026, MlaRow } from './mlas2026';

/** The roll row for a terminal seat. */
export const rollRowForModel = (c: Constituency | undefined): MlaRow | undefined =>
  c ? MLAS_2026[c.acNumber - 1] : undefined;

/** The roll row for an AC number. */
export const rollRowForModelAc = (ac: number): MlaRow | undefined => MLAS_2026[ac - 1];

/** The terminal seat for an AC number. */
export const modelForRollAc = (ac: number): Constituency | undefined => ALL_CONSTITUENCIES[ac - 1];

/** The AC number of a terminal seat. */
export const rollAcForModel = (c: Constituency): number => c.acNumber;
