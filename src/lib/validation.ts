import type {
  AnswerMap,
  LikertValue,
  Question,
  StatementValidationResult,
} from '../types/assessment';

/** Hard Psicothema (2025) word-count ceiling per item. */
export const MAX_STATEMENT_WORDS = 20;

/**
 * Closed explicit allowlist of non-negative Czech words starting with ASCII "ne-".
 * Note: Words starting with "ně-" (e.g., něha, něžný, někdy, něco) are preserved
 * automatically because tokenization preserves Czech diacritics ('ě' !== 'e').
 */
export const ALLOWED_NON_NEGATIVE_NE_WORDS: ReadonlySet<string> = new Set([
  // Conjunctions / comparatives
  'nebo',
  'neboť',
  'než',
  'nežli',
  // Affirmative verbs (nechat / nechávat / nést)
  'nechat',
  'nechám',
  'necháš',
  'nechá',
  'necháme',
  'necháte',
  'nechají',
  'nechávám',
  'necháváš',
  'nechává',
  'necháváme',
  'necháváte',
  'nechávají',
  'nesu',
  'neseš',
  'nese',
  'neseme',
  'nesete',
  'nesou',
  // Non-negative nouns
  'nebe',
  'neděle',
  // Positive superlatives (closed explicit list)
  'nejlépe',
  'nejlíp',
  'nejraději',
  'nejradši',
  'nejvíce',
  'nejvíc',
  'nejdůležitější',
  'nejpřirozenější',
  'nejpříjemnější',
  'nejhlubší',
  'největší',
  'nejsilnější',
  'nejbližší',
]);

/** Explicit Czech negative particles and negated forms of "být". */
export const FORBIDDEN_NEGATIVE_PARTICLES: ReadonlySet<string> = new Set([
  'ne',
  'není',
  'nejsou',
  'nejsem',
  'nejsi',
  'nejsme',
  'nejste',
  'nebyl',
  'nebyla',
  'nebylo',
  'nebyli',
  'nebyly',
  'nebude',
  'nebudu',
  'nebudeš',
  'nebudeme',
  'nebudete',
  'nebudou',
  'nebýt',
  'nikoli',
  'nikoliv',
]);

/** Czech negative pronouns and quantifiers across all grammatical cases. */
export const FORBIDDEN_NEGATIVE_PRONOUN_RE =
  /^(nikd|nikoh|nikom|nikým|nikam|nikud|odnikud|nikter|nikteř|nic$|nič|nijak|ničí|žádn)/u;

/**
 * Exact-token privative and minimizing words.
 * MUST be matched as exact tokens (never prefix) so "bezpečí" / "bezprostřední" pass.
 */
export const FORBIDDEN_PRIVATIVE_WORDS: ReadonlySet<string> = new Set([
  'ani',
  'aniž',
  'bez',
  'beze',
  'vůbec',
  'stěží',
  'málokdy',
  'málokdo',
  'máloco',
  'sotva',
  'nejen',
  'nejenom',
]);

/** Clinical, technical, or moralizing stems banned from questionnaire statements. */
export const FORBIDDEN_JARGON_STEMS: readonly string[] = [
  'libido',
  'dysfunkc',
  'poruch',
  'deviac',
  'patolog',
  'excitac',
  'inhibic',
  'sociosex',
  'hedonism',
  'fetiš',
  'submisiv',
  'dominant',
  'bdsm',
  'kink',
  'promiskuit',
  'frigid',
  'nimfoman',
  'normáln',
  'správn',
  'špatn',
];

/**
 * Common Czech nouns ending in -l / -la that are NOT gendered past l-participles.
 */
const NON_PARTICIPLE_L_WORDS: ReadonlySet<string> = new Set([
  'cíl',
  'styl',
  'detail',
  'signál',
  'rituál',
  'ideál',
  'potenciál',
  'materiál',
  'originál',
  'úhel',
  'přítel',
  'stůl',
  'díl',
  'půl',
  'sál',
  'král',
  'sval',
  'úkol',
  'vrchol',
  'symbol',
  'idol',
  'model',
  'hotel',
  'panel',
  'tunel',
  'profil',
  'omyl',
  'motýl',
  'škola',
  'síla',
  'skála',
  'vila',
  'smola',
  'dola',
  'fiala',
  'těla',
  'těl',
  'sil',
  'smysl',
  'úmysl',
  'mysl',
  'výmysl',
  'průmysl',
  'uzel',
  'chvil',
  'chvíl',
  'příval',
  'nával',
  'interval',
  'festival',
  'kanál',
  'kristal',
  'krystal',
  'portál',
  'živel',
  'povel',
  'popel',
  'kabel',
  'kozel',
  'osel',
  'orel',
  'posel',
  'kotel',
  'rozdíl',
  'podíl',
  'manžel',
  'anděl',
  'zcela',
  'docela',
  'dál',
  'jehla',
  'cihla',
  'včela',
  'čela',
  'chvála',
  'perla',
  'truhla',
  'hrdla',
  'světla',
  'kouzla',
  'hesla',
  'čísla',
  'křesla',
  'vesla',
  'másla',
  'řemesla',
  'sídla',
  'jídla',
  'křídla',
  'zrcadla',
  'pravidla',
  'divadla',
  'chodidla',
  'díla',
  'zla',
  'skla',
  'tepla',
]);

const FIRST_PERSON_AUX_RE = /^(?:jsem|bych|abych|kdybych)$/u;
const GENDERED_L_PARTICIPLE_RE =
  /^(?:šla|\p{L}+(?:al|ala|el|ela|ěl|ěla|il|ila|ul|ula|yl|yla|ol|ola|ál|ála|él|éla|íl|íla|ůl|ůla)|\p{L}+[bcdfghkmprstvzš](?:l|la))$/u;
const FORBIDDEN_PUNCTUATION_RE = /[?!/()[\]…]/u;
const ABBREVIATION_RE =
  /(?<!\p{L})(např|atd|tj|apod|tzv|resp|cca|mj|aj)\./iu;
const DOUBLE_BARRELED_RE =
  /(?<!\p{L})(a zároveň|ale i|přestože|a přitom)(?!\p{L})/iu;
const GENDERED_RAD_RE = /(?<!\p{L})(rád|ráda)(?!\p{L})/iu;

/**
 * Validates a Czech Likert statement against Psicothema (2025) psychometric rules,
 * Unicode-preserving Czech negation rules, jargon bans, and gender-neutrality.
 */
export function validateCzechStatement(text: string): StatementValidationResult {
  const errors: string[] = [];

  if (typeof text !== 'string') {
    return {
      valid: false,
      wordCount: 0,
      errors: ['[empty] Statement must be a non-empty string.'],
    };
  }

  // Canonicalize Unicode to NFC while preserving all Czech diacritics intact ('ě' !== 'e')
  const normalized = text.normalize('NFC');
  const trimmed = normalized.trim();
  if (trimmed.length === 0) {
    return {
      valid: false,
      wordCount: 0,
      errors: ['[empty] Statement must be a non-empty string.'],
    };
  }

  if (normalized !== trimmed) {
    errors.push('[whitespace] Statement must not have leading or trailing whitespace.');
  }
  if (/[^\S ]/.test(trimmed)) {
    errors.push(
      '[whitespace] Statement must not contain tabs, line breaks, or non-standard whitespace.',
    );
  }
  if (/\s{2,}/.test(trimmed)) {
    errors.push('[whitespace] Statement must not contain repeated whitespace.');
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  if (wordCount > MAX_STATEMENT_WORDS) {
    errors.push(
      `[word_count] Statement has ${wordCount} words (max ${MAX_STATEMENT_WORDS}).`,
    );
  }

  if (!/^\p{Lu}/u.test(trimmed)) {
    errors.push('[capitalization] Statement must start with an uppercase letter.');
  }

  if (!trimmed.endsWith('.')) {
    errors.push('[punctuation] Statement must end with a period (".").');
  } else if (trimmed.includes('...')) {
    errors.push('[punctuation] Statement must not contain an ellipsis ("...").');
  } else if (trimmed.slice(0, -1).includes('.')) {
    errors.push(
      '[punctuation] Statement must be a single declarative sentence without internal periods.',
    );
  }

  if (FORBIDDEN_PUNCTUATION_RE.test(trimmed)) {
    errors.push(
      '[punctuation] Statement contains forbidden punctuation (?, !, /, parentheses, brackets, or ellipsis).',
    );
  }

  if (ABBREVIATION_RE.test(trimmed)) {
    errors.push('[abbreviation] Statement must not contain abbreviations.');
  }

  if (DOUBLE_BARRELED_RE.test(trimmed)) {
    errors.push(
      '[double_barreled] Statement contains a double-barreled connector.',
    );
  }

  if (GENDERED_RAD_RE.test(trimmed)) {
    errors.push(
      '[gender_neutrality] Avoid gendered "rád/ráda"; use gender-neutral Czech phrasing.',
    );
  }

  // Clause-level 1st-person gendered l-participle detection
  const clauses = trimmed.split(/[,;]/);
  for (const clause of clauses) {
    const clauseTokens = clause.toLowerCase().match(/\p{L}+/gu) ?? [];
    const hasFirstPersonAux = clauseTokens.some((tok) =>
      FIRST_PERSON_AUX_RE.test(tok),
    );
    if (!hasFirstPersonAux) {
      continue;
    }
    for (const tok of clauseTokens) {
      if (
        !NON_PARTICIPLE_L_WORDS.has(tok) &&
        GENDERED_L_PARTICIPLE_RE.test(tok)
      ) {
        errors.push(
          `[gender_neutrality] Detected gendered 1st-person participle "${tok}".`,
        );
      }
    }
  }

  // Unicode-preserving NFC tokenization (diacritics remain composed, never stripped to ASCII)
  const tokens = trimmed.toLowerCase().match(/\p{L}+/gu) ?? [];
  for (const token of tokens) {
    for (const stem of FORBIDDEN_JARGON_STEMS) {
      if (token.includes(stem)) {
        errors.push(
          `[jargon] Forbidden clinical or moralizing term "${token}" (stem "${stem}").`,
        );
        break;
      }
    }

    if (FORBIDDEN_NEGATIVE_PARTICLES.has(token)) {
      errors.push(`[negation_particle] Forbidden Czech negation "${token}".`);
      continue;
    }

    if (FORBIDDEN_NEGATIVE_PRONOUN_RE.test(token)) {
      errors.push(
        `[negation_pronoun] Forbidden negative pronoun/quantifier "${token}".`,
      );
      continue;
    }

    if (FORBIDDEN_PRIVATIVE_WORDS.has(token)) {
      errors.push(
        `[negation_privative] Forbidden privative/minimizing word "${token}".`,
      );
      continue;
    }

    if (token.startsWith('ne') && !ALLOWED_NON_NEGATIVE_NE_WORDS.has(token)) {
      errors.push(
        `[negation_ne_prefix] Disallowed Czech "ne-" prefix word "${token}".`,
      );
    }
  }

  return {
    valid: errors.length === 0,
    wordCount,
    errors,
  };
}

/** Type guard checking whether a value is a valid 5-point Likert integer in [-2, +2]. */
export function isValidLikertValue(value: unknown): value is LikertValue {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= -2 &&
    value <= 2
  );
}

/**
 * Returns true iff questions is a non-empty array and every question.id
 * has an own property in answers with a valid LikertValue (-2..+2).
 */
export function isAssessmentComplete(
  answers: AnswerMap,
  questions: readonly Question[],
): boolean {
  if (!Array.isArray(questions) || questions.length === 0) {
    return false;
  }
  if (!answers || typeof answers !== 'object') {
    return false;
  }
  return questions.every(
    (q) =>
      Object.prototype.hasOwnProperty.call(answers, q.id) &&
      isValidLikertValue(answers[q.id]),
  );
}
