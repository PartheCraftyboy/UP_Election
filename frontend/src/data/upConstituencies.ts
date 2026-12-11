import { Constituency, UPRegion, PoliticalParty } from '../types';
import { MLAS_2026, MlaRow, isVacant } from './mlas2026';

// Curated bellwether and prominent constituencies with historical accuracy from 2022 UP Vidhan Sabha
export const PROMINENT_CONSTITUENCIES: Constituency[] = [
  {
    acNumber: 343,
    name: "Gorakhpur Urban",
    nameHindi: "गोरखपुर शहर",
    district: "Gorakhpur",
    region: "Purvanchal",
    isReserved: "GEN",
    currentMla: "Yogi Adityanath",
    mlaParty: "BJP",
    winnerVotes2022: 165499,
    margin2022: 103390,
    runnerUpParty: "SP",
    runnerUpCandidate: "Subhawati Shukla",
    demographics: {
      totalVoters: 458000,
      ruralPercentage: 8,
      urbanPercentage: 92,
      literacyRate: 83.5,
      scPercentage: 14.2,
      muslimPercentage: 15.6,
      obcPercentage: 36.5,
      upperCastePercentage: 33.7,
      keyCasteFactor: "Brahmin, Kayastha, Nishad, Baniya"
    },
    emotions: {
      antiIncumbency: 12,
      developmentSatisfaction: 89,
      castePolarization: 28,
      lawAndOrderTrust: 94,
      youthDiscontent: 24
    },
    momentumScore: 8.6,
    projectedWinner2027: "BJP",
    status2027: "Safe Incumbent",
    keyLocalIssue: "Urban Drainage, AIIMS OPD expansion, Gorakhpur Metro"
  },
  {
    acNumber: 279,
    name: "Karhal",
    nameHindi: "करहल",
    district: "Mainpuri",
    region: "Braj",
    isReserved: "GEN",
    currentMla: "Akhilesh Yadav",
    mlaParty: "SP",
    winnerVotes2022: 148196,
    margin2022: 67504,
    runnerUpParty: "BJP",
    runnerUpCandidate: "Prof. S.P. Singh Baghel",
    demographics: {
      totalVoters: 372000,
      ruralPercentage: 88,
      urbanPercentage: 12,
      literacyRate: 74.2,
      scPercentage: 17.5,
      muslimPercentage: 9.8,
      obcPercentage: 54.2,
      upperCastePercentage: 18.5,
      keyCasteFactor: "Yadav (dominant ~38%), Shakya, Dalit"
    },
    emotions: {
      antiIncumbency: 22,
      developmentSatisfaction: 62,
      castePolarization: 68,
      lawAndOrderTrust: 52,
      youthDiscontent: 59
    },
    momentumScore: 7.4,
    projectedWinner2027: "SP",
    status2027: "Safe Incumbent",
    keyLocalIssue: "Potato Cold Storage MSP, Irrigation Power, Rural Roads"
  },
  {
    acNumber: 384,
    name: "Varanasi South",
    nameHindi: "वाराणसी दक्षिण",
    district: "Varanasi",
    region: "Purvanchal",
    isReserved: "GEN",
    currentMla: "Dr. Neelkanth Tiwari",
    mlaParty: "BJP",
    winnerVotes2022: 99650,
    margin2022: 10722,
    runnerUpParty: "SP",
    runnerUpCandidate: "Kameshwar Nath Dixit",
    demographics: {
      totalVoters: 312000,
      ruralPercentage: 0,
      urbanPercentage: 100,
      literacyRate: 81.2,
      scPercentage: 11.2,
      muslimPercentage: 32.4,
      obcPercentage: 27.8,
      upperCastePercentage: 28.6,
      keyCasteFactor: "Muslim Weavers, Brahmin, Gujarati/Marwari traders"
    },
    emotions: {
      antiIncumbency: 38,
      developmentSatisfaction: 74,
      castePolarization: 72,
      lawAndOrderTrust: 86,
      youthDiscontent: 42
    },
    momentumScore: 2.1,
    projectedWinner2027: "BJP",
    status2027: "Lean Incumbent",
    keyLocalIssue: "Weaver electricity subsidy, Kashi Corridor tourism management"
  },
  {
    acNumber: 171,
    name: "Lucknow Cantt",
    nameHindi: "लखनऊ छावनी",
    district: "Lucknow",
    region: "Awadh",
    isReserved: "GEN",
    currentMla: "Brajesh Pathak",
    mlaParty: "BJP",
    winnerVotes2022: 108147,
    margin2022: 39512,
    runnerUpParty: "SP",
    runnerUpCandidate: "Surendra Singh Gandhi",
    demographics: {
      totalVoters: 395000,
      ruralPercentage: 2,
      urbanPercentage: 98,
      literacyRate: 86.4,
      scPercentage: 16.8,
      muslimPercentage: 14.1,
      obcPercentage: 29.5,
      upperCastePercentage: 39.6,
      keyCasteFactor: "Brahmin, Punjabi/Khatri, Defense personnel"
    },
    emotions: {
      antiIncumbency: 26,
      developmentSatisfaction: 80,
      castePolarization: 34,
      lawAndOrderTrust: 88,
      youthDiscontent: 36
    },
    momentumScore: 5.3,
    projectedWinner2027: "BJP",
    status2027: "Safe Incumbent",
    keyLocalIssue: "Cantonment civil land mutation, Smart City infrastructure"
  },
  {
    acNumber: 14,
    name: "Muzaffarnagar",
    nameHindi: "मुजफ्फरनगर",
    district: "Muzaffarnagar",
    region: "Western UP",
    isReserved: "GEN",
    currentMla: "Kapil Dev Aggarwal",
    mlaParty: "BJP",
    winnerVotes2022: 111794,
    margin2022: 18694,
    runnerUpParty: "RLD",
    runnerUpCandidate: "Saurabh Swaroop",
    demographics: {
      totalVoters: 365000,
      ruralPercentage: 12,
      urbanPercentage: 88,
      literacyRate: 77.8,
      scPercentage: 13.9,
      muslimPercentage: 36.2,
      obcPercentage: 28.4,
      upperCastePercentage: 21.5,
      keyCasteFactor: "Vaishya, Muslim, Jat, Gurjar"
    },
    emotions: {
      antiIncumbency: 44,
      developmentSatisfaction: 66,
      castePolarization: 65,
      lawAndOrderTrust: 81,
      youthDiscontent: 54
    },
    momentumScore: 1.4,
    projectedWinner2027: "BJP",
    status2027: "Toss-up / Battleground",
    keyLocalIssue: "Sugarcane payment schedule, Steel & Paper mill tariffs"
  },
  {
    acNumber: 125,
    name: "Chhibramau",
    nameHindi: "छिबरामऊ",
    district: "Kannauj",
    region: "Awadh",
    isReserved: "GEN",
    currentMla: "Archana Pandey",
    mlaParty: "BJP",
    winnerVotes2022: 124390,
    margin2022: 1111,
    runnerUpParty: "SP",
    runnerUpCandidate: "Arvind Yadav",
    demographics: {
      totalVoters: 442000,
      ruralPercentage: 81,
      urbanPercentage: 19,
      literacyRate: 72.8,
      scPercentage: 19.3,
      muslimPercentage: 12.1,
      obcPercentage: 46.2,
      upperCastePercentage: 22.4,
      keyCasteFactor: "Brahmin vs Yadav + Lodhi balance"
    },
    emotions: {
      antiIncumbency: 58,
      developmentSatisfaction: 51,
      castePolarization: 62,
      lawAndOrderTrust: 68,
      youthDiscontent: 64
    },
    momentumScore: -2.8,
    projectedWinner2027: "SP",
    status2027: "Probable Flip",
    keyLocalIssue: "Potato Cold storage rates, Rural Mandi expansion"
  },
  {
    acNumber: 177,
    name: "Amethi",
    nameHindi: "अमेठी",
    district: "Amethi",
    region: "Awadh",
    isReserved: "GEN",
    currentMla: "Maharaji Prajapati",
    mlaParty: "SP",
    winnerVotes2022: 89417,
    margin2022: 18096,
    runnerUpParty: "BJP",
    runnerUpCandidate: "Dr. Sanjay Sinh",
    demographics: {
      totalVoters: 348000,
      ruralPercentage: 91,
      urbanPercentage: 9,
      literacyRate: 69.2,
      scPercentage: 26.4,
      muslimPercentage: 18.2,
      obcPercentage: 35.8,
      upperCastePercentage: 19.6,
      keyCasteFactor: "Dalit (Pasi), Prajapati (Kumhar), Brahmin, Rajput"
    },
    emotions: {
      antiIncumbency: 32,
      developmentSatisfaction: 58,
      castePolarization: 49,
      lawAndOrderTrust: 61,
      youthDiscontent: 58
    },
    momentumScore: 4.2,
    projectedWinner2027: "SP",
    status2027: "Lean Incumbent",
    keyLocalIssue: "Industrial cluster revival, Youth employment, Primary healthcare"
  },
  {
    acNumber: 275,
    name: "Ayodhya",
    nameHindi: "अयोध्या",
    district: "Ayodhya",
    region: "Awadh",
    isReserved: "GEN",
    currentMla: "Ved Prakash Gupta",
    mlaParty: "BJP",
    winnerVotes2022: 113414,
    margin2022: 19990,
    runnerUpParty: "SP",
    runnerUpCandidate: "Tej Narayan Pandey alias Pawan Pandey",
    demographics: {
      totalVoters: 387000,
      ruralPercentage: 42,
      urbanPercentage: 58,
      literacyRate: 76.5,
      scPercentage: 16.5,
      muslimPercentage: 14.8,
      obcPercentage: 38.2,
      upperCastePercentage: 30.5,
      keyCasteFactor: "Vaishya, Brahmin, Kurmi, Yadav"
    },
    emotions: {
      antiIncumbency: 46,
      developmentSatisfaction: 81,
      castePolarization: 55,
      lawAndOrderTrust: 89,
      youthDiscontent: 49
    },
    momentumScore: -1.2,
    projectedWinner2027: "BJP",
    status2027: "Toss-up / Battleground",
    keyLocalIssue: "Land acquisition compensation for Ram Path, local trader livelihood"
  },
  {
    acNumber: 56,
    name: "Noida",
    nameHindi: "नोएडा",
    district: "Gautam Buddha Nagar",
    region: "Western UP",
    isReserved: "GEN",
    currentMla: "Pankaj Singh",
    mlaParty: "BJP",
    winnerVotes2022: 244319,
    margin2022: 181513,
    runnerUpParty: "SP",
    runnerUpCandidate: "Sunil Choudhary",
    demographics: {
      totalVoters: 712000,
      ruralPercentage: 4,
      urbanPercentage: 96,
      literacyRate: 88.9,
      scPercentage: 9.4,
      muslimPercentage: 11.2,
      obcPercentage: 24.1,
      upperCastePercentage: 55.3,
      keyCasteFactor: "Rajput, Brahmin, High-income apartment owners, Gurjar"
    },
    emotions: {
      antiIncumbency: 16,
      developmentSatisfaction: 85,
      castePolarization: 22,
      lawAndOrderTrust: 91,
      youthDiscontent: 31
    },
    momentumScore: 9.1,
    projectedWinner2027: "BJP",
    status2027: "Safe Incumbent",
    keyLocalIssue: "Flat registry delays, builder-buyer disputes, pollution"
  },
  {
    acNumber: 356,
    name: "Mau",
    nameHindi: "मऊ",
    district: "Mau",
    region: "Purvanchal",
    isReserved: "GEN",
    currentMla: "Abbas Ansari",
    mlaParty: "SBSP",
    winnerVotes2022: 124691,
    margin2022: 38116,
    runnerUpParty: "BJP",
    runnerUpCandidate: "Ashok Kumar Singh",
    demographics: {
      totalVoters: 492000,
      ruralPercentage: 35,
      urbanPercentage: 65,
      literacyRate: 74.5,
      scPercentage: 17.8,
      muslimPercentage: 34.6,
      obcPercentage: 33.4,
      upperCastePercentage: 14.2,
      keyCasteFactor: "Muslim Weavers, Rajbhar, Dalit (Jatav)"
    },
    emotions: {
      antiIncumbency: 52,
      developmentSatisfaction: 44,
      castePolarization: 82,
      lawAndOrderTrust: 55,
      youthDiscontent: 68
    },
    momentumScore: -3.5,
    projectedWinner2027: "SP",
    status2027: "Toss-up / Battleground",
    keyLocalIssue: "Power loom tariffs, Jail detention legal battles, Yarn prices"
  },
  {
    acNumber: 222,
    name: "Banda",
    nameHindi: "बांदा",
    district: "Banda",
    region: "Bundelkhand",
    isReserved: "GEN",
    currentMla: "Prakash Dwivedi",
    mlaParty: "BJP",
    winnerVotes2022: 96547,
    margin2022: 12114,
    runnerUpParty: "SP",
    runnerUpCandidate: "Manjula Singh",
    demographics: {
      totalVoters: 326000,
      ruralPercentage: 72,
      urbanPercentage: 28,
      literacyRate: 71.4,
      scPercentage: 22.1,
      muslimPercentage: 13.5,
      obcPercentage: 42.1,
      upperCastePercentage: 22.3,
      keyCasteFactor: "Brahmin, Nishad/Kewat, Yadav, Dalit"
    },
    emotions: {
      antiIncumbency: 48,
      developmentSatisfaction: 62,
      castePolarization: 45,
      lawAndOrderTrust: 75,
      youthDiscontent: 67
    },
    momentumScore: -0.8,
    projectedWinner2027: "BJP",
    status2027: "Lean Incumbent",
    keyLocalIssue: "Ken-Betwa river linking project, stray cattle, drinking water"
  },
  {
    acNumber: 111,
    name: "Katra",
    nameHindi: "कटरा",
    district: "Shahjahanpur",
    region: "Rohilkhand",
    isReserved: "GEN",
    currentMla: "Veer Vikram Singh alias Prince",
    mlaParty: "BJP",
    winnerVotes2022: 78540,
    margin2022: 357,
    runnerUpParty: "SP",
    runnerUpCandidate: "Rajesh Yadav",
    demographics: {
      totalVoters: 341000,
      ruralPercentage: 86,
      urbanPercentage: 14,
      literacyRate: 64.8,
      scPercentage: 21.4,
      muslimPercentage: 19.2,
      obcPercentage: 41.5,
      upperCastePercentage: 17.9,
      keyCasteFactor: "Yadav, Kurmi, Muslim, Rajput"
    },
    emotions: {
      antiIncumbency: 59,
      developmentSatisfaction: 49,
      castePolarization: 64,
      lawAndOrderTrust: 65,
      youthDiscontent: 72
    },
    momentumScore: -4.1,
    projectedWinner2027: "SP",
    status2027: "Probable Flip",
    keyLocalIssue: "Flood relief in Garra river basin, Sugarcane mill arrears"
  }
];

// Helper to generate representative 403 constituencies dataset
const REGION_DISTRICT_MAP: Record<UPRegion, string[]> = {
  "Western UP": ["Saharanpur", "Shamli", "Muzaffarnagar", "Baghpat", "Meerut", "Ghaziabad", "Hapur", "Gautam Buddha Nagar", "Bulandshahr"],
  "Rohilkhand": ["Bijnor", "Moradabad", "Sambhal", "Rampur", "Amroha", "Badaun", "Bareilly", "Pilibhit", "Shahjahanpur"],
  "Braj": ["Aligarh", "Hathras", "Mathura", "Agra", "Firozabad", "Kasganj", "Etah", "Mainpuri"],
  "Awadh": ["Kheri", "Sitapur", "Hardoi", "Unnao", "Lucknow", "Rae Bareli", "Amethi", "Sultanpur", "Barabanki", "Ayodhya", "Ambedkar Nagar", "Bahraich", "Shravasti", "Balrampur", "Gonda"],
  "Purvanchal": ["Siddharthnagar", "Basti", "Sant Kabir Nagar", "Maharajganj", "Gorakhpur", "Kushinagar", "Deoria", "Azamgarh", "Mau", "Ballia", "Jaunpur", "Ghazipur", "Chandauli", "Varanasi", "Bhadohi", "Mirzapur", "Sonbhadra", "Prayagraj", "Pratapgarh", "Kaushambi", "Fatehpur"],
  "Bundelkhand": ["Jalaun", "Jhansi", "Lalitpur", "Hamirpur", "Mahoba", "Banda", "Chitrakoot"]
};

const COMMON_PARTIES: PoliticalParty[] = ['BJP', 'SP', 'RLD', 'AD(S)', 'NISHAD', 'SBSP', 'INC', 'BSP', 'Jansatta Dal'];

export function generateAll403Constituencies(): Constituency[] {
  const list: Constituency[] = [...PROMINENT_CONSTITUENCIES];
  const prominentIds = new Set(PROMINENT_CONSTITUENCIES.map(c => c.acNumber));

  let currentAc = 1;
  const regions: UPRegion[] = ["Western UP", "Rohilkhand", "Braj", "Awadh", "Purvanchal", "Bundelkhand"];

  // Weights representing 2022 Vidhan Sabha results
  // BJP alliance won 273 (BJP 255, AD(S) 12, NISHAD 6)
  // SP alliance won 125 (SP 111, RLD 8, SBSP 6)
  // INC 2, BSP 1, Jansatta Dal 2
  while (currentAc <= 403) {
    if (prominentIds.has(currentAc)) {
      currentAc++;
      continue;
    }

    // Determine region and district
    const regionIdx = Math.floor((currentAc - 1) / (403 / regions.length));
    const region = regions[Math.min(regionIdx, regions.length - 1)];
    const districts = REGION_DISTRICT_MAP[region];
    const district = districts[(currentAc * 7) % districts.length];

    // Party probability according to region & historical ground reality
    let mlaParty: PoliticalParty = 'BJP';
    const rand = (currentAc * 1337) % 100;
    
    if (region === 'Western UP') {
      if (rand < 55) mlaParty = 'BJP';
      else if (rand < 75) mlaParty = 'RLD';
      else if (rand < 95) mlaParty = 'SP';
      else mlaParty = 'BSP';
    } else if (region === 'Rohilkhand') {
      if (rand < 48) mlaParty = 'SP';
      else if (rand < 92) mlaParty = 'BJP';
      else mlaParty = 'BSP';
    } else if (region === 'Purvanchal') {
      if (rand < 58) mlaParty = 'BJP';
      else if (rand < 82) mlaParty = 'SP';
      else if (rand < 90) mlaParty = 'AD(S)';
      else if (rand < 95) mlaParty = 'NISHAD';
      else mlaParty = 'SBSP';
    } else if (region === 'Awadh') {
      if (rand < 68) mlaParty = 'BJP';
      else if (rand < 90) mlaParty = 'SP';
      else if (rand < 96) mlaParty = 'INC';
      else mlaParty = 'Jansatta Dal';
    } else {
      // Bundelkhand / Braj
      if (rand < 72) mlaParty = 'BJP';
      else mlaParty = 'SP';
    }

    const runnerUpParty: PoliticalParty = mlaParty === 'BJP' ? 'SP' : 'BJP';
    const margin = 2000 + ((currentAc * 311) % 28000);
    const winnerVotes = 65000 + ((currentAc * 487) % 45000);
    const isReserved: 'GEN' | 'SC' | 'ST' = currentAc % 5 === 0 ? 'SC' : (currentAc === 402 ? 'ST' : 'GEN');

    // Emotion & momentum calculus
    const antiIncumbency = 25 + ((currentAc * 17) % 55);
    const developmentSatisfaction = 45 + ((currentAc * 23) % 45);
    const castePolarization = 35 + ((currentAc * 31) % 50);
    const lawAndOrderTrust = 50 + ((currentAc * 19) % 45);
    const youthDiscontent = 30 + ((currentAc * 29) % 55);

    // Momentum delta for 2027
    const momentum = ((100 - antiIncumbency) - 50) / 7 + ((currentAc % 7) - 3) * 0.4;
    const roundedMomentum = Math.round(momentum * 10) / 10;

    let status2027: Constituency['status2027'] = 'Lean Incumbent';
    let projectedWinner2027: PoliticalParty = mlaParty;

    if (Math.abs(margin) < 5000 && roundedMomentum < 0) {
      status2027 = 'Probable Flip';
      projectedWinner2027 = runnerUpParty;
    } else if (Math.abs(roundedMomentum) < 1.5 || margin < 8000) {
      status2027 = 'Toss-up / Battleground';
      projectedWinner2027 = roundedMomentum >= 0 ? mlaParty : runnerUpParty;
    } else if (roundedMomentum > 4.0) {
      status2027 = 'Safe Incumbent';
      projectedWinner2027 = mlaParty;
    }

    list.push({
      acNumber: currentAc,
      name: `AC-${currentAc} ${district} Segment`,
      nameHindi: `विधान सभा क्षेत्र संख्या ${currentAc} (${district})`,
      district,
      region,
      isReserved,
      currentMla: `MLA ${district} ${currentAc}`,
      mlaParty,
      winnerVotes2022: winnerVotes,
      margin2022: margin,
      runnerUpParty,
      runnerUpCandidate: `Runner-up ${runnerUpParty}`,
      demographics: {
        totalVoters: 310000 + ((currentAc * 791) % 120000),
        ruralPercentage: Math.max(10, 85 - ((currentAc * 3) % 70)),
        urbanPercentage: Math.min(90, 15 + ((currentAc * 3) % 70)),
        literacyRate: 67 + ((currentAc * 5) % 22),
        scPercentage: 14 + ((currentAc * 3) % 16),
        muslimPercentage: 10 + ((currentAc * 7) % 30),
        obcPercentage: 35 + ((currentAc * 4) % 25),
        upperCastePercentage: 15 + ((currentAc * 2) % 20),
        keyCasteFactor: "OBC + Dalit + Upper Caste dynamic"
      },
      emotions: {
        antiIncumbency,
        developmentSatisfaction,
        castePolarization,
        lawAndOrderTrust,
        youthDiscontent
      },
      momentumScore: roundedMomentum,
      projectedWinner2027,
      status2027,
      keyLocalIssue: "Youth employment, Rural roads, Irrigation power tariff"
    });

    currentAc++;
  }

  return list.sort((a, b) => a.acNumber - b.acNumber);
}

/**
 * The projection model as first generated: a dozen researched seats plus
 * formula filler, numbered its own way. Kept only as the source of the
 * model-only fields below. Nothing in the UI should read it directly.
 */
export const MODEL_CONSTITUENCIES: Constituency[] = generateAll403Constituencies();

/* ------------------------------------------------------------------ */
/* The terminal's seat list: the real roll call, with model fields      */
/* ------------------------------------------------------------------ */

const normSeat = (s: string) =>
  s.toLowerCase().replace(/\s+segment$/, '').replace(/\s*\((sc|st)\)$/, '').trim();

/**
 * District to region. The model's map plus the roll's spellings, and the six
 * districts it never placed: the Etawah-Farrukhabad belt sits with Braj, the
 * two Kanpurs with Awadh. A grouping choice, not an official division.
 */
const DISTRICT_REGION = new Map<string, UPRegion>(
  (Object.entries(REGION_DISTRICT_MAP) as [UPRegion, string[]][]).flatMap(([r, ds]) => ds.map((d) => [d.toLowerCase(), r] as [string, UPRegion]))
);
(
  [
    ['gautam buddh nagar', 'Western UP'],
    ['budaun', 'Rohilkhand'],
    ['lakhimpur kheri', 'Awadh'],
    ['raebareli', 'Awadh'],
    ['farrukhabad', 'Braj'],
    ['kannauj', 'Braj'],
    ['etawah', 'Braj'],
    ['auraiya', 'Braj'],
    ['kanpur dehat', 'Awadh'],
    ['kanpur nagar', 'Awadh']
  ] as [string, UPRegion][]
).forEach(([d, r]) => DISTRICT_REGION.set(d, r));

const ROLL_PARTY: Record<string, PoliticalParty> = {
  BJP: 'BJP', SP: 'SP', INC: 'INC', RLD: 'RLD', 'AD(S)': 'AD(S)', NISHAD: 'NISHAD', SBSP: 'SBSP', BSP: 'BSP',
  'JD(L)': 'Jansatta Dal', IND: 'IND'
};
const partyOfRow = (row: MlaRow): PoliticalParty => (isVacant(row) ? 'OTH' : ROLL_PARTY[row.party] ?? 'OTH');

const NDA: PoliticalParty[] = ['BJP', 'RLD', 'AD(S)', 'NISHAD', 'SBSP'];
/** The likeliest challenger to a sitting party, for the model's flip calls. */
const challengerOf = (p: PoliticalParty): PoliticalParty => (NDA.includes(p) ? 'SP' : 'BJP');

const curatedByName = new Map(PROMINENT_CONSTITUENCIES.map((c) => [normSeat(c.name), c]));
const curatedOldAcs = new Set(PROMINENT_CONSTITUENCIES.map((c) => c.acNumber));
const fillerByAc = new Map(MODEL_CONSTITUENCIES.filter((c) => !curatedOldAcs.has(c.acNumber)).map((c) => [c.acNumber, c]));
const fillerNear = (ac: number) => fillerByAc.get(ac) ?? fillerByAc.get(ac + 1) ?? fillerByAc.get(ac - 1)!;

/**
 * One row per real seat, AC 1 to 403, in the roll's order.
 *
 * From the roll (fact): AC number, seat, district, member, party, SC/ST.
 * From the model (estimate): margins, demographics, mood indices, momentum.
 * A researched seat keeps its researched model row, matched by name; every
 * other seat borrows the formula row at its number. The 2027 call is then
 * re-derived against the real incumbent with the generator's own rule, so a
 * seat cannot be "Safe Incumbent" for a party that does not hold it.
 */
export const ALL_CONSTITUENCIES: Constituency[] = MLAS_2026.map((row) => {
  const curated = curatedByName.get(normSeat(row.seat));
  const model = curated ?? fillerNear(row.ac);
  const party = partyOfRow(row);
  const reserved: Constituency['isReserved'] = /\(SC\)$/i.test(row.seat) ? 'SC' : /\(ST\)$/i.test(row.seat) ? 'ST' : 'GEN';

  let projected = model.projectedWinner2027;
  let status = model.status2027;
  let runnerUp = model.runnerUpParty === party ? challengerOf(party) : model.runnerUpParty;
  if (!curated || model.mlaParty !== party) {
    runnerUp = challengerOf(party);
    const m = model.momentumScore;
    const margin = model.margin2022;
    if (Math.abs(margin) < 5000 && m < 0) [status, projected] = ['Probable Flip', runnerUp];
    else if (Math.abs(m) < 1.5 || margin < 8000) [status, projected] = ['Toss-up / Battleground', m >= 0 ? party : runnerUp];
    else if (m > 4) [status, projected] = ['Safe Incumbent', party];
    else [status, projected] = ['Lean Incumbent', party];
  }

  return {
    ...model,
    acNumber: row.ac,
    name: row.seat,
    nameHindi: curated?.nameHindi ?? `विधान सभा क्षेत्र संख्या ${row.ac} (${row.district})`,
    district: row.district,
    region: DISTRICT_REGION.get(row.district.toLowerCase()) ?? model.region,
    isReserved: reserved,
    currentMla: isVacant(row) ? 'Vacant' : row.name,
    mlaParty: party,
    runnerUpParty: runnerUp,
    runnerUpCandidate: curated && curated.mlaParty === party ? curated.runnerUpCandidate : `Runner-up (${runnerUp})`,
    projectedWinner2027: projected,
    status2027: status
  };
});

/** Old model AC number -> real AC, for data files written against the model's numbering. */
export const realAcForModelAc = (oldAc: number): number => {
  const c = PROMINENT_CONSTITUENCIES.find((x) => x.acNumber === oldAc);
  const hit = c && MLAS_2026.find((r) => normSeat(r.seat) === normSeat(c.name));
  return hit?.ac ?? oldAc;
};

/**
 * Party colour, two tiers.
 *
 * `flag` is the party's own colour as Wikipedia's Indian election maps use it
 * (resolved from {{party color|...}}): BJP saffron, SP red, BSP blue, INC sky,
 * RLD green, AD(S) indigo, SBSP yellow. Use it for identity: legend swatches,
 * large fills, and the dense strand fields on the landing page.
 *
 * `hex` is that same hue darkened until it clears 4.5:1 on both the paper and
 * panel grounds. Use it for text, tickers and thin marks, which is why every
 * existing call site reading `.hex` stays legible.
 *
 * Wikipedia defines no colour for the Nishad Party or Jansatta Dal, so those
 * two are our own pick, not an official one.
 */
export const PARTY_COLORS: Record<
  PoliticalParty,
  { bg: string; text: string; hex: string; flag: string; border: string; glow: string }
> = {
  BJP: { bg: 'bg-orange-100', text: 'text-orange-700', hex: '#A25100', flag: '#FF9933', border: 'border-orange-200', glow: 'none' },
  SP: { bg: 'bg-red-100', text: 'text-red-700', hex: '#D20000', flag: '#FF2222', border: 'border-red-200', glow: 'none' },
  BSP: { bg: 'bg-blue-100', text: 'text-blue-700', hex: '#22409A', flag: '#22409A', border: 'border-blue-200', glow: 'none' },
  INC: { bg: 'bg-emerald-100', text: 'text-emerald-700', hex: '#007095', flag: '#00BFFF', border: 'border-emerald-200', glow: 'none' },
  RLD: { bg: 'bg-amber-100', text: 'text-amber-700', hex: '#006400', flag: '#006400', border: 'border-amber-200', glow: 'none' },
  'AD(S)': { bg: 'bg-purple-100', text: 'text-purple-700', hex: '#26176D', flag: '#26176D', border: 'border-purple-200', glow: 'none' },
  NISHAD: { bg: 'bg-cyan-100', text: 'text-cyan-700', hex: '#0E708B', flag: '#0E7490', border: 'border-cyan-200', glow: 'none' },
  SBSP: { bg: 'bg-yellow-100', text: 'text-yellow-700', hex: '#776705', flag: '#F5D50A', border: 'border-yellow-200', glow: 'none' },
  'Jansatta Dal': { bg: 'bg-pink-100', text: 'text-pink-700', hex: '#BE185D', flag: '#BE185D', border: 'border-pink-200', glow: 'none' },
  IND: { bg: 'bg-stone-100', text: 'text-stone-700', hex: '#5A6B6B', flag: '#8A9B9A', border: 'border-stone-200', glow: 'none' },
  OTH: { bg: 'bg-neutral-100', text: 'text-neutral-700', hex: '#5A6B6B', flag: '#A4B3B2', border: 'border-neutral-200', glow: 'none' }
};
