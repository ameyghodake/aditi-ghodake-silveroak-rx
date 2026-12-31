export interface EquipmentSearchRecord {
  name?: string | null;
  assetCode?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  serialNumber?: string | null;
  assetTag?: string | null;
  category?: string | null;
  location?: string | null;
  description?: string | null;
  department?: string | null;
  room?: string | null;
  floor?: string | null;
  workstation?: string | null;
  supplier?: string | null;
  notes?: string | null;
}

interface SearchField {
  value: string;
  normalized: string;
  compact: string;
  tokens: string[];
  weight: number;
}

interface SearchClause {
  alternatives: string[];
  fuzzy: boolean;
}

const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  [
    "xray", "x ray", "x-ray", "x rays", "dental xray", "dental x-ray", "intraoral xray",
    "radiograph", "radiographs", "radiography", "dental radiography", "digital radiography",
    "imaging", "dental imaging", "panoramic", "opg", "opt", "orthopantomogram",
    "cbct", "cone beam ct", "cephalometric", "iopa", "intraoral periapical",
    "rvg", "rvg sensor", "intraoral sensor", "digital sensor",
  ],
  [
    "dental chair", "dental chairs", "chair", "chairs", "treatment unit",
    "treatment units", "dental unit", "dental units", "operatory chair",
    "operatory chairs", "patient chair",
  ],
  [
    "air compressor", "air compressors", "compressor", "compressors",
    "compressed air", "air system", "air systems", "air supply",
    "dental air compressor",
  ],
  [
    "autoclave", "autoclaves", "sterilizer", "sterilizers", "steriliser",
    "sterilisers", "sterilization", "sterilisation", "steam sterilizer",
  ],
  ["handpiece", "handpieces", "hand piece", "hand pieces", "dental drill", "dental drills", "air rotor", "contra angle", "contra-angle handpiece", "turbine handpiece"],
  ["suction", "dental suction", "aspirator", "aspirators", "vacuum pump", "vacuum pumps", "hve", "high volume evacuator", "low volume suction"],
  ["scaler", "dental scaler", "ultrasonic scaler", "scaling unit"],
  ["curing light", "light cure", "led curing light", "composite curing light"],
  ["endo motor", "endodontic motor", "root canal motor", "rotary endodontic motor"],
  ["intraoral camera", "oral camera", "dental camera"],
] as const;

const SEARCH_STOP_WORDS = new Set(["a", "an", "and", "asset", "assets", "device", "devices", "equipment", "equipments", "for", "in", "machine", "machines", "of", "or", "the", "to"]);

const FIELD_WEIGHTS: Record<keyof EquipmentSearchRecord, number> = {
  assetCode: 130,
  serialNumber: 125,
  assetTag: 118,
  name: 110,
  category: 96,
  model: 78,
  manufacturer: 70,
  supplier: 58,
  location: 52,
  room: 48,
  floor: 44,
  department: 42,
  workstation: 40,
  description: 34,
  notes: 30,
};

export function normalizeEquipmentSearchText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("en-IN")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function compact(value: string): string {
  return normalizeEquipmentSearchText(value).replace(/\s+/g, "");
}

function removePhrase(tokens: string[], phrase: string): string[] {
  const phraseTokens = phrase.split(" ");
  for (let index = 0; index <= tokens.length - phraseTokens.length; index += 1) {
    if (phraseTokens.every((token, offset) => tokens[index + offset] === token)) {
      return [...tokens.slice(0, index), ...tokens.slice(index + phraseTokens.length)];
    }
  }
  return tokens;
}

function isWithinOneEdit(left: string, right: string): boolean {
  if (left === right) return true;
  if (!left || !right || Math.abs(left.length - right.length) > 1) return false;

  if (left.length === right.length) {
    const differences: number[] = [];
    for (let index = 0; index < left.length; index += 1) {
      if (left[index] !== right[index]) differences.push(index);
    }
    if (differences.length === 1) return false;
    return differences.length === 2
      && differences[1] === differences[0] + 1
      && left[differences[0]] === right[differences[1]]
      && left[differences[1]] === right[differences[0]];
  }

  const shorter = left.length < right.length ? left : right;
  const longer = left.length < right.length ? right : left;
  let shortIndex = 0;
  let longIndex = 0;
  let skipped = false;

  while (shortIndex < shorter.length && longIndex < longer.length) {
    if (shorter[shortIndex] === longer[longIndex]) {
      shortIndex += 1;
      longIndex += 1;
    } else if (skipped) {
      return false;
    } else {
      skipped = true;
      longIndex += 1;
    }
  }
  return true;
}

function buildSearchClauses(query: string): SearchClause[] {
  let remaining = normalizeEquipmentSearchText(query).split(" ").filter((token) => Boolean(token) && !SEARCH_STOP_WORDS.has(token));
  if (remaining.length === 0) return [];

  const clauses: SearchClause[] = [];
  const groups = SYNONYM_GROUPS
    .map((group) => [...group].sort((a, b) => normalizeEquipmentSearchText(b).length - normalizeEquipmentSearchText(a).length));

  for (const group of groups) {
    const remainingText = remaining.join(" ");
    const matchingPhrase = group
      .map(normalizeEquipmentSearchText)
      .filter(Boolean)
      .find((phrase) => (" " + remainingText + " ").includes(" " + phrase + " "));

    if (matchingPhrase) {
      clauses.push({ alternatives: [...group], fuzzy: false });
      for (const alias of group.map(normalizeEquipmentSearchText)) {
        if (alias) remaining = removePhrase(remaining, alias);
      }
      continue;
    }

    const fuzzyAlias = remaining.find((token) => token.length >= 5
      && group.some((alias) => {
        const normalizedAlias = normalizeEquipmentSearchText(alias);
        return !normalizedAlias.includes(" ") && isWithinOneEdit(token, normalizedAlias);
      }));

    if (fuzzyAlias) {
      clauses.push({ alternatives: [...group], fuzzy: true });
      remaining = remaining.filter((token) => token !== fuzzyAlias);
    }
  }

  for (const token of remaining) {
    clauses.push({ alternatives: [token], fuzzy: token.length >= 5 });
  }

  return clauses;
}

function createSearchFields(record: EquipmentSearchRecord): SearchField[] {
  return (Object.keys(FIELD_WEIGHTS) as (keyof EquipmentSearchRecord)[])
    .map((key) => ({
      value: record[key] ?? "",
      normalized: normalizeEquipmentSearchText(record[key] ?? ""),
      compact: compact(record[key] ?? ""),
      tokens: normalizeEquipmentSearchText(record[key] ?? "").split(" ").filter(Boolean),
      weight: FIELD_WEIGHTS[key],
    }))
    .filter((field) => field.normalized.length > 0);
}

function scoreField(field: SearchField, alternative: string, allowFuzzy: boolean): number {
  const normalizedAlternative = normalizeEquipmentSearchText(alternative);
  if (!normalizedAlternative) return 0;
  const compactAlternative = normalizedAlternative.replace(/\s+/g, "");
  const alternativeTokens = normalizedAlternative.split(" ");

  if (field.normalized === normalizedAlternative || field.compact === compactAlternative) {
    return field.weight + 100;
  }

  if ((" " + field.normalized + " ").includes(" " + normalizedAlternative + " ")) {
    return field.weight + 78;
  }

  if (alternativeTokens.length > 1 && field.compact.includes(compactAlternative)) {
    return field.weight + 66;
  }

  if (field.tokens.some((token) => token === normalizedAlternative)) {
    return field.weight + 60;
  }

  if (field.tokens.some((token) => token.startsWith(normalizedAlternative))) {
    return field.weight + 42;
  }

  if (field.normalized.includes(normalizedAlternative) || field.compact.includes(compactAlternative)) {
    return field.weight + 28;
  }

  if (allowFuzzy && alternativeTokens.length === 1 && normalizedAlternative.length >= 5
    && field.tokens.some((token) => token.length >= 5 && isWithinOneEdit(normalizedAlternative, token))) {
    return field.weight + 12;
  }

  return 0;
}

/**
 * Returns a relevance score for an equipment record, or null when it does not match.
 * Every query concept must match; synonyms are OR-ed within each concept.
 */
export function scoreEquipmentSearch(record: EquipmentSearchRecord, query: string): number | null {
  const clauses = buildSearchClauses(query);
  if (clauses.length === 0) return 0;

  const fields = createSearchFields(record);
  let totalScore = 0;

  for (const clause of clauses) {
    let bestClauseScore = 0;
    for (const alternative of clause.alternatives) {
      for (const field of fields) {
        bestClauseScore = Math.max(bestClauseScore, scoreField(field, alternative, clause.fuzzy));
      }
    }
    if (bestClauseScore === 0) return null;
    totalScore += bestClauseScore;
  }

  return totalScore;
}
