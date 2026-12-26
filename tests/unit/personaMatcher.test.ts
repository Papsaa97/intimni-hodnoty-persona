import { describe, it, expect } from 'vitest';
import {
  BEHAVIORAL_AXIS_IDS,
  DEFAULT_PERSONAS,
  MAX_WEIGHTED_DISTANCE,
  PERSONA_AXIS_WEIGHTS,
  matchPersona,
} from '../../src/lib/personaMatcher';
import type { AxisProfileVector, Persona } from '../../src/types/assessment';

function makeSyntheticPersona(
  id: string,
  targetProfile: AxisProfileVector,
): Persona {
  return {
    id,
    name: id,
    subtitle: 'Synthetic subtitle',
    accentColor: '#0B784E',
    icon: 'Scale',
    targetProfile,
    profileSummary: 'Synthetic profile summary.',
    description: 'Synthetic description.',
    priorities: ['Priority 1', 'Priority 2', 'Priority 3'],
    challengesAndSolutions: [
      { challenge: 'Challenge 1', solution: 'Solution 1' },
      { challenge: 'Challenge 2', solution: 'Solution 2' },
    ],
  };
}

describe('personaMatcher constants', () => {
  it('exposes exact weights and maximum theoretical weighted distance', () => {
    expect(PERSONA_AXIS_WEIGHTS).toEqual({
      attraction: 0.2,
      drive: 1.0,
      dominance: 1.0,
      exploration: 1.0,
      affection: 1.0,
    });
    expect(BEHAVIORAL_AXIS_IDS).toEqual([
      'drive',
      'dominance',
      'exploration',
      'affection',
    ]);
    expect(MAX_WEIGHTED_DISTANCE).toBeCloseTo(Math.sqrt(4.2) * 100, 10);
  });
});

describe('matchPersona self-matching & attraction invariance', () => {
  it('matches all 12 prototypes to themselves with distance 0 and matchPercent 100', () => {
    for (const persona of DEFAULT_PERSONAS) {
      const result = matchPersona(persona.targetProfile, DEFAULT_PERSONAS);
      expect(result.primary.id).toBe(persona.id);
      expect(result.distance).toBe(0);
      expect(Object.is(result.distance, 0)).toBe(true);
      expect(result.matchPercent).toBe(100);
      expect(result.rankedMatches).toHaveLength(12);
      expect(result.secondary.persona.id).toBe(result.rankedMatches[1].persona.id);
      expect(result.secondary.persona.id).not.toBe(result.primary.id);
    }
  });

  it('preserves behavioral archetype across extreme attraction shifts (0..100)', () => {
    const highMasculine = matchPersona({
      attraction: 95,
      drive: 50,
      dominance: 50,
      exploration: 50,
      affection: 50,
    });
    expect(highMasculine.primary.id).toBe('harmonicky-pruvodce');
    expect(highMasculine.matchPercent).toBe(90);

    const highFeminine = matchPersona({
      attraction: 5,
      drive: 50,
      dominance: 50,
      exploration: 50,
      affection: 50,
    });
    expect(highFeminine.primary.id).toBe('harmonicky-pruvodce');
    expect(highFeminine.matchPercent).toBe(90);

    for (let attraction = 0; attraction <= 100; attraction += 1) {
      const res = matchPersona({
        attraction,
        drive: 50,
        dominance: 50,
        exploration: 50,
        affection: 50,
      });
      expect(res.primary.id).toBe('harmonicky-pruvodce');
      expect(res.matchPercent).toBeGreaterThanOrEqual(89);
    }
  });
});

describe('matchPersona full 5D coverage & reachability', () => {
  it('resolves all 32 extreme corners {0, 100}^5 with zero undefined states and covers all 11 outer personas', () => {
    const matchedIds = new Set<string>();
    const values = [0, 100];

    for (const attraction of values) {
      for (const drive of values) {
        for (const dominance of values) {
          for (const exploration of values) {
            for (const affection of values) {
              const res = matchPersona({
                attraction,
                drive,
                dominance,
                exploration,
                affection,
              });
              expect(res.primary).toBeDefined();
              expect(res.secondary).toBeDefined();
              expect(res.matchPercent).toBeGreaterThanOrEqual(56);
              expect(res.matchPercent).toBeLessThanOrEqual(100);
              matchedIds.add(res.primary.id);
            }
          }
        }
      }
    }

    expect(matchedIds.size).toBe(11);
    expect(matchedIds.has('harmonicky-pruvodce')).toBe(false);
  });

  it('covers the dense 6^5 = 7,776 grid over {0, 20, 40, 60, 80, 100}^5 with zero undefined states and all 12 personas reachable', () => {
    const grid = [0, 20, 40, 60, 80, 100];
    const counts = new Map<string, number>();
    let totalPoints = 0;
    let minMatchPercent = 100;

    for (const attraction of grid) {
      for (const drive of grid) {
        for (const dominance of grid) {
          for (const exploration of grid) {
            for (const affection of grid) {
              const res = matchPersona({
                attraction,
                drive,
                dominance,
                exploration,
                affection,
              });
              totalPoints += 1;
              expect(res.primary).toBeDefined();
              expect(res.rankedMatches).toHaveLength(12);
              expect(Number.isInteger(res.matchPercent)).toBe(true);
              expect(res.matchPercent).toBeGreaterThanOrEqual(56);
              expect(res.matchPercent).toBeLessThanOrEqual(100);
              if (res.matchPercent < minMatchPercent) {
                minMatchPercent = res.matchPercent;
              }
              for (let i = 1; i < res.rankedMatches.length; i += 1) {
                expect(res.rankedMatches[i].distance).toBeGreaterThanOrEqual(
                  res.rankedMatches[i - 1].distance - 1e-9,
                );
              }
              counts.set(
                res.primary.id,
                (counts.get(res.primary.id) ?? 0) + 1,
              );
            }
          }
        }
      }
    }

    expect(totalPoints).toBe(7776);
    expect(counts.size).toBe(12);
    expect(minMatchPercent).toBe(56);
    for (const persona of DEFAULT_PERSONAS) {
      expect(counts.get(persona.id) ?? 0).toBeGreaterThan(0);
    }
  });
});

describe('matchPersona 3-level deterministic tie-breaking', () => {
  const center: AxisProfileVector = {
    attraction: 50,
    drive: 50,
    dominance: 50,
    exploration: 50,
    affection: 50,
  };

  it('Level 2: breaks equal weighted Euclidean distance using lower 4-axis behavioral L1 distance', () => {
    // Both have wDistSq = 400 (distance = 20), but personaB has behavioralL1 = 20 < 40
    const personaA = makeSyntheticPersona('a-spread', {
      attraction: 50,
      drive: 60,
      dominance: 60,
      exploration: 60,
      affection: 60,
    });
    const personaB = makeSyntheticPersona('b-focused', {
      attraction: 50,
      drive: 70,
      dominance: 50,
      exploration: 50,
      affection: 50,
    });

    const result = matchPersona(center, [personaA, personaB]);
    expect(result.primary.id).toBe('b-focused');
    expect(result.secondary.persona.id).toBe('a-spread');
    expect(result.distance).toBeCloseTo(20, 10);

    // Attraction trade-off: both have wDistSq = 100 (d = 10), personaD has behavioralL1 = 6 < 10
    const personaC = makeSyntheticPersona('c-behavioral-only', {
      attraction: 50,
      drive: 60,
      dominance: 50,
      exploration: 50,
      affection: 50,
    });
    const personaD = makeSyntheticPersona('d-attraction-offset', {
      attraction: 70,
      drive: 54,
      dominance: 52,
      exploration: 50,
      affection: 50,
    });

    const result2 = matchPersona(center, [personaC, personaD]);
    expect(result2.primary.id).toBe('d-attraction-offset');
    expect(result2.distance).toBeCloseTo(10, 10);
  });

  it('Level 3: breaks exact distance + L1 ties deterministically by catalog order index', () => {
    const personaE = makeSyntheticPersona('e-first', {
      attraction: 50,
      drive: 70,
      dominance: 50,
      exploration: 50,
      affection: 50,
    });
    const personaF = makeSyntheticPersona('f-second', {
      attraction: 50,
      drive: 30,
      dominance: 50,
      exploration: 50,
      affection: 50,
    });

    expect(matchPersona(center, [personaE, personaF]).primary.id).toBe('e-first');
    expect(matchPersona(center, [personaF, personaE]).primary.id).toBe('f-second');

    // Real-catalog exact Level 3 tie: odevzdany-dobrodruh (idx 5) vs vasnivy-oddany (idx 6)
    const realTie = matchPersona(
      {
        attraction: 60,
        drive: 100,
        dominance: 20,
        exploration: 60,
        affection: 60,
      },
      DEFAULT_PERSONAS,
    );
    expect(realTie.primary.id).toBe('odevzdany-dobrodruh');
    expect(realTie.secondary.persona.id).toBe('vasnivy-oddany');
    expect(realTie.distance).toBeCloseTo(realTie.secondary.distance, 10);
  });
});

describe('matchPersona defensive guards & purity', () => {
  it('clamps out-of-range coordinates into [0, 100] and maps non-finite coordinates to 50', () => {
    const clamped = matchPersona({
      attraction: -50,
      drive: 150,
      dominance: 180,
      exploration: 200,
      affection: -10,
    });
    const exactBounds = matchPersona({
      attraction: 0,
      drive: 100,
      dominance: 100,
      exploration: 100,
      affection: 0,
    });
    expect(clamped.primary.id).toBe(exactBounds.primary.id);
    expect(clamped.distance).toBe(exactBounds.distance);
    expect(clamped.matchPercent).toBe(exactBounds.matchPercent);

    const nonFinite = matchPersona({
      attraction: Number.NaN,
      drive: Number.POSITIVE_INFINITY,
      dominance: Number.NEGATIVE_INFINITY,
      exploration: Number.NaN,
      affection: Number.POSITIVE_INFINITY,
    });
    expect(nonFinite.primary.id).toBe('harmonicky-pruvodce');
    expect(nonFinite.distance).toBe(0);
    expect(nonFinite.matchPercent).toBe(100);
  });

  it('handles single-persona catalog gracefully and throws on empty catalog', () => {
    const single = [DEFAULT_PERSONAS[0]];
    const res = matchPersona(
      {
        attraction: 80,
        drive: 80,
        dominance: 80,
        exploration: 80,
        affection: 80,
      },
      single,
    );
    expect(res.primary.id).toBe('harmonicky-pruvodce');
    expect(res.secondary.persona.id).toBe('harmonicky-pruvodce');
    expect(res.rankedMatches).toHaveLength(1);

    expect(() =>
      matchPersona(
        {
          attraction: 50,
          drive: 50,
          dominance: 50,
          exploration: 50,
          affection: 50,
        },
        [],
      ),
    ).toThrow(/at least one persona/i);
  });

  it('does not mutate input profileVector or personas catalog array', () => {
    const inputVector: AxisProfileVector = {
      attraction: 20,
      drive: 85,
      dominance: 85,
      exploration: 85,
      affection: 20,
    };
    const originalVectorCopy = { ...inputVector };
    const catalogCopy = [...DEFAULT_PERSONAS];
    const originalOrderIds = catalogCopy.map((p) => p.id);

    matchPersona(inputVector, catalogCopy);

    expect(inputVector).toEqual(originalVectorCopy);
    expect(catalogCopy.map((p) => p.id)).toEqual(originalOrderIds);
  });

  it('quantizes Euclidean distance at 1e-9 so sub-nanometer deltas defer to Level-2 L1 while larger deltas keep Level-1 order', () => {
    const center: AxisProfileVector = {
      attraction: 50,
      drive: 50,
      dominance: 50,
      exploration: 50,
      affection: 50,
    };

    // p1 has exact distance = 20 (behavioralL1 = 40)
    const p1 = makeSyntheticPersona('p1-spread', {
      attraction: 50,
      drive: 60,
      dominance: 60,
      exploration: 60,
      affection: 60,
    });
    // p2Near has distance = 20 + 1e-11 (< 0.5e-9 quantization threshold) and lower L1 = 20 + 1e-11 < 40
    const p2Near = makeSyntheticPersona('p2-near-quantized', {
      attraction: 50,
      drive: 70 + 1e-11,
      dominance: 50,
      exploration: 50,
      affection: 50,
    });
    const nearResult = matchPersona(center, [p1, p2Near]);
    expect(nearResult.primary.id).toBe('p2-near-quantized');

    // p2Far has distance = 20 + 1e-7 (> 1e-9 quantization threshold) -> p1 strictly wins on Level-1 distance
    const p2Far = makeSyntheticPersona('p2-far-unquantized', {
      attraction: 50,
      drive: 70 + 1e-7,
      dominance: 50,
      exploration: 50,
      affection: 50,
    });
    const farResult = matchPersona(center, [p1, p2Far]);
    expect(farResult.primary.id).toBe('p1-spread');
  });

  it('clamps extreme opposite distance cleanly to matchPercent === 0 (+0)', () => {
    const zeroPersona = makeSyntheticPersona('all-zero', {
      attraction: 0,
      drive: 0,
      dominance: 0,
      exploration: 0,
      affection: 0,
    });
    const res = matchPersona(
      {
        attraction: 100,
        drive: 100,
        dominance: 100,
        exploration: 100,
        affection: 100,
      },
      [zeroPersona],
    );
    expect(res.distance).toBeCloseTo(MAX_WEIGHTED_DISTANCE, 10);
    expect(res.matchPercent).toBe(0);
    expect(Object.is(res.matchPercent, 0)).toBe(true);
  });

  it('sanitizes corrupted persona.targetProfile, nullish profileVector, and rejects non-array personas', () => {
    const corruptedPersona = makeSyntheticPersona('corrupted-target', {
      attraction: Number.NaN,
      drive: Number.POSITIVE_INFINITY,
      dominance: -50,
      exploration: 150,
      affection: -0,
    });
    const expectedCleanPersona = makeSyntheticPersona('clean-target', {
      attraction: 50,
      drive: 50,
      dominance: 0,
      exploration: 100,
      affection: 0,
    });
    const probe: AxisProfileVector = {
      attraction: 50,
      drive: 50,
      dominance: 0,
      exploration: 100,
      affection: 0,
    };

    const resCorrupted = matchPersona(probe, [corruptedPersona]);
    const resClean = matchPersona(probe, [expectedCleanPersona]);
    expect(resCorrupted.distance).toBe(0);
    expect(resCorrupted.matchPercent).toBe(100);
    expect(resCorrupted.distance).toBe(resClean.distance);

    // Null and undefined profileVector sanitize to center [50,50,50,50,50]
    const resNull = matchPersona(null as unknown as AxisProfileVector, DEFAULT_PERSONAS);
    const resUndef = matchPersona(undefined as unknown as AxisProfileVector, DEFAULT_PERSONAS);
    expect(resNull.primary.id).toBe('harmonicky-pruvodce');
    expect(resNull.matchPercent).toBe(100);
    expect(resUndef.primary.id).toBe('harmonicky-pruvodce');
    expect(resUndef.matchPercent).toBe(100);

    // Non-array personas throws descriptive error
    expect(() =>
      matchPersona(probe, null as unknown as readonly Persona[]),
    ).toThrow(/at least one persona/i);
  });
});
