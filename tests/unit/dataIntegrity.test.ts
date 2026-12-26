import { describe, it, expect } from 'vitest';
import * as LucideIcons from 'lucide-react';
import axesData from '../../src/data/axes.json';
import questionsData from '../../src/data/questions.json';
import personasData from '../../src/data/personas.json';
import {
  AXIS_IDS,
  type AnswerMap,
  type AxisDefinition,
  type AxisId,
  type LikertValue,
  type Persona,
  type Question,
} from '../../src/types/assessment';
import {
  MAX_STATEMENT_WORDS,
  isAssessmentComplete,
  isValidLikertValue,
  validateCzechStatement,
} from '../../src/lib/validation';
import { PERSONA_AXIS_WEIGHTS } from '../../src/lib/personaMatcher';

const axes = axesData as AxisDefinition[];
const questions = questionsData as Question[];
const personas = personasData as Persona[];

const EXPECTED_AXIS_SPECS: Record<
  AxisId,
  {
    name: string;
    icon: string;
    leftLabel: string;
    leftHex: string;
    rightLabel: string;
    rightHex: string;
    bands: Array<{ label: string; minScore: number; maxScore: number }>;
  }
> = {
  attraction: {
    name: 'Přitažlivost a energie partnera',
    icon: 'Sparkles',
    leftLabel: 'Maskulinní energie',
    leftHex: '#3B6E9C',
    rightLabel: 'Femininní energie',
    rightHex: '#AE3E60',
    bands: [
      { label: 'Výrazně maskulinní', minScore: 81, maxScore: 100 },
      { label: 'Spíše maskulinní', minScore: 61, maxScore: 80 },
      { label: 'Flexibilní / Vyvážená', minScore: 40, maxScore: 60 },
      { label: 'Spíše femininní', minScore: 20, maxScore: 39 },
      { label: 'Výrazně femininní', minScore: 0, maxScore: 19 },
    ],
  },
  drive: {
    name: 'Rytmus touhy a vzrušivosti',
    icon: 'Flame',
    leftLabel: 'Vysoký drive',
    leftHex: '#B8422C',
    rightLabel: 'Klidný rytmus',
    rightHex: '#297467',
    bands: [
      { label: 'Velmi intenzivní', minScore: 81, maxScore: 100 },
      { label: 'Zvýšený', minScore: 61, maxScore: 80 },
      { label: 'Střední / Proměnlivý', minScore: 40, maxScore: 60 },
      { label: 'Pozvolný', minScore: 20, maxScore: 39 },
      { label: 'Velmi klidný', minScore: 0, maxScore: 19 },
    ],
  },
  dominance: {
    name: 'Dynamika vedení a odevzdání',
    icon: 'Crown',
    leftLabel: 'Vedení / Dominance',
    leftHex: '#9E5C11',
    rightLabel: 'Odevzdání / Submise',
    rightHex: '#5B63A6',
    bands: [
      { label: 'Vůdčí (Dominantní)', minScore: 61, maxScore: 100 },
      { label: 'Flexibilní (Switch)', minScore: 40, maxScore: 60 },
      { label: 'Odevzdaný/á (Submisivní)', minScore: 0, maxScore: 39 },
    ],
  },
  exploration: {
    name: 'Míra objevování a hranic',
    icon: 'Compass',
    leftLabel: 'Experimentální / Objevitelský',
    leftHex: '#854D92',
    rightLabel: 'Tradiční / Ukotvený',
    rightHex: '#2E7D5B',
    bands: [
      { label: 'Odvážný objevitel', minScore: 81, maxScore: 100 },
      { label: 'Hravě zvídavý', minScore: 61, maxScore: 80 },
      { label: 'Vyvážený', minScore: 40, maxScore: 60 },
      { label: 'Klasický', minScore: 20, maxScore: 39 },
      { label: 'Pevně ukotvený', minScore: 0, maxScore: 19 },
    ],
  },
  affection: {
    name: 'Emoční propojení a prožitek',
    icon: 'HeartHandshake',
    leftLabel: 'Vztahovost',
    leftHex: '#B84357',
    rightLabel: 'Požitkářství / Hedonismus',
    rightHex: '#2A7288',
    bands: [
      { label: 'Výhradně vztahový', minScore: 81, maxScore: 100 },
      { label: 'Emočně orientovaný', minScore: 61, maxScore: 80 },
      { label: 'Vyvážený', minScore: 40, maxScore: 60 },
      { label: 'Otevřený prožitkům', minScore: 20, maxScore: 39 },
      { label: 'Smyslový hedonista', minScore: 0, maxScore: 19 },
    ],
  },
};

const EXPECTED_PERSONA_PROFILES: Record<string, Record<AxisId, number>> = {
  'harmonicky-pruvodce': {
    attraction: 50,
    drive: 50,
    dominance: 50,
    exploration: 50,
    affection: 50,
  },
  'odvazny-architekt': {
    attraction: 45,
    drive: 82,
    dominance: 82,
    exploration: 82,
    affection: 24,
  },
  'vasnivy-ochrance': {
    attraction: 40,
    drive: 80,
    dominance: 82,
    exploration: 26,
    affection: 80,
  },
  'hravy-vizionar': {
    attraction: 50,
    drive: 76,
    dominance: 52,
    exploration: 82,
    affection: 78,
  },
  'smyslovy-pozitkar': {
    attraction: 50,
    drive: 82,
    dominance: 50,
    exploration: 28,
    affection: 20,
  },
  'odevzdany-dobrodruh': {
    attraction: 60,
    drive: 80,
    dominance: 18,
    exploration: 82,
    affection: 26,
  },
  'vasnivy-oddany': {
    attraction: 60,
    drive: 78,
    dominance: 18,
    exploration: 26,
    affection: 80,
  },
  'nezny-romantik': {
    attraction: 55,
    drive: 22,
    dominance: 28,
    exploration: 22,
    affection: 86,
  },
  'klidny-strazce': {
    attraction: 40,
    drive: 26,
    dominance: 82,
    exploration: 26,
    affection: 76,
  },
  'tichy-badatel': {
    attraction: 50,
    drive: 24,
    dominance: 50,
    exploration: 82,
    affection: 72,
  },
  'klidny-estet': {
    attraction: 50,
    drive: 24,
    dominance: 24,
    exploration: 78,
    affection: 24,
  },
  'svobodny-pragmatik': {
    attraction: 45,
    drive: 26,
    dominance: 76,
    exploration: 30,
    affection: 22,
  },
};

const HEX_COLOR_RE = /^#[0-9A-F]{6}$/;

describe('axes.json integrity', () => {
  it('defines exactly 5 axes in canonical AXIS_IDS order', () => {
    expect(axes).toHaveLength(5);
    expect(axes.map((a) => a.id)).toEqual([...AXIS_IDS]);
  });

  it('matches exact Czech titles, pole labels, M1 WCAG-AA hexes, verified Lucide icons, and 23 verbatim bands', () => {
    let totalBands = 0;
    const bandIds = new Set<string>();

    for (const axis of axes) {
      const spec = EXPECTED_AXIS_SPECS[axis.id];
      expect(axis.name).toBe(spec.name);
      expect(axis.shortName.trim().length).toBeGreaterThan(0);
      expect(axis.summary.trim().length).toBeGreaterThan(20);
      expect(axis.icon).toBe(spec.icon);
      expect(axis.icon in LucideIcons).toBe(true);

      expect(axis.leftPole.label).toBe(spec.leftLabel);
      expect(axis.leftPole.colorHex).toBe(spec.leftHex);
      expect(axis.leftPole.shortLabel.trim().length).toBeGreaterThan(0);
      expect(axis.leftPole.description.trim().length).toBeGreaterThan(15);

      expect(axis.rightPole.label).toBe(spec.rightLabel);
      expect(axis.rightPole.colorHex).toBe(spec.rightHex);
      expect(axis.rightPole.shortLabel.trim().length).toBeGreaterThan(0);
      expect(axis.rightPole.description.trim().length).toBeGreaterThan(15);

      expect(axis.bands).toHaveLength(spec.bands.length);
      totalBands += axis.bands.length;

      axis.bands.forEach((band, idx) => {
        const expectedBand = spec.bands[idx];
        expect(band.label).toBe(expectedBand.label);
        expect(band.minScore).toBe(expectedBand.minScore);
        expect(band.maxScore).toBe(expectedBand.maxScore);
        expect(band.comment.trim().length).toBeGreaterThan(80);
        expect(bandIds.has(band.id)).toBe(false);
        bandIds.add(band.id);
      });
    }

    expect(totalBands).toBe(23);
  });

  it('partitions all 101 integers [0..100] with zero gaps and zero overlaps on every axis', () => {
    for (const axis of axes) {
      for (let score = 0; score <= 100; score += 1) {
        const matches = axis.bands.filter(
          (b) => score >= b.minScore && score <= b.maxScore,
        );
        expect(matches, `${axis.id} score ${score}`).toHaveLength(1);
      }
    }
  });

  it('uses NFC Unicode normalization with no stray non-Czech diacritics', () => {
    const serialized = JSON.stringify(axes);
    expect(serialized).toBe(serialized.normalize('NFC'));
    expect(serialized).not.toContain('\u0115'); // no Latin small letter e with breve
  });
});

describe('questions.json psychometric & Psicothema (2025) integrity', () => {
  it('contains exactly 40 unique questions ordered 1..40 with unique texts', () => {
    expect(questions).toHaveLength(40);
    const ids = new Set(questions.map((q) => q.id));
    const texts = new Set(questions.map((q) => q.text));
    expect(ids.size).toBe(40);
    expect(texts.size).toBe(40);

    questions.forEach((q, idx) => {
      const expectedId = `q${String(idx + 1).padStart(2, '0')}`;
      expect(q.id).toBe(expectedId);
      expect(q.order).toBe(idx + 1);
      expect(AXIS_IDS).toContain(q.axis);
      expect(q.targetPole === 'left' ? 1 : -1).toBe(q.direction);
    });
  });

  it('maintains strict 4 left (+1) + 4 right (-1) balance per axis and exact 2+2 split-half balance', () => {
    for (const axisId of AXIS_IDS) {
      const axisItems = questions.filter((q) => q.axis === axisId);
      expect(axisItems).toHaveLength(8);
      expect(axisItems.filter((q) => q.direction === 1)).toHaveLength(4);
      expect(axisItems.filter((q) => q.direction === -1)).toHaveLength(4);

      const firstHalf = axisItems.filter((q) => q.order <= 20);
      const secondHalf = axisItems.filter((q) => q.order > 20);
      expect(firstHalf.filter((q) => q.direction === 1)).toHaveLength(2);
      expect(firstHalf.filter((q) => q.direction === -1)).toHaveLength(2);
      expect(secondHalf.filter((q) => q.direction === 1)).toHaveLength(2);
      expect(secondHalf.filter((q) => q.direction === -1)).toHaveLength(2);
    }
  });

  it('enforces stratified fixed shuffled order: zero adjacent same-axis, 5-axis blocks, max 2 consecutive same direction', () => {
    for (let i = 1; i < questions.length; i += 1) {
      expect(questions[i].axis).not.toBe(questions[i - 1].axis);
    }

    const blockSignatures = new Set<string>();
    for (let blockStart = 0; blockStart < 40; blockStart += 5) {
      const blockAxes = questions
        .slice(blockStart, blockStart + 5)
        .map((q) => q.axis);
      expect(new Set(blockAxes).size).toBe(5);
      blockSignatures.add(blockAxes.join(','));
    }
    expect(blockSignatures.size).toBe(8);

    let maxDirRun = 1;
    let currentDirRun = 1;
    for (let i = 1; i < questions.length; i += 1) {
      if (questions[i].direction === questions[i - 1].direction) {
        currentDirRun += 1;
        maxDirRun = Math.max(maxDirRun, currentDirRun);
      } else {
        currentDirRun = 1;
      }
    }
    expect(maxDirRun).toBeLessThanOrEqual(2);
  });

  it('passes validateCzechStatement on all 40 statements with <= 20 words and zero errors', () => {
    for (const q of questions) {
      const result = validateCzechStatement(q.text);
      expect(result.valid, `${q.id}: ${result.errors.join('; ')}`).toBe(true);
      expect(result.errors).toEqual([]);
      expect(result.wordCount).toBeLessThanOrEqual(MAX_STATEMENT_WORDS);
      expect(result.wordCount).toBeGreaterThanOrEqual(8);
    }
  });
});

describe('validation.ts statement & answer validation rules', () => {
  it('accepts valid Czech statements including ně- words, allowed ne- words, and bezpečí/bezprostřední', () => {
    const validStatements = [
      'Každodenní něha a něžný dotek prohlubují mou důvěru.',
      'Při blízkosti se s důvěrou nechávám vést partnerem nebo partnerkou.',
      'Citové bezpečí a bezprostřední radost pro mě tvoří pevný základ.',
      'Když jsem v klidu, tento styl blízkosti mi nejraději vyhovuje.',
      'Když jsem v bezpečí, síla prožitku přirozeně roste.',
      'Někdy dávám přednost pomalému naladění před rychlou jiskrou.',
      'Některé chvíle a někteří lidé přinášejí hluboký klid.',
    ];

    for (const text of validStatements) {
      const result = validateCzechStatement(text);
      expect(result.valid, `${text} -> ${result.errors.join('; ')}`).toBe(true);
      expect(result.errors).toEqual([]);
    }
  });

  it('rejects Czech negations, negative pronouns, privatives, and lexicalized ne- adjectives', () => {
    const invalidNegations = [
      'Nemám zájem o rychlé sblížení.',
      'Nechci v intimitě spěchat.',
      'Nikdy nevyhledávám nové podněty.',
      'Nikomu hned nesvěřuji své fantazie.',
      'Žádné nové experimenty mě nelákají.',
      'Bez hluboké důvěry se uvolňuji pomalu.',
      'Nedokážu se uvolnit v rušném prostředí.',
      'Lákají mě neobvyklé a netradiční zážitky.',
      'Nejsem typem pro rychlé sblížení.',
      'Ani v dlouhém vztahu nevyhledávám změny.',
      'Vůbec mi vyhovuje pomalý rytmus.',
      'Nerušené soukromí a nečekaný dotek mě potěší.',
    ];

    for (const text of invalidNegations) {
      const result = validateCzechStatement(text);
      expect(result.valid, `Expected rejection for: "${text}"`).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    }
  });

  it('rejects >20 words, bad punctuation, slashes, abbreviations, double-barreled connectors, jargon, and gendered phrasing', () => {
    const invalidStatements = [
      'Jedna dva tři čtyři pět šest sedm osm devět deset jedenáct dvanáct třináct čtrnáct patnáct šestnáct sedmnáct osmnáct devatenáct dvacet jedenadvacet.',
      'malé písmeno na začátku věty.',
      'Chybí tečka na konci věty',
      'Otazník na konci tvrzení?',
      'Vykřičník na konci tvrzení!',
      'Dvě věty zde. Druhá věta tady.',
      'Rád/a zkouším nové podněty v blízkosti.',
      'Ráda zkouším nové podněty v blízkosti.',
      'Vždy jsem chtěl určovat tempo blízkosti.',
      'Cítím bezpečí, abych si blízkost užíval naplno.',
      'Mám v oblibě např. klidnou hudbu při sblížení.',
      'Oceňuji klidné tempo a zároveň silné vzrušení.',
      'Mé libido a excitace reagují rychle na dotek.',
      'BDSM a kinky podněty patří k mému objevování.',
      'Chci vědět, co je v intimitě normální.',
      '  Úvodní mezera v tvrzení.',
      '',
    ];

    for (const text of invalidStatements) {
      const result = validateCzechStatement(text);
      expect(result.valid, `Expected rejection for: "${text}"`).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    }
  });

  it('canonicalizes NFD Unicode to NFC without false rejections or forbidden-word bypasses (V-1)', () => {
    const validNfd = 'Ne\u030cžný dotek mi přináší klid.';
    const validNfdResult = validateCzechStatement(validNfd);
    expect(validNfdResult.valid, validNfdResult.errors.join('; ')).toBe(true);
    expect(validNfdResult.errors).toEqual([]);

    for (const q of questions) {
      const nfdResult = validateCzechStatement(q.text.normalize('NFD'));
      expect(
        nfdResult.valid,
        `${q.id} (NFD): ${nfdResult.errors.join('; ')}`,
      ).toBe(true);
      expect(nfdResult.errors).toEqual([]);
    }

    const forbiddenNfdAttempts = [
      'Žádný tlak mi vyhovuje.'.normalize('NFD'),
      'S nikým sdílím tajemství.'.normalize('NFD'),
      'Vůbec cítím radost.'.normalize('NFD'),
      'Stěží vnímám tempo.'.normalize('NFD'),
      'Rád vedu tempo.'.normalize('NFD'),
      'Tento směr je špatný.'.normalize('NFD'),
      'Mám silný fetiš na doteky.'.normalize('NFD'),
    ];

    for (const text of forbiddenNfdAttempts) {
      const result = validateCzechStatement(text);
      expect(result.valid, `Expected NFD rejection for: "${text}"`).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    }
  });

  it('detects short-stem and strong consonant+l/la 1st-person past participles while allowing neutral -l/-la nouns (V-2)', () => {
    const genderedPastStatements = [
      'Byla jsem uvolněná v klidném tempu.',
      'Byl jsem v klidu při sblížení.',
      'Měl jsem chuť na dlouhou předehru.',
      'Měla jsem chuť na dlouhou předehru.',
      'Šel jsem do blízkosti naplno.',
      'Šla jsem do blízkosti naplno.',
      'Dal jsem přednost pomalému rytmu.',
      'Žila jsem s pocitem důvěry.',
      'Bál jsem se ztráty souladu.',
      'Vzal jsem iniciativu do rukou.',
      'Vedl jsem společný rytmus blízkosti.',
      'Vedla jsem společný rytmus blízkosti.',
      'Mohl jsem se naplno uvolnit.',
      'Mohla jsem se naplno uvolnit.',
      'Řekl jsem nahlas své přání.',
      'Nesl jsem zodpovědnost za tempo.',
      'Jedl jsem v klidu při večeři.',
      'Četl jsem jemné signály protějšku.',
      'Zvládl jsem udržet klidné tempo.',
      'Rozhodla jsem se pro nové tempo.',
      'Pomohla jsem vytvořit bezpečí.',
      'Dotkl jsem se jemně ruky.',
      'Nadchla jsem se pro společnou hru.',
      'Přišla jsem s otevřenou myslí.',
    ];

    for (const text of genderedPastStatements) {
      const result = validateCzechStatement(text);
      expect(result.valid, `Expected gendered participle rejection for: "${text}"`).toBe(false);
      expect(
        result.errors.some((e) => e.startsWith('[gender_neutrality]')),
        `Expected [gender_neutrality] for "${text}", got: ${result.errors.join('; ')}`,
      ).toBe(true);
    }

    const neutralLWordStatements = [
      'Když jsem v klidu, styl blízkosti mi vyhovuje.',
      'Když jsem v klidu a styl blízkosti mi vyhovuje, roste má touha.',
      'Když jsem v bezpečí, síla prožitku přirozeně roste.',
      'Když jsem v bezpečí a síla prožitku roste, cítím radost.',
      'Když jsem v klidu, má mysl a smysl pro rytmus sílí.',
      'Když jsem v klidu a má mysl i smysl pro rytmus sílí, cítím radost.',
      'Když jsem v náručí, vnímání těla mě naplňuje.',
      'Když jsem v náručí a vnímání těla mě naplňuje, cítím soulad.',
      'Když jsem zcela v přítomném okamžiku, vnímám kouzla světla a tepla.',
    ];

    for (const text of neutralLWordStatements) {
      const result = validateCzechStatement(text);
      expect(result.valid, `${text} -> ${result.errors.join('; ')}`).toBe(true);
      expect(result.errors).toEqual([]);
    }
  });

  it('rejects single embedded tabs, line breaks, and non-breaking spaces (V-3)', () => {
    const badWhitespaceStatements = [
      'Klidná\tblízkost mě naplňuje.',
      'Klidná\nblízkost mě naplňuje.',
      'Klidná\rblízkost mě naplňuje.',
      'Klidná\u00a0blízkost mě naplňuje.',
    ];

    for (const text of badWhitespaceStatements) {
      const result = validateCzechStatement(text);
      expect(result.valid, `Expected whitespace rejection for: ${JSON.stringify(text)}`).toBe(false);
      expect(
        result.errors.some((e) => e.startsWith('[whitespace]')),
        `Expected [whitespace] for ${JSON.stringify(text)}, got: ${result.errors.join('; ')}`,
      ).toBe(true);
    }
  });

  it('rejects Czech negative particles nikoli/nikoliv and negative adverbs odnikud/nikterak (V-4)', () => {
    const additionalNegatives = [
      'Hledám hloubku, nikoli rychlost.',
      'Hledám hloubku, nikoliv rychlost.',
      'Touha přichází odnikud zvenčí.',
      'Tlak mi nikterak pomáhá.',
      'Nikterou cestou tlak pomáhá.',
      'Nikteří lidé hledají spěch.',
    ];

    for (const text of additionalNegatives) {
      const result = validateCzechStatement(text);
      expect(result.valid, `Expected negation rejection for: "${text}"`).toBe(false);
      expect(
        result.errors.some(
          (e) =>
            e.startsWith('[negation_particle]') ||
            e.startsWith('[negation_pronoun]'),
        ),
        `Expected negation error for "${text}", got: ${result.errors.join('; ')}`,
      ).toBe(true);
    }
  });

  it('verifies Czech copy regressions in axes.json and personas.json stay resolved', () => {
    const driveAxis = axes.find((a) => a.id === 'drive');
    const elevatedBand = driveAxis?.bands.find((b) => b.id === 'drive-elevated');
    expect(elevatedBand?.comment).toContain('zdrojem vitality a dobré nálady');
    expect(elevatedBand?.comment).not.toContain('zdrojem blízkosti');

    const vasnivyOddany = personas.find((p) => p.id === 'vasnivy-oddany');
    const serializedPersona = JSON.stringify(vasnivyOddany);
    expect(serializedPersona).toContain('neoslabuje');
    expect(serializedPersona).not.toContain('neposlabuje');

    const velitel = personas.find((p) => p.id === 'odvazny-architekt');
    expect(velitel?.name).toBe('Velitel rozkoše');
    const velitelChallenges =
      velitel?.challengesAndSolutions.map((c) => c.challenge).join(' ') ?? '';
    expect(velitelChallenges).toContain('Riziko zahlcujícího tempa');
    expect(velitelChallenges).toContain('Zanedbávání jemnější stránky');
    expect(velitelChallenges).toContain('Rozmazané hranice při objevování');

    const serializedPersonas = JSON.stringify(personas);
    expect(serializedPersonas).toBe(serializedPersonas.normalize('NFC'));
    expect(serializedPersonas).not.toContain('\u0115');
    expect(serializedPersonas.toLowerCase()).not.toContain('feminní');

    const serializedAxes = JSON.stringify(axes);
    expect(serializedAxes).toBe(serializedAxes.normalize('NFC'));
    expect(serializedAxes).not.toContain('\u0115');
    expect(serializedAxes.toLowerCase()).not.toContain('feminní');
    expect(axes.find((a) => a.id === 'attraction')?.summary).toContain('nejde jen o pohlaví');
    expect(axes.find((a) => a.id === 'drive')?.summary).toContain('proměnlivý rytmus');
    expect(axes.find((a) => a.id === 'dominance')?.summary).toContain('nejsou o hierarchii');
    expect(axes.find((a) => a.id === 'exploration')?.summary).toContain('svobodu volby');
    expect(axes.find((a) => a.id === 'affection')?.summary).toContain('doplňují');
  });

  it('validates Likert values and full assessment completion accurately', () => {
    expect(isValidLikertValue(-2)).toBe(true);
    expect(isValidLikertValue(0)).toBe(true);
    expect(isValidLikertValue(2)).toBe(true);
    expect(isValidLikertValue(-3)).toBe(false);
    expect(isValidLikertValue(3)).toBe(false);
    expect(isValidLikertValue(0.5)).toBe(false);
    expect(isValidLikertValue(Number.NaN)).toBe(false);
    expect(isValidLikertValue('1')).toBe(false);

    const completeAnswers: AnswerMap = {};
    for (const q of questions) {
      completeAnswers[q.id] = 0;
    }
    expect(isAssessmentComplete(completeAnswers, questions)).toBe(true);

    const missingOne = { ...completeAnswers };
    delete missingOne.q40;
    expect(isAssessmentComplete(missingOne, questions)).toBe(false);

    const invalidValue = {
      ...completeAnswers,
      q10: 3 as unknown as LikertValue,
    };
    expect(isAssessmentComplete(invalidValue, questions)).toBe(false);

    const floatValue = {
      ...completeAnswers,
      q10: 1.5 as unknown as LikertValue,
    };
    expect(isAssessmentComplete(floatValue, questions)).toBe(false);

    expect(isAssessmentComplete({}, questions)).toBe(false);
    expect(isAssessmentComplete(completeAnswers, [])).toBe(false);

    const protoQuestion: Question = {
      id: 'toString',
      order: 1,
      axis: 'drive',
      targetPole: 'left',
      direction: 1,
      text: 'Testovací věta.',
    };
    expect(isAssessmentComplete({}, [protoQuestion])).toBe(false);

    // Additional Likert & completion edge cases (Tier 5)
    expect(isValidLikertValue(-1)).toBe(true);
    expect(isValidLikertValue(1)).toBe(true);
    expect(isValidLikertValue(-0)).toBe(true);
    expect(isValidLikertValue(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isValidLikertValue(Number.NEGATIVE_INFINITY)).toBe(false);
    expect(isValidLikertValue(null)).toBe(false);
    expect(isValidLikertValue(undefined)).toBe(false);
    expect(isValidLikertValue({})).toBe(false);

    expect(
      isAssessmentComplete(null as unknown as AnswerMap, questions),
    ).toBe(false);
    expect(
      isAssessmentComplete(completeAnswers, null as unknown as Question[]),
    ).toBe(false);
    expect(
      isAssessmentComplete(
        { ...completeAnswers, q10: Number.NaN as unknown as LikertValue },
        questions,
      ),
    ).toBe(false);
    expect(
      isAssessmentComplete(
        {
          ...completeAnswers,
          q10: Number.POSITIVE_INFINITY as unknown as LikertValue,
        },
        questions,
      ),
    ).toBe(false);
  });

  it('enforces statement boundary cases: non-string, whitespace, ellipses, brackets, and exact 20-word vs 21-word threshold', () => {
    // Non-string inputs
    for (const nonStr of [null, undefined, 123, {}]) {
      const res = validateCzechStatement(nonStr as unknown as string);
      expect(res.valid).toBe(false);
      expect(res.wordCount).toBe(0);
    }

    // Whitespace-only, trailing space, repeated internal space, ellipses, parentheses/brackets
    const edgeInvalid = [
      '   ',
      '\t\n',
      'Klidná blízkost. ',
      'Klidná  blízkost.',
      'Klidná blízkost...',
      'Klidná blízkost…',
      'Klidná (tichá) blízkost.',
      'Klidná [tichá] blízkost.',
    ];
    for (const text of edgeInvalid) {
      const res = validateCzechStatement(text);
      expect(res.valid, `Expected rejection for ${JSON.stringify(text)}`).toBe(false);
      expect(res.errors.length).toBeGreaterThan(0);
    }

    // Exact 20-word boundary MUST pass
    const exact20Words =
      'Jedna dva tři čtyři pět šest sedm osm devět deset jedenáct dvanáct třináct čtrnáct patnáct šestnáct sedmnáct osmnáct devatenáct dvacet.';
    const res20 = validateCzechStatement(exact20Words);
    expect(res20.wordCount).toBe(20);
    expect(res20.valid, res20.errors.join('; ')).toBe(true);
    expect(res20.errors).toEqual([]);

    // 21 words MUST fail with [word_count]
    const words21 =
      'Jedna dva tři čtyři pět šest sedm osm devět deset jedenáct dvanáct třináct čtrnáct patnáct šestnáct sedmnáct osmnáct devatenáct dvacet jedenadvacet.';
    const res21 = validateCzechStatement(words21);
    expect(res21.wordCount).toBe(21);
    expect(res21.valid).toBe(false);
    expect(res21.errors.some((e) => e.startsWith('[word_count]'))).toBe(true);
  });
});

describe('personas.json BlossomUp & geometric integrity', () => {
  it('defines 12 distinct personas with harmonicky-pruvodce at index 0 and exact targetProfile vectors', () => {
    expect(personas).toHaveLength(12);
    expect(personas[0].id).toBe('harmonicky-pruvodce');

    const ids = new Set<string>();
    const names = new Set<string>();
    const icons = new Set<string>();
    const colors = new Set<string>();
    const axisIcons = new Set(axes.map((a) => a.icon));

    for (const p of personas) {
      expect(ids.has(p.id)).toBe(false);
      ids.add(p.id);

      expect(names.has(p.name)).toBe(false);
      names.add(p.name);

      expect(p.icon in LucideIcons).toBe(true);
      expect(icons.has(p.icon)).toBe(false);
      expect(axisIcons.has(p.icon)).toBe(false);
      icons.add(p.icon);

      expect(HEX_COLOR_RE.test(p.accentColor)).toBe(true);
      expect(colors.has(p.accentColor)).toBe(false);
      colors.add(p.accentColor);

      expect(p.subtitle.trim().length).toBeGreaterThan(15);
      expect(p.profileSummary.trim().length).toBeGreaterThan(40);
      expect(p.description.trim().length).toBeGreaterThan(150);

      expect(p.priorities.length).toBeGreaterThanOrEqual(3);
      expect(p.priorities.length).toBeLessThanOrEqual(4);
      for (const item of p.priorities) {
        expect(item.trim().length).toBeGreaterThan(15);
      }

      expect(p.challengesAndSolutions.length).toBeGreaterThanOrEqual(2);
      expect(p.challengesAndSolutions.length).toBeLessThanOrEqual(3);
      for (const pair of p.challengesAndSolutions) {
        expect(pair.challenge.trim().length).toBeGreaterThan(25);
        expect(pair.solution.trim().length).toBeGreaterThan(25);
      }

      const expectedVec = EXPECTED_PERSONA_PROFILES[p.id];
      expect(expectedVec, `Unexpected persona id ${p.id}`).toBeDefined();
      for (const axisId of AXIS_IDS) {
        const val = p.targetProfile[axisId];
        expect(Number.isInteger(val)).toBe(true);
        expect(val).toBeGreaterThanOrEqual(0);
        expect(val).toBeLessThanOrEqual(100);
        expect(val).toBe(expectedVec[axisId]);
      }
    }
  });

  it('maintains strong pairwise separation (>= 45 weighted Euclidean distance across all 66 pairs)', () => {
    let minDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < personas.length; i += 1) {
      for (let j = i + 1; j < personas.length; j += 1) {
        let sumSq = 0;
        for (const axisId of AXIS_IDS) {
          const d =
            personas[i].targetProfile[axisId] -
            personas[j].targetProfile[axisId];
          sumSq += PERSONA_AXIS_WEIGHTS[axisId] * d * d;
        }
        const dist = Math.sqrt(sumSq);
        if (dist < minDist) {
          minDist = dist;
        }
      }
    }
    expect(minDist).toBeGreaterThanOrEqual(45);
  });
});
