import personasData from '../data/personas.json';
import {
  AXIS_IDS,
  type AxisId,
  type AxisProfileVector,
  type Persona,
  type PersonaMatchResult,
  type PersonaRankedMatch,
} from '../types/assessment';

export const DEFAULT_PERSONAS: Persona[] = personasData as Persona[];

/**
 * Weighted 5D axis weights: attraction is down-weighted to 0.2 so partner energy
 * preference never distorts behavioral intimacy archetypes.
 */
export const PERSONA_AXIS_WEIGHTS: Readonly<Record<AxisId, number>> = {
  attraction: 0.2,
  drive: 1.0,
  dominance: 1.0,
  exploration: 1.0,
  affection: 1.0,
};

/** Behavioral axes used for Level-2 L1 tie-breaking. */
export const BEHAVIORAL_AXIS_IDS = [
  'drive',
  'dominance',
  'exploration',
  'affection',
] as const;

/** Maximum theoretical weighted Euclidean distance in [0, 100]^5: sqrt(4.2) * 100. */
export const MAX_WEIGHTED_DISTANCE: number =
  Math.sqrt(
    AXIS_IDS.reduce((sum, axisId) => sum + PERSONA_AXIS_WEIGHTS[axisId], 0),
  ) * 100;

function sanitizeCoord(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 50;
  }
  const clamped = Math.min(100, Math.max(0, value));
  return clamped === 0 ? 0 : clamped;
}

interface InternalScoredPersona extends PersonaRankedMatch {
  quantizedDistance: number;
  quantizedBehavioralL1: number;
  catalogIndex: number;
}

/**
 * Deterministically matches a 5-axis profile vector to the closest persona
 * via weighted 5D Euclidean distance and 3-level quantized tie-breaking.
 */
export function matchPersona(
  profileVector: AxisProfileVector,
  personas: readonly Persona[] = DEFAULT_PERSONAS,
): PersonaMatchResult {
  if (!Array.isArray(personas) || personas.length === 0) {
    throw new Error('Persona catalog must contain at least one persona.');
  }

  const sanitizedUser: AxisProfileVector = {
    attraction: sanitizeCoord(profileVector?.attraction),
    drive: sanitizeCoord(profileVector?.drive),
    dominance: sanitizeCoord(profileVector?.dominance),
    exploration: sanitizeCoord(profileVector?.exploration),
    affection: sanitizeCoord(profileVector?.affection),
  };

  const scored: InternalScoredPersona[] = personas.map(
    (persona, catalogIndex) => {
      let weightedDistSq = 0;
      for (const axisId of AXIS_IDS) {
        const u = sanitizedUser[axisId];
        const p = sanitizeCoord(persona.targetProfile?.[axisId]);
        const diff = u - p;
        weightedDistSq += PERSONA_AXIS_WEIGHTS[axisId] * diff * diff;
      }

      const rawDistance = Math.sqrt(weightedDistSq);
      const distance = rawDistance === 0 ? 0 : rawDistance;

      const rawPercent = Math.round(
        Math.max(0, 1 - distance / MAX_WEIGHTED_DISTANCE) * 100,
      );
      const matchPercent = rawPercent === 0 ? 0 : rawPercent;

      let behavioralL1 = 0;
      for (const axisId of BEHAVIORAL_AXIS_IDS) {
        const u = sanitizedUser[axisId];
        const p = sanitizeCoord(persona.targetProfile?.[axisId]);
        behavioralL1 += Math.abs(u - p);
      }

      return {
        persona,
        matchPercent,
        distance,
        quantizedDistance: Math.round(distance * 1e9),
        quantizedBehavioralL1: Math.round(behavioralL1 * 1e9),
        catalogIndex,
      };
    },
  );

  scored.sort((a, b) => {
    if (a.quantizedDistance !== b.quantizedDistance) {
      return a.quantizedDistance - b.quantizedDistance;
    }
    if (a.quantizedBehavioralL1 !== b.quantizedBehavioralL1) {
      return a.quantizedBehavioralL1 - b.quantizedBehavioralL1;
    }
    return a.catalogIndex - b.catalogIndex;
  });

  const rankedMatches: PersonaRankedMatch[] = scored.map(
    ({ persona, matchPercent, distance }) => ({
      persona,
      matchPercent,
      distance,
    }),
  );

  const primaryMatch = rankedMatches[0];
  const secondaryMatch = rankedMatches[1] ?? primaryMatch;

  return {
    primary: primaryMatch.persona,
    matchPercent: primaryMatch.matchPercent,
    distance: primaryMatch.distance,
    secondary: secondaryMatch,
    rankedMatches,
  };
}
