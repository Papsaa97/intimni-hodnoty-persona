import { describe, expect, it } from 'vitest';
import {
  generateCrossAxisInsights,
  type CrossAxisInsight,
} from '../../src/lib/insights';
import { DEFAULT_PERSONAS, matchPersona } from '../../src/lib/personaMatcher';
import { DEFAULT_AXES } from '../../src/lib/scoring';
import {
  AXIS_IDS,
  type AxisId,
  type AxisProfileVector,
  type PersonaMatchResult,
} from '../../src/types/assessment';

const TYKANI_RE = /(?<!\p{L})(tvůj|tvá|tvé|jsi|máš|tě|ti|tebou)(?!\p{L})/iu;
const GENDERED_SINGULAR_RE = /(?<!\p{L})(odvážný|dosáhl|rád|ráda)(?!\p{L})/iu;

function assertValidInsights(insights: CrossAxisInsight[]): void {
  expect(insights.length).toBeGreaterThanOrEqual(1);
  expect(insights.length).toBeLessThanOrEqual(2);

  const ids = new Set<string>();
  const axisIdSet = new Set<string>(AXIS_IDS);

  for (const insight of insights) {
    expect(ids.has(insight.id)).toBe(false);
    ids.add(insight.id);

    expect(insight.title.trim().length).toBeGreaterThan(8);
    expect(insight.body.trim().length).toBeGreaterThan(40);
    expect(insight.title).not.toMatch(/NaN|undefined/);
    expect(insight.body).not.toMatch(/NaN|undefined/);
    expect(insight.relatedAxes.length).toBeGreaterThanOrEqual(1);
    for (const axisId of insight.relatedAxes) {
      expect(axisIdSet.has(axisId)).toBe(true);
    }
  }
}

describe('generateCrossAxisInsights', () => {
  it('reproduces the 2 flagship TTS closing insights for [15, 92, 55, 93, 12] (Velitel rozkoše)', () => {
    const ttsVector: AxisProfileVector = {
      attraction: 15,
      drive: 92,
      dominance: 55,
      exploration: 93,
      affection: 12,
    };

    const match = matchPersona(ttsVector, DEFAULT_PERSONAS);
    expect(match.primary.id).toBe('odvazny-architekt');
    expect(match.primary.name).toBe('Velitel rozkoše');
    expect(match.matchPercent).toBe(83);

    const insights = generateCrossAxisInsights(ttsVector, match, DEFAULT_AXES);
    assertValidInsights(insights);
    expect(insights).toHaveLength(2);

    expect(insights[0].id).toBe('flexibility-dominance');
    expect(insights[0].kind).toBe('mid-range-flexibility');
    expect(insights[0].body).toContain('Velitel rozkoše');
    expect(insights[0].body).toContain('55 %');
    expect(insights[0].body).toContain('45 %');
    expect(insights[0].relatedAxes).toEqual(['dominance']);

    expect(insights[1].id).toBe('contrast-feminine-intense');
    expect(insights[1].kind).toBe('energy-contrast');
    expect(insights[1].body).toContain('85 %');
    expect(insights[1].body).toContain('následn');
    expect(insights[1].relatedAxes).toEqual([
      'attraction',
      'drive',
      'exploration',
      'affection',
    ]);
  });

  it('returns 2 balanced-harmony insights for center [50, 50, 50, 50, 50] without mid-range-flexibility', () => {
    const center: AxisProfileVector = {
      attraction: 50,
      drive: 50,
      dominance: 50,
      exploration: 50,
      affection: 50,
    };
    const match = matchPersona(center, DEFAULT_PERSONAS);
    expect(match.primary.id).toBe('harmonicky-pruvodce');

    const insights = generateCrossAxisInsights(center, match, DEFAULT_AXES);
    assertValidInsights(insights);
    expect(insights).toHaveLength(2);
    expect(insights.map((i) => i.id)).toEqual([
      'harmony-adaptability',
      'harmony-boundaries-aftercare',
    ]);
    expect(insights.every((i) => i.kind === 'balanced-harmony')).toBe(true);
    expect(insights[1].body).toContain('souhlas');
    expect(insights[1].body).toContain('následn');
  });

  it('prioritizes dominance flexibility over drive flexibility when both sit in [40, 60]', () => {
    const vector: AxisProfileVector = {
      attraction: 50,
      drive: 50,
      dominance: 58,
      exploration: 90,
      affection: 15,
    };
    const match = matchPersona(vector, DEFAULT_PERSONAS);
    expect(match.primary.id).not.toBe('harmonicky-pruvodce');

    const insights = generateCrossAxisInsights(vector, match, DEFAULT_AXES);
    assertValidInsights(insights);
    expect(insights[0].id).toBe('flexibility-dominance');
    expect(insights[0].body).toContain('58 %');
    expect(insights[0].body).toContain('42 %');
  });

  it('selects the mid-range axis closest to 50 when dominance lies outside [40, 60]', () => {
    const vector: AxisProfileVector = {
      attraction: 42,
      drive: 51,
      dominance: 85,
      exploration: 88,
      affection: 15,
    };
    const match = matchPersona(vector, DEFAULT_PERSONAS);
    expect(match.primary.id).not.toBe('harmonicky-pruvodce');

    const insights = generateCrossAxisInsights(vector, match, DEFAULT_AXES);
    assertValidInsights(insights);
    expect(insights[0].id).toBe('flexibility-drive');
    expect(insights[0].body).toContain('51 %');
    expect(insights[0].body).toContain('49 %');
  });

  it('produces 2 tailored valid insights for all 12 persona prototypes', () => {
    for (const persona of DEFAULT_PERSONAS) {
      const match = matchPersona(persona.targetProfile, DEFAULT_PERSONAS);
      expect(match.primary.id).toBe(persona.id);

      const insights = generateCrossAxisInsights(
        persona.targetProfile,
        match,
        DEFAULT_AXES,
      );
      assertValidInsights(insights);
      expect(insights).toHaveLength(2);
    }
  });

  it('produces 1 energy-contrast insight for all 32 extreme corners {0, 100}^5 without false flexibility', () => {
    const extremes = [0, 100] as const;
    let cornerCount = 0;

    for (const attraction of extremes) {
      for (const drive of extremes) {
        for (const dominance of extremes) {
          for (const exploration of extremes) {
            for (const affection of extremes) {
              cornerCount += 1;
              const vector: AxisProfileVector = {
                attraction,
                drive,
                dominance,
                exploration,
                affection,
              };
              const match = matchPersona(vector, DEFAULT_PERSONAS);
              const insights = generateCrossAxisInsights(
                vector,
                match,
                DEFAULT_AXES,
              );
              assertValidInsights(insights);
              expect(insights).toHaveLength(1);
              expect(insights[0].kind).toBe('energy-contrast');
            }
          }
        }
      }
    }

    expect(cornerCount).toBe(32);
  });

  it('guarantees 1–2 unique non-empty insights across all 3,125 vectors in {0, 25, 50, 75, 100}^5', () => {
    const levels = [0, 25, 50, 75, 100] as const;
    let totalVectors = 0;

    for (const attraction of levels) {
      for (const drive of levels) {
        for (const dominance of levels) {
          for (const exploration of levels) {
            for (const affection of levels) {
              totalVectors += 1;
              const vector: AxisProfileVector = {
                attraction,
                drive,
                dominance,
                exploration,
                affection,
              };
              const match = matchPersona(vector, DEFAULT_PERSONAS);
              const insights = generateCrossAxisInsights(
                vector,
                match,
                DEFAULT_AXES,
              );
              assertValidInsights(insights);
            }
          }
        }
      }
    }

    expect(totalVectors).toBe(3125);
  });

  it('is deterministic, sanitizes out-of-range/non-finite inputs, and never mutates arguments', () => {
    const dirtyVector: AxisProfileVector = {
      attraction: -20,
      drive: 150,
      dominance: Number.NaN,
      exploration: Number.POSITIVE_INFINITY,
      affection: -0,
    };
    const match = matchPersona(dirtyVector, DEFAULT_PERSONAS);

    const vectorSnapshot = { ...dirtyVector };
    const matchSnapshot = structuredClone(match);
    const axesSnapshot = structuredClone(DEFAULT_AXES);

    const first = generateCrossAxisInsights(dirtyVector, match, DEFAULT_AXES);
    const second = generateCrossAxisInsights(dirtyVector, match, DEFAULT_AXES);

    expect(first).toEqual(second);
    assertValidInsights(first);

    for (const insight of first) {
      expect(insight.body).not.toContain('-20');
      expect(insight.body).not.toContain('150');
      expect(insight.body).not.toContain('Infinity');
    }

    expect(dirtyVector).toEqual(vectorSnapshot);
    expect(match).toEqual(matchSnapshot);
    expect(DEFAULT_AXES).toEqual(axesSnapshot);
  });

  it('enforces locked gender-neutral Czech vykání, standard femininní spelling, and NFC Unicode across all 18 reachable insight IDs', () => {
    const vectors: AxisProfileVector[] = [
      { attraction: 15, drive: 92, dominance: 55, exploration: 93, affection: 12 },
      // All 5 flexibility axes
      { attraction: 85, drive: 48, dominance: 85, exploration: 85, affection: 15 },
      { attraction: 85, drive: 85, dominance: 85, exploration: 53, affection: 15 },
      { attraction: 85, drive: 85, dominance: 85, exploration: 85, affection: 47 },
      { attraction: 54, drive: 85, dominance: 85, exploration: 85, affection: 15 },
      // All 11 contrast rules + all 3 Rule 11 sub-cases
      { attraction: 20, drive: 80, dominance: 80, exploration: 80, affection: 20 },
      { attraction: 80, drive: 20, dominance: 20, exploration: 50, affection: 80 },
      { attraction: 80, drive: 80, dominance: 80, exploration: 80, affection: 20 },
      { attraction: 50, drive: 80, dominance: 80, exploration: 80, affection: 80 },
      { attraction: 50, drive: 50, dominance: 20, exploration: 80, affection: 50 },
      { attraction: 50, drive: 50, dominance: 80, exploration: 50, affection: 80 },
      { attraction: 50, drive: 20, dominance: 50, exploration: 80, affection: 50 },
      { attraction: 50, drive: 20, dominance: 50, exploration: 50, affection: 20 },
      { attraction: 50, drive: 80, dominance: 50, exploration: 20, affection: 50 },
      { attraction: 50, drive: 20, dominance: 50, exploration: 20, affection: 50 },
      { attraction: 50, drive: 80, dominance: 80, exploration: 85, affection: 20 },
      { attraction: 50, drive: 80, dominance: 80, exploration: 85, affection: 55 },
      { attraction: 50, drive: 80, dominance: 80, exploration: 50, affection: 20 },
      ...DEFAULT_PERSONAS.map((p) => p.targetProfile),
    ];

    const extremes = [0, 100] as const;
    for (const attraction of extremes) {
      for (const drive of extremes) {
        for (const dominance of extremes) {
          for (const exploration of extremes) {
            for (const affection of extremes) {
              vectors.push({ attraction, drive, dominance, exploration, affection });
            }
          }
        }
      }
    }

    const seenIds = new Set<string>();
    for (const vector of vectors) {
      const match = matchPersona(vector, DEFAULT_PERSONAS);
      const insights = generateCrossAxisInsights(vector, match, DEFAULT_AXES);

      for (const insight of insights) {
        seenIds.add(insight.id);
        const combined = `${insight.title} ${insight.body}`;
        expect(combined).toBe(combined.normalize('NFC'));
        expect(combined).not.toMatch(TYKANI_RE);
        expect(combined).not.toMatch(GENDERED_SINGULAR_RE);
        expect(combined.toLowerCase()).not.toContain('feminní');
      }
    }

    expect(seenIds.size).toBe(18);
  });

  it('exercises all 11 contrast rules with exact IDs, relatedAxes, and percentage interpolations', () => {
    const cases: Array<{
      label: string;
      vector: AxisProfileVector;
      expectedId: string;
      expectedAxes: AxisId[];
      expectedSubstrings: string[];
    }> = [
      {
        label: 'Rule 1: contrast-feminine-intense',
        vector: { attraction: 20, drive: 80, dominance: 80, exploration: 80, affection: 20 },
        expectedId: 'contrast-feminine-intense',
        expectedAxes: ['attraction', 'drive', 'exploration', 'affection'],
        expectedSubstrings: ['femininní energie (80 %)', 'vysoké intenzitě (80 %)'],
      },
      {
        label: 'Rule 2: contrast-masculine-gentle (dual drive + dominance)',
        vector: { attraction: 80, drive: 20, dominance: 20, exploration: 50, affection: 80 },
        expectedId: 'contrast-masculine-gentle',
        expectedAxes: ['attraction', 'affection', 'drive', 'dominance'],
        expectedSubstrings: ['maskulinní energie (80 %)', 'vztahovosti (80 %)'],
      },
      {
        label: 'Rule 2: contrast-masculine-gentle (dominance only)',
        vector: { attraction: 80, drive: 50, dominance: 20, exploration: 50, affection: 80 },
        expectedId: 'contrast-masculine-gentle',
        expectedAxes: ['attraction', 'affection', 'dominance'],
        expectedSubstrings: ['maskulinní energie (80 %)', 'vztahovosti (80 %)'],
      },
      {
        label: 'Rule 3: contrast-masculine-intense',
        vector: { attraction: 82, drive: 78, dominance: 80, exploration: 84, affection: 25 },
        expectedId: 'contrast-masculine-intense',
        expectedAxes: ['attraction', 'drive', 'exploration', 'affection'],
        expectedSubstrings: ['maskulinní energii (82 %)', 'rytmem touhy (78 %)'],
      },
      {
        label: 'Rule 4: contrast-drive-affection',
        vector: { attraction: 50, drive: 82, dominance: 80, exploration: 80, affection: 79 },
        expectedId: 'contrast-drive-affection',
        expectedAxes: ['drive', 'affection'],
        expectedSubstrings: ['živou touhu (82 %)', 'zakotvení (79 %)'],
      },
      {
        label: 'Rule 5: contrast-submission-exploration',
        vector: { attraction: 50, drive: 50, dominance: 22, exploration: 81, affection: 50 },
        expectedId: 'contrast-submission-exploration',
        expectedAxes: ['dominance', 'exploration'],
        expectedSubstrings: ['experimentovat (81 %)', '78 % pro odevzdání'],
      },
      {
        label: 'Rule 6: contrast-dominance-affection',
        vector: { attraction: 50, drive: 50, dominance: 83, exploration: 50, affection: 77 },
        expectedId: 'contrast-dominance-affection',
        expectedAxes: ['dominance', 'affection'],
        expectedSubstrings: ['vedení (83 %)', 'důvěru (77 %)'],
      },
      {
        label: 'Rule 7: contrast-calm-exploration',
        vector: { attraction: 50, drive: 24, dominance: 50, exploration: 82, affection: 50 },
        expectedId: 'contrast-calm-exploration',
        expectedAxes: ['drive', 'exploration'],
        expectedSubstrings: ['76 % pro klidný rytmus', 'objevovat (82 %)'],
      },
      {
        label: 'Rule 8: contrast-calm-hedonism',
        vector: { attraction: 50, drive: 25, dominance: 50, exploration: 50, affection: 22 },
        expectedId: 'contrast-calm-hedonism',
        expectedAxes: ['drive', 'affection'],
        expectedSubstrings: ['tempo (75 %)', '78 % pro požitkářství'],
      },
      {
        label: 'Rule 9: contrast-drive-traditional',
        vector: { attraction: 50, drive: 84, dominance: 50, exploration: 23, affection: 50 },
        expectedId: 'contrast-drive-traditional',
        expectedAxes: ['drive', 'exploration'],
        expectedSubstrings: ['rytmus touhy (84 %)', '77 % pro ukotvení'],
      },
      {
        label: 'Rule 10: contrast-calm-anchored',
        vector: { attraction: 50, drive: 21, dominance: 50, exploration: 19, affection: 50 },
        expectedId: 'contrast-calm-anchored',
        expectedAxes: ['drive', 'exploration'],
        expectedSubstrings: ['rytmus touhy (79 %)', '81 % pro ukotvení'],
      },
      {
        label: 'Rule 11A: contrast-intense-exploration-hedonism (both exp & hed)',
        vector: { attraction: 50, drive: 80, dominance: 80, exploration: 85, affection: 20 },
        expectedId: 'contrast-intense-exploration-hedonism',
        expectedAxes: ['drive', 'exploration', 'affection'],
        expectedSubstrings: ['touhy (80 %)', 'objevovat (85 %)', 'smyslovou rozkoš (80 %)'],
      },
    ];

    for (const c of cases) {
      const match = matchPersona(c.vector, DEFAULT_PERSONAS);
      const insights = generateCrossAxisInsights(c.vector, match, DEFAULT_AXES);
      assertValidInsights(insights);
      const contrast = insights.find((i) => i.kind === 'energy-contrast');
      expect(contrast, c.label).toBeDefined();
      expect(contrast!.id, c.label).toBe(c.expectedId);
      expect(contrast!.relatedAxes, c.label).toEqual(c.expectedAxes);
      for (const substr of c.expectedSubstrings) {
        expect(contrast!.body, c.label).toContain(substr);
      }
    }
  });

  it('splits Rule 11 copy cleanly across exp-only, hed-only, and both without self-contradiction', () => {
    // Sub-case B: exp >= 61, aff in mid-range (55) -> NO smyslovou rozkoš / požitkářství
    const expOnlyVec: AxisProfileVector = {
      attraction: 50,
      drive: 80,
      dominance: 80,
      exploration: 85,
      affection: 55,
    };
    const expOnlyInsights = generateCrossAxisInsights(
      expOnlyVec,
      matchPersona(expOnlyVec, DEFAULT_PERSONAS),
      DEFAULT_AXES,
    );
    const expContrast = expOnlyInsights.find((i) => i.id === 'contrast-intense-exploration-hedonism')!;
    expect(expContrast).toBeDefined();
    expect(expContrast.relatedAxes).toEqual(['drive', 'exploration']);
    expect(expContrast.title).toContain('tvořivá novost');
    expect(expContrast.body).toContain('80 %');
    expect(expContrast.body).toContain('85 %');
    expect(expContrast.body).not.toMatch(/smyslovou rozkoš|požitkářství/i);

    // Sub-case C: exp = 50 (balanced), aff = 20 (hedonistic) -> NO novost / objevovat
    const hedOnlyVec: AxisProfileVector = {
      attraction: 50,
      drive: 80,
      dominance: 80,
      exploration: 50,
      affection: 20,
    };
    const hedOnlyInsights = generateCrossAxisInsights(
      hedOnlyVec,
      matchPersona(hedOnlyVec, DEFAULT_PERSONAS),
      DEFAULT_AXES,
    );
    expect(hedOnlyInsights.map((i) => i.id)).toEqual([
      'flexibility-exploration',
      'contrast-intense-exploration-hedonism',
    ]);
    const hedContrast = hedOnlyInsights[1];
    expect(hedContrast.relatedAxes).toEqual(['drive', 'affection']);
    expect(hedContrast.title).toContain('smyslová rozkoš');
    expect(hedContrast.title).not.toMatch(/novost/i);
    expect(hedContrast.body).toContain('80 % pro požitkářství');
    expect(hedContrast.body).not.toMatch(/novost|objevovat/i);
  });

  it('exercises all 5 flexibility rules and secondary equal-delta tie-breaking', () => {
    const flexCases: Array<{
      vector: AxisProfileVector;
      expectedId: string;
      expectedAxis: AxisId;
      leftStr: string;
      rightStr: string;
    }> = [
      {
        vector: { attraction: 85, drive: 85, dominance: 52, exploration: 85, affection: 15 },
        expectedId: 'flexibility-dominance',
        expectedAxis: 'dominance',
        leftStr: '52 %',
        rightStr: '48 %',
      },
      {
        vector: { attraction: 85, drive: 48, dominance: 85, exploration: 85, affection: 15 },
        expectedId: 'flexibility-drive',
        expectedAxis: 'drive',
        leftStr: '48 %',
        rightStr: '52 %',
      },
      {
        vector: { attraction: 85, drive: 85, dominance: 85, exploration: 53, affection: 15 },
        expectedId: 'flexibility-exploration',
        expectedAxis: 'exploration',
        leftStr: '53 %',
        rightStr: '47 %',
      },
      {
        vector: { attraction: 85, drive: 85, dominance: 85, exploration: 85, affection: 47 },
        expectedId: 'flexibility-affection',
        expectedAxis: 'affection',
        leftStr: '47 %',
        rightStr: '53 %',
      },
      {
        vector: { attraction: 54, drive: 85, dominance: 85, exploration: 85, affection: 15 },
        expectedId: 'flexibility-attraction',
        expectedAxis: 'attraction',
        leftStr: '54 %',
        rightStr: '46 %',
      },
    ];

    for (const fc of flexCases) {
      const match = matchPersona(fc.vector, DEFAULT_PERSONAS);
      expect(match.primary.id).not.toBe('harmonicky-pruvodce');
      const insights = generateCrossAxisInsights(fc.vector, match, DEFAULT_AXES);
      expect(insights[0].id).toBe(fc.expectedId);
      expect(insights[0].kind).toBe('mid-range-flexibility');
      expect(insights[0].relatedAxes).toEqual([fc.expectedAxis]);
      expect(insights[0].body).toContain(fc.leftStr);
      expect(insights[0].body).toContain(fc.rightStr);
    }

    // Equal-delta tie-break: drive (45, delta=5) vs exploration (55, delta=5) -> drive wins
    const tie1: AxisProfileVector = {
      attraction: 85,
      drive: 45,
      dominance: 85,
      exploration: 55,
      affection: 15,
    };
    expect(
      generateCrossAxisInsights(tie1, matchPersona(tie1, DEFAULT_PERSONAS), DEFAULT_AXES)[0].id,
    ).toBe('flexibility-drive');

    // Equal-delta tie-break: exploration (45, delta=5) vs affection (55, delta=5) -> exploration wins
    const tie2: AxisProfileVector = {
      attraction: 85,
      drive: 85,
      dominance: 85,
      exploration: 45,
      affection: 55,
    };
    expect(
      generateCrossAxisInsights(tie2, matchPersona(tie2, DEFAULT_PERSONAS), DEFAULT_AXES)[0].id,
    ).toBe('flexibility-exploration');
  });

  it('pairs harmonicky-pruvodce with an active energy contrast when present, and handles custom axes & nullish personaMatch', () => {
    const harmonyWithContrast: AxisProfileVector = {
      attraction: 50,
      drive: 62,
      dominance: 50,
      exploration: 38,
      affection: 50,
    };
    const harmonyMatch = matchPersona(harmonyWithContrast, DEFAULT_PERSONAS);
    expect(harmonyMatch.primary.id).toBe('harmonicky-pruvodce');

    const hcInsights = generateCrossAxisInsights(
      harmonyWithContrast,
      harmonyMatch,
      DEFAULT_AXES,
    );
    expect(hcInsights.map((i) => i.id)).toEqual([
      'harmony-adaptability',
      'contrast-drive-traditional',
    ]);

    // Custom subset axes: keeps overlapping axes, falls back to relatedAxes when overlap is empty
    const ttsVector: AxisProfileVector = {
      attraction: 15,
      drive: 92,
      dominance: 55,
      exploration: 93,
      affection: 12,
    };
    const ttsMatch = matchPersona(ttsVector, DEFAULT_PERSONAS);
    const driveOnlyAxes = DEFAULT_AXES.filter((a) => a.id === 'drive');
    const subsetInsights = generateCrossAxisInsights(ttsVector, ttsMatch, driveOnlyAxes);
    expect(subsetInsights[0].relatedAxes).toEqual(['dominance']); // zero overlap -> preserves original
    expect(subsetInsights[1].relatedAxes).toEqual(['drive']); // filtered to known subset

    // Empty axes falls back to canonical AXIS_IDS
    const emptyAxesInsights = generateCrossAxisInsights(ttsVector, ttsMatch, []);
    expect(emptyAxesInsights[1].relatedAxes).toEqual([
      'attraction',
      'drive',
      'exploration',
      'affection',
    ]);

    // Nullish personaMatch defaults safely to harmonicky-pruvodce / Harmonický střed
    const nullMatchInsights = generateCrossAxisInsights(
      { attraction: 50, drive: 50, dominance: 50, exploration: 50, affection: 50 },
      null as unknown as PersonaMatchResult,
      DEFAULT_AXES,
    );
    expect(nullMatchInsights.map((i) => i.id)).toEqual([
      'harmony-adaptability',
      'harmony-boundaries-aftercare',
    ]);
    expect(nullMatchInsights[0].body).toContain('Harmonický střed');
  });
});
