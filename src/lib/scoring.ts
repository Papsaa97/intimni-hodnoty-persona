import axesData from '../data/axes.json';
import questionsData from '../data/questions.json';
import {
  AXIS_IDS,
  type AnswerMap,
  type AssessmentReport,
  type AssessmentScoreSummary,
  type AxisBand,
  type AxisDefinition,
  type AxisProfileVector,
  type AxisScoreResult,
  type Persona,
  type Question,
} from '../types/assessment';
import { matchPersona } from './personaMatcher';
import { isValidLikertValue } from './validation';

export const DEFAULT_AXES: AxisDefinition[] = axesData as AxisDefinition[];
export const DEFAULT_QUESTIONS: Question[] = questionsData as Question[];

/**
 * Clamps a numeric score into [0, 100], defaulting non-finite inputs to 50
 * and normalizing IEEE-754 -0 to +0.
 */
export function clampScore(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 50;
  }
  const clamped = Math.min(100, Math.max(0, value));
  return clamped === 0 ? 0 : clamped;
}

/**
 * Classifies a left-pole score into a contiguous descending threshold band
 * using a shallow sorted copy so callers are independent of band array order.
 */
export function classifyAxisBand(
  axis: AxisDefinition,
  leftScore: number,
): AxisBand {
  if (!axis.bands || axis.bands.length === 0) {
    throw new Error(`Axis "${axis.id}" has no bands defined.`);
  }

  const rounded = Math.round(clampScore(leftScore));
  const score = rounded === 0 ? 0 : rounded;
  const sortedDesc = [...axis.bands].sort((a, b) => b.minScore - a.minScore);

  for (const band of sortedDesc) {
    if (score >= band.minScore) {
      return band;
    }
  }

  return sortedDesc[sortedDesc.length - 1];
}

/**
 * Deterministically computes leftScore (L) and complement rightScore (100 - L)
 * for a single axis, enforcing strict L + R === 100 and M === 0 -> 50/50.
 */
export function calculateAxisScore(
  axis: AxisDefinition,
  questions: readonly Question[],
  answers: AnswerMap,
): AxisScoreResult {
  let rawSum = 0;
  let maxAbsSum = 0;

  if (answers && typeof answers === 'object' && Array.isArray(questions)) {
    const seenQuestionIds = new Set<string>();

    for (const q of questions) {
      if (!q || typeof q.id !== 'string' || seenQuestionIds.has(q.id)) {
        continue;
      }
      seenQuestionIds.add(q.id);

      if (q.axis !== axis.id) {
        continue;
      }
      if (
        typeof q.direction !== 'number' ||
        !Number.isFinite(q.direction) ||
        q.direction === 0
      ) {
        continue;
      }
      if (!Object.prototype.hasOwnProperty.call(answers, q.id)) {
        continue;
      }

      const rawAnswer: unknown = answers[q.id];
      if (!isValidLikertValue(rawAnswer)) {
        continue;
      }

      rawSum += q.direction * rawAnswer;
      maxAbsSum += 2 * Math.abs(q.direction);
    }
  }

  if (!Number.isFinite(rawSum) || !Number.isFinite(maxAbsSum)) {
    rawSum = 0;
    maxAbsSum = 0;
  }

  const normalizedRawSum = rawSum === 0 ? 0 : rawSum;
  const leftRaw =
    maxAbsSum === 0
      ? 50
      : (100 * (maxAbsSum + normalizedRawSum)) / (2 * maxAbsSum);

  const roundedLeft = Math.round(clampScore(leftRaw));
  const leftScore = roundedLeft === 0 ? 0 : roundedLeft;
  const rightScore = 100 - leftScore;
  const band = classifyAxisBand(axis, leftScore);

  return {
    axisId: axis.id,
    leftScore,
    rightScore,
    rawSum: normalizedRawSum,
    maxAbsSum,
    band,
    comment: band.comment,
  };
}

/**
 * Scores all configured axes and builds the canonical 5D AxisProfileVector.
 */
export function scoreAssessment(
  answers: AnswerMap,
  axes: readonly AxisDefinition[] = DEFAULT_AXES,
  questions: readonly Question[] = DEFAULT_QUESTIONS,
): AssessmentScoreSummary {
  const axisResults = axes.map((axis) =>
    calculateAxisScore(axis, questions, answers),
  );

  const profileVector: AxisProfileVector = {
    attraction: 50,
    drive: 50,
    dominance: 50,
    exploration: 50,
    affection: 50,
  };

  for (const axisId of AXIS_IDS) {
    profileVector[axisId] = 50;
  }

  for (const result of axisResults) {
    profileVector[result.axisId] = result.leftScore;
  }

  return {
    axes: axisResults,
    profileVector,
  };
}

/**
 * End-to-end deterministic report builder combining 5-axis scoring and 5D persona matching.
 */
export function createAssessmentReport(
  answers: AnswerMap,
  axes: readonly AxisDefinition[] = DEFAULT_AXES,
  questions: readonly Question[] = DEFAULT_QUESTIONS,
  personas?: readonly Persona[],
  completedAt: Date = new Date(),
): AssessmentReport {
  const { axes: axisResults, profileVector } = scoreAssessment(
    answers,
    axes,
    questions,
  );
  const personaMatch = matchPersona(profileVector, personas);

  const safeDate =
    completedAt instanceof Date && !Number.isNaN(completedAt.getTime())
      ? completedAt
      : new Date();

  return {
    axes: axisResults,
    profileVector,
    personaMatch,
    completedAtIso: safeDate.toISOString(),
  };
}
