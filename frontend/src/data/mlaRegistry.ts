import { PoliticalParty } from '../types';
import { ALL_CONSTITUENCIES } from './upConstituencies';
import { MLAS_2026, HINDI_BY_NAME, isVacant } from './mlas2026';

/**
 * MLA registry: who holds each seat, which bench they sit on, and whether
 * they hold office in the current government.
 *
 * Built from the real roll call (mlas2026.ts). `govRole` is the office the
 * roll records; everyone else reads as "No portfolio" rather than a guess.
 */

export type Bench = 'Treasury' | 'Opposition';

export interface GovRole {
  role: string;
  roleHindi: string;
  /** The roll's officeRank: 1 CM, 2 Deputy CM or Speaker, 3 Cabinet or LoP, 4 MoS (I/C), 5 MoS. */
  rank: 1 | 2 | 3 | 4 | 5;
}

export interface MlaRecord {
  acNumber: number;
  seat: string;
  seatHindi: string;
  district: string;
  name: string;
  nameHindi?: string;
  party: PoliticalParty;
  bench: Bench;
  govRole?: GovRole;
  margin2022: number;
  momentumScore: number;
  status2027: string;
}

/** Parties currently in the governing alliance. */
export const TREASURY_PARTIES: PoliticalParty[] = ['BJP', 'AD(S)', 'NISHAD', 'RLD', 'SBSP'];

/** Devanagari for offices the roll records; others show the English alone. */
const ROLE_HINDI: Record<string, string> = {
  'Chief Minister': 'मुख्यमंत्री',
  'Deputy Chief Minister': 'उप मुख्यमंत्री',
  'Speaker of the Assembly': 'विधान सभा अध्यक्ष',
  'Leader of the Opposition': 'नेता प्रतिपक्ष',
  'Cabinet Minister': 'कैबिनेट मंत्री',
  'MoS (I/C)': 'राज्य मंत्री (स्वतंत्र प्रभार)',
  'Minister of State': 'राज्य मंत्री'
};

/**
 * Devanagari spellings, keyed by the member's English name as the roll spells
 * it, so a name only attaches to the person it belongs to.
 */
export const MLA_NAMES_HINDI: Record<string, string> = {
  ...HINDI_BY_NAME,
  'Yogi Adityanath': 'योगी आदित्यनाथ',
  'Akhilesh Yadav': 'अखिलेश यादव',
  'Dr. Neelkanth Tiwari': 'डॉ. नीलकंठ तिवारी',
  'Neelkanth Tiwari': 'डॉ. नीलकंठ तिवारी',
  'Brajesh Pathak': 'ब्रजेश पाठक',
  'Kapil Dev Aggarwal': 'कपिल देव अग्रवाल',
  'Archana Pandey': 'अर्चना पांडेय',
  'Maharaji Prajapati': 'महाराजी प्रजापति',
  'Ved Prakash Gupta': 'वेद प्रकाश गुप्ता',
  'Pankaj Singh': 'पंकज सिंह',
  'Abbas Ansari': 'अब्बास अंसारी',
  'Prakash Dwivedi': 'प्रकाश द्विवेदी'
};

export const benchFor = (party: PoliticalParty): Bench =>
  TREASURY_PARTIES.includes(party) ? 'Treasury' : 'Opposition';

/**
 * Every sitting member, from the roll call. Offices come from the roll's
 * Notes column (`office`, `officeRank`); a member with no office recorded
 * carries none rather than a guess. Vacant seats are left out.
 */
export const MLA_REGISTRY: MlaRecord[] = ALL_CONSTITUENCIES.filter((c) => !isVacant(MLAS_2026[c.acNumber - 1]))
  .map((c) => {
    const row = MLAS_2026[c.acNumber - 1];
    const roleKey = Object.keys(ROLE_HINDI).find((k) => row.office.startsWith(k));
    return {
      acNumber: c.acNumber,
      seat: c.name,
      seatHindi: c.nameHindi,
      district: c.district,
      name: c.currentMla,
      nameHindi: MLA_NAMES_HINDI[c.currentMla],
      party: c.mlaParty,
      bench: benchFor(c.mlaParty),
      govRole:
        row.officeRank > 0 && row.office
          ? { role: row.office, roleHindi: roleKey ? ROLE_HINDI[roleKey] : '', rank: row.officeRank as GovRole['rank'] }
          : undefined,
      margin2022: c.margin2022,
      momentumScore: c.momentumScore,
      status2027: c.status2027
    };
  })
  .sort((a, b) => {
    const ra = a.govRole?.rank ?? 9;
    const rb = b.govRole?.rank ?? 9;
    if (ra !== rb) return ra - rb;
    return a.acNumber - b.acNumber;
  });

export const TREASURY_COUNT = MLA_REGISTRY.filter((m) => m.bench === 'Treasury').length;
export const OFFICE_HOLDERS = MLA_REGISTRY.filter((m) => Boolean(m.govRole));
