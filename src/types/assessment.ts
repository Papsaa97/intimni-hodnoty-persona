/**
 * Canonical domain contracts for the Czech self-discovery intimate values & personas assessment.
 * Authoritative source: PROJECT.md § Interface Contracts.
 */

export const AXIS_IDS = [
  'attraction',
  'drive',
  'dominance',
  'exploration',
  'affection',
] as const;

export type AxisId =
  | 'attraction'
  | 'drive'
  | 'dominance'
  | 'exploration'
  | 'affection';

export type PoleSide = 'left' | 'right';

export type LikertValue = -2 | -1 | 0 | 1 | 2;

/** 1 = targets Left pole (L); -1 = targets Right pole (R). */
export type Direction = 1 | -1;

/** Client-only top-level screen state machine (App.tsx / useQuizState.ts). */
export type AppView = 'landing' | 'quiz' | 'report';

/** Metadata for each 5-point Likert response button (M3 QuizView). */
export interface LikertOption {
  value: LikertValue;
  keyHint: '1' | '2' | '3' | '4' | '5';
  label: string;
  shortLabel: string;
}

export interface AxisBand {
  id: string;
  label: string;
  /** Inclusive integer lower bound in [0, 100] evaluated on leftScore (L). */
  minScore: number;
  /** Inclusive integer upper bound in [0, 100] evaluated on leftScore (L). */
  maxScore: number;
  comment: string;
}

export interface AxisPole {
  id: string;
  label: string;
  shortLabel: string;
  colorHex: string;
  description: string;
}

export interface AxisDefinition {
  id: AxisId;
  name: string;
  shortName: string;
  icon: string;
  summary: string;
  leftPole: AxisPole;
  rightPole: AxisPole;
  /** 5 bands for attraction/drive/exploration/affection; 3 bands for dominance. */
  bands: AxisBand[];
}

export interface Question {
  id: string;
  order: number;
  axis: AxisId;
  targetPole: PoleSide;
  direction: Direction;
  text: string;
}

/** Map of Question.id -> selected LikertValue. */
export type AnswerMap = Record<string, LikertValue>;

/** 5-axis vector of rounded integer Left-pole scores L in [0, 100]. */
export type AxisProfileVector = Record<AxisId, number>;

export interface AxisScoreResult {
  axisId: AxisId;
  /** Rounded integer Left-pole score in [0, 100]. */
  leftScore: number;
  /** Complement Right-pole score (100 - leftScore); strictly leftScore + rightScore === 100. */
  rightScore: number;
  rawSum: number;
  maxAbsSum: number;
  band: AxisBand;
  comment: string;
}

/** Return type of scoreAssessment() in src/lib/scoring.ts. */
export interface AssessmentScoreSummary {
  axes: AxisScoreResult[];
  profileVector: AxisProfileVector;
}

export interface PersonaChallengeSolution {
  challenge: string;
  solution: string;
}

export interface Persona {
  id: string;
  name: string;
  subtitle: string;
  accentColor: string;
  icon: string;
  targetProfile: AxisProfileVector;
  profileSummary: string;
  description: string;
  /** 3–4 core intimacy priorities ("Hlavní priority v intimitě"). */
  priorities: string[];
  /** 2–3 Challenge -> Practical Tip pairs ("Potenciální výzvy a praktické tipy"). */
  challengesAndSolutions: PersonaChallengeSolution[];
}

/** Single ranked persona entry inside PersonaMatchResult.secondary & rankedMatches. */
export interface PersonaRankedMatch {
  persona: Persona;
  matchPercent: number;
  distance: number;
}

export interface PersonaMatchResult {
  primary: Persona;
  matchPercent: number;
  distance: number;
  secondary: PersonaRankedMatch;
  rankedMatches: PersonaRankedMatch[];
}

export interface AssessmentReport {
  axes: AxisScoreResult[];
  profileVector: AxisProfileVector;
  personaMatch: PersonaMatchResult;
  completedAtIso: string;
}

/** Return type of validateCzechStatement() in src/lib/validation.ts. */
export interface StatementValidationResult {
  valid: boolean;
  wordCount: number;
  errors: string[];
}
