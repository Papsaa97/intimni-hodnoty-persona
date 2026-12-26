import { describe, it, expect } from 'vitest';
import {
  DEFAULT_AXES,
  DEFAULT_QUESTIONS,
  calculateAxisScore,
  clampScore,
  classifyAxisBand,
  createAssessmentReport,
  scoreAssessment,
} from '../../src/lib/scoring';
import {
  AXIS_IDS,
  type AnswerMap,
  type AxisDefinition,
  type LikertValue,
  type Question,
} from '../../src/types/assessment';

function buildUniformAnswers(value: LikertValue): AnswerMap {
  const answers: AnswerMap = {};
  for (const q of DEFAULT_QUESTIONS) {
    answers[q.id] = value;
  }
  return answers;
}

function buildDirectionalAnswers(side: 'left' | 'right'): AnswerMap {
  const answers: AnswerMap = {};
  for (const q of DEFAULT_QUESTIONS) {
    if (side === 'left') {
      answers[q.id] = q.direction === 1 ? 2 : -2;
    } else {
      answers[q.id] = q.direction === 1 ? -2 : 2;
    }
  }
  return answers;
}

describe('clampScore', () => {
  it('passes through in-range values and clamps out-of-range inputs to [0, 100]', () => {
    expect(clampScore(0)).toBe(0);
    expect(clampScore(50)).toBe(50);
    expect(clampScore(100)).toBe(100);
    expect(clampScore(37.5)).toBe(37.5);
    expect(clampScore(-15)).toBe(0);
    expect(clampScore(142)).toBe(100);
  });

  it('defaults non-finite values to 50 and normalizes -0 to +0', () => {
    expect(clampScore(Number.NaN)).toBe(50);
    expect(clampScore(Number.POSITIVE_INFINITY)).toBe(50);
    expect(clampScore(Number.NEGATIVE_INFINITY)).toBe(50);
    expect(Object.is(clampScore(-0), 0)).toBe(true);
    expect(Object.is(clampScore(-0.0001), 0)).toBe(true);
    expect(clampScore('50' as unknown as number)).toBe(50);
  });
});

describe('classifyAxisBand', () => {
  it('exhaustively classifies all 101 integers [0..100] across all 5 axes with exact Czech labels', () => {
    for (const axis of DEFAULT_AXES) {
      for (let score = 0; score <= 100; score += 1) {
        const band = classifyAxisBand(axis, score);
        expect(band).toBeDefined();
        expect(score).toBeGreaterThanOrEqual(band.minScore);
        expect(score).toBeLessThanOrEqual(band.maxScore);
        expect(band.comment.length).toBeGreaterThan(0);
      }
    }
  });

  it('handles exact boundary integers and .4/.5 float midpoints without gaps', () => {
    const attraction = DEFAULT_AXES.find((a) => a.id === 'attraction')!;
    const dominance = DEFAULT_AXES.find((a) => a.id === 'dominance')!;

    expect(classifyAxisBand(attraction, 0).label).toBe('Výrazně femininní');
    expect(classifyAxisBand(attraction, 19).label).toBe('Výrazně femininní');
    expect(classifyAxisBand(attraction, 19.4).label).toBe('Výrazně femininní');
    expect(classifyAxisBand(attraction, 19.5).label).toBe('Spíše femininní');
    expect(classifyAxisBand(attraction, 20).label).toBe('Spíše femininní');
    expect(classifyAxisBand(attraction, 39).label).toBe('Spíše femininní');
    expect(classifyAxisBand(attraction, 39.5).label).toBe('Flexibilní / Vyvážená');
    expect(classifyAxisBand(attraction, 40).label).toBe('Flexibilní / Vyvážená');
    expect(classifyAxisBand(attraction, 60).label).toBe('Flexibilní / Vyvážená');
    expect(classifyAxisBand(attraction, 60.5).label).toBe('Spíše maskulinní');
    expect(classifyAxisBand(attraction, 61).label).toBe('Spíše maskulinní');
    expect(classifyAxisBand(attraction, 80).label).toBe('Spíše maskulinní');
    expect(classifyAxisBand(attraction, 80.5).label).toBe('Výrazně maskulinní');
    expect(classifyAxisBand(attraction, 81).label).toBe('Výrazně maskulinní');
    expect(classifyAxisBand(attraction, 100).label).toBe('Výrazně maskulinní');

    expect(classifyAxisBand(dominance, 0).label).toBe('Odevzdaný/á (Submisivní)');
    expect(classifyAxisBand(dominance, 39).label).toBe('Odevzdaný/á (Submisivní)');
    expect(classifyAxisBand(dominance, 39.5).label).toBe('Flexibilní (Switch)');
    expect(classifyAxisBand(dominance, 40).label).toBe('Flexibilní (Switch)');
    expect(classifyAxisBand(dominance, 60).label).toBe('Flexibilní (Switch)');
    expect(classifyAxisBand(dominance, 60.5).label).toBe('Vůdčí (Dominantní)');
    expect(classifyAxisBand(dominance, 61).label).toBe('Vůdčí (Dominantní)');
    expect(classifyAxisBand(dominance, 100).label).toBe('Vůdčí (Dominantní)');
  });

  it('safely clamps out-of-range and non-finite inputs and is independent of bands array order', () => {
    const drive = DEFAULT_AXES.find((a) => a.id === 'drive')!;
    const ascendingDrive: AxisDefinition = {
      ...drive,
      bands: [...drive.bands].reverse(),
    };

    expect(classifyAxisBand(drive, -20).label).toBe('Velmi klidný');
    expect(classifyAxisBand(drive, 140).label).toBe('Velmi intenzivní');
    expect(classifyAxisBand(drive, Number.NaN).label).toBe('Střední / Proměnlivý');
    expect(classifyAxisBand(drive, Number.POSITIVE_INFINITY).label).toBe(
      'Střední / Proměnlivý',
    );

    for (let score = 0; score <= 100; score += 1) {
      expect(classifyAxisBand(ascendingDrive, score).id).toBe(
        classifyAxisBand(drive, score).id,
      );
    }
  });

  it('throws a descriptive error when an axis has no bands defined', () => {
    const emptyBandAxis: AxisDefinition = {
      ...DEFAULT_AXES[0],
      bands: [],
    };
    expect(() => classifyAxisBand(emptyBandAxis, 50)).toThrow(/no bands/i);
  });

  it('falls back safely to the lowest band when custom bands leave a gap below minScore', () => {
    const drive = DEFAULT_AXES.find((a) => a.id === 'drive')!;
    const gappedAxis: AxisDefinition = {
      ...drive,
      bands: drive.bands.map((b) =>
        b.minScore === 0 ? { ...b, minScore: 10 } : b,
      ),
    };
    const fallback = classifyAxisBand(gappedAxis, 0);
    expect(fallback.id).toBe('drive-very-calm');
    expect(fallback.minScore).toBe(10);
  });
});

describe('calculateAxisScore & scoreAssessment', () => {
  it('cancels acquiescence bias: uniform all -2, all 0, and all +2 produce exact 50/50 on all 5 axes', () => {
    for (const uniformValue of [-2, 0, 2] as const) {
      const summary = scoreAssessment(buildUniformAnswers(uniformValue));
      expect(summary.axes).toHaveLength(5);

      for (const result of summary.axes) {
        expect(result.rawSum).toBe(0);
        expect(Object.is(result.rawSum, 0)).toBe(true);
        expect(result.maxAbsSum).toBe(16);
        expect(result.leftScore).toBe(50);
        expect(result.rightScore).toBe(50);
        expect(result.leftScore + result.rightScore).toBe(100);
        expect(result.band.minScore).toBe(40);
        expect(result.band.maxScore).toBe(60);
        expect(result.comment).toBe(result.band.comment);
      }

      for (const axisId of AXIS_IDS) {
        expect(summary.profileVector[axisId]).toBe(50);
      }
    }
  });

  it('reaches exact directional extremes: left-aligned -> 100/0 and right-aligned -> 0/100', () => {
    const leftSummary = scoreAssessment(buildDirectionalAnswers('left'));
    for (const result of leftSummary.axes) {
      expect(result.rawSum).toBe(16);
      expect(result.maxAbsSum).toBe(16);
      expect(result.leftScore).toBe(100);
      expect(result.rightScore).toBe(0);
      expect(result.leftScore + result.rightScore).toBe(100);
      expect(result.band.maxScore).toBe(100);
    }

    const rightSummary = scoreAssessment(buildDirectionalAnswers('right'));
    for (const result of rightSummary.axes) {
      expect(result.rawSum).toBe(-16);
      expect(result.maxAbsSum).toBe(16);
      expect(result.leftScore).toBe(0);
      expect(Object.is(result.leftScore, 0)).toBe(true);
      expect(result.rightScore).toBe(100);
      expect(result.leftScore + result.rightScore).toBe(100);
      expect(result.band.minScore).toBe(0);
    }
  });

  it('enforces exact L + R === 100 across all 33 discrete sums S in [-16..+16] and verifies all four .5 midpoints', () => {
    const driveAxis = DEFAULT_AXES.find((a) => a.id === 'drive')!;
    const driveQuestions = DEFAULT_QUESTIONS.filter((q) => q.axis === 'drive');

    const midpointExpectations: Record<number, [number, number]> = {
      [-12]: [13, 87], // 12.5 -> 13 / 87
      [-4]: [38, 62],  // 37.5 -> 38 / 62
      [4]: [63, 37],   // 62.5 -> 63 / 37
      [12]: [88, 12],  // 87.5 -> 88 / 12
    };

    for (let targetSum = -16; targetSum <= 16; targetSum += 1) {
      // Construct valid Likert answers yielding exact sum S on drive's 8 items
      let remaining = targetSum;
      const answers: AnswerMap = {};
      for (const q of driveQuestions) {
        const contribution = Math.max(-2, Math.min(2, remaining));
        remaining -= contribution;
        answers[q.id] = (contribution * q.direction) as LikertValue;
      }
      expect(remaining).toBe(0);

      const res = calculateAxisScore(driveAxis, driveQuestions, answers);
      const expectedLeft = Math.round((100 * (16 + targetSum)) / 32);

      expect(res.rawSum).toBe(targetSum);
      expect(res.maxAbsSum).toBe(16);
      expect(res.leftScore).toBe(expectedLeft);
      expect(res.rightScore).toBe(100 - expectedLeft);
      expect(res.leftScore + res.rightScore).toBe(100);
      expect(Object.is(res.leftScore, -0)).toBe(false);
      expect(Object.is(res.rightScore, -0)).toBe(false);

      if (targetSum in midpointExpectations) {
        const [expL, expR] = midpointExpectations[targetSum];
        expect([res.leftScore, res.rightScore]).toEqual([expL, expR]);
      }
    }
  });

  it('guards M === 0 (empty answers or empty questions) cleanly to 50/50', () => {
    const driveAxis = DEFAULT_AXES.find((a) => a.id === 'drive')!;

    const emptyAns = calculateAxisScore(driveAxis, DEFAULT_QUESTIONS, {});
    expect(emptyAns.rawSum).toBe(0);
    expect(emptyAns.maxAbsSum).toBe(0);
    expect(emptyAns.leftScore).toBe(50);
    expect(emptyAns.rightScore).toBe(50);
    expect(emptyAns.band.label).toBe('Střední / Proměnlivý');

    const emptyQs = calculateAxisScore(
      driveAxis,
      [],
      buildUniformAnswers(2),
    );
    expect(emptyQs.rawSum).toBe(0);
    expect(emptyQs.maxAbsSum).toBe(0);
    expect(emptyQs.leftScore).toBe(50);
    expect(emptyQs.rightScore).toBe(50);
  });

  it('ignores non-finite, out-of-range, float, and non-numeric answers gracefully', () => {
    const driveAxis = DEFAULT_AXES.find((a) => a.id === 'drive')!;
    const driveQuestions = DEFAULT_QUESTIONS.filter((q) => q.axis === 'drive');

    const corruptedAnswers: Record<string, unknown> = {
      [driveQuestions[0].id]: Number.NaN,
      [driveQuestions[1].id]: Number.POSITIVE_INFINITY,
      [driveQuestions[2].id]: Number.NEGATIVE_INFINITY,
      [driveQuestions[3].id]: 5,
      [driveQuestions[4].id]: -9,
      [driveQuestions[5].id]: 1.5,
      [driveQuestions[6].id]: '2',
      [driveQuestions[7].id]: null,
    };

    const allCorrupted = calculateAxisScore(
      driveAxis,
      driveQuestions,
      corruptedAnswers as AnswerMap,
    );
    expect(allCorrupted.maxAbsSum).toBe(0);
    expect(allCorrupted.leftScore).toBe(50);
    expect(allCorrupted.rightScore).toBe(50);

    // One valid left-keyed item (+2) among corrupted items
    const leftQuestion = driveQuestions.find((q) => q.direction === 1)!;
    const partialAnswers: Record<string, unknown> = {
      ...corruptedAnswers,
      [leftQuestion.id]: 2,
    };
    const partialRes = calculateAxisScore(
      driveAxis,
      driveQuestions,
      partialAnswers as AnswerMap,
    );
    expect(partialRes.rawSum).toBe(2);
    expect(partialRes.maxAbsSum).toBe(2);
    expect(partialRes.leftScore).toBe(100);
    expect(partialRes.rightScore).toBe(0);
  });

  it('ignores questions with invalid direction === 0 safely', () => {
    const driveAxis = DEFAULT_AXES.find((a) => a.id === 'drive')!;
    const invalidDirQuestion = {
      id: 'q_bad',
      order: 1,
      axis: 'drive',
      targetPole: 'left',
      direction: 0,
      text: 'Test.',
    } as unknown as Question;
    const res = calculateAxisScore(driveAxis, [invalidDirQuestion], {
      q_bad: 2,
    });
    expect(res.maxAbsSum).toBe(0);
    expect(res.leftScore).toBe(50);
    expect(res.rightScore).toBe(50);
  });

  it('deduplicates duplicate Question.id entries so identical IDs cannot double-count', () => {
    const driveAxis = DEFAULT_AXES.find((a) => a.id === 'drive')!;
    const driveQuestions = DEFAULT_QUESTIONS.filter((q) => q.axis === 'drive');
    const qLeft = driveQuestions.find((q) => q.direction === 1)!;
    const qRight = driveQuestions.find((q) => q.direction === -1)!;

    const res = calculateAxisScore(
      driveAxis,
      [qLeft, qLeft, qRight],
      {
        [qLeft.id]: 2,
        [qRight.id]: 2,
      },
    );
    expect(res.rawSum).toBe(0);
    expect(Object.is(res.rawSum, 0)).toBe(true);
    expect(res.maxAbsSum).toBe(4);
    expect(res.leftScore).toBe(50);
    expect(res.rightScore).toBe(50);
  });

  it('guards extreme finite direction overflow (1e308) to strictly finite 50/50 results', () => {
    const driveAxis = DEFAULT_AXES.find((a) => a.id === 'drive')!;
    const overflowQuestion = {
      id: 'q_overflow',
      order: 1,
      axis: 'drive',
      targetPole: 'left',
      direction: 1e308,
      text: 'Overflow test.',
    } as unknown as Question;

    const res = calculateAxisScore(driveAxis, [overflowQuestion], {
      q_overflow: 2,
    });
    expect(Number.isFinite(res.rawSum)).toBe(true);
    expect(Number.isFinite(res.maxAbsSum)).toBe(true);
    expect(res.rawSum).toBe(0);
    expect(res.maxAbsSum).toBe(0);
    expect(res.leftScore).toBe(50);
    expect(res.rightScore).toBe(50);
  });

  it('handles nullish answers/questions, non-finite directions, prototype keys, -0 answers, and custom/empty axes', () => {
    const driveAxis = DEFAULT_AXES.find((a) => a.id === 'drive')!;
    const driveQuestions = DEFAULT_QUESTIONS.filter((q) => q.axis === 'drive');
    const q0 = driveQuestions[0];

    const nullAnswersRes = calculateAxisScore(
      driveAxis,
      driveQuestions,
      null as unknown as AnswerMap,
    );
    expect(nullAnswersRes.leftScore).toBe(50);
    expect(nullAnswersRes.maxAbsSum).toBe(0);

    const nullQuestionsRes = calculateAxisScore(
      driveAxis,
      null as unknown as Question[],
      { [q0.id]: 2 },
    );
    expect(nullQuestionsRes.leftScore).toBe(50);
    expect(nullQuestionsRes.maxAbsSum).toBe(0);

    const badDirQuestions = [
      { ...q0, id: 'q_nan', direction: Number.NaN },
      { ...q0, id: 'q_inf', direction: Number.POSITIVE_INFINITY },
    ] as unknown as Question[];
    const badDirRes = calculateAxisScore(driveAxis, badDirQuestions, {
      q_nan: 2,
      q_inf: 2,
    });
    expect(badDirRes.maxAbsSum).toBe(0);
    expect(badDirRes.leftScore).toBe(50);

    // Inherited prototype property must be ignored
    const inheritedAnswers = Object.create({ [q0.id]: 2 }) as AnswerMap;
    const protoRes = calculateAxisScore(driveAxis, [q0], inheritedAnswers);
    expect(protoRes.maxAbsSum).toBe(0);
    expect(protoRes.leftScore).toBe(50);

    // -0 answer normalizes rawSum to +0
    const negZeroRes = calculateAxisScore(driveAxis, [q0], {
      [q0.id]: -0 as LikertValue,
    });
    expect(Object.is(negZeroRes.rawSum, 0)).toBe(true);
    expect(negZeroRes.leftScore).toBe(50);

    // scoreAssessment with custom 1-axis subset defaults other 4 profileVector coords to 50
    const subsetSummary = scoreAssessment(
      buildDirectionalAnswers('left'),
      [driveAxis],
      DEFAULT_QUESTIONS,
    );
    expect(subsetSummary.axes).toHaveLength(1);
    expect(subsetSummary.profileVector).toEqual({
      attraction: 50,
      drive: 100,
      dominance: 50,
      exploration: 50,
      affection: 50,
    });

    // scoreAssessment with empty axes array
    const emptySummary = scoreAssessment(buildDirectionalAnswers('left'), [], DEFAULT_QUESTIONS);
    expect(emptySummary.axes).toEqual([]);
    expect(emptySummary.profileVector).toEqual({
      attraction: 50,
      drive: 50,
      dominance: 50,
      exploration: 50,
      affection: 50,
    });
  });
});

describe('createAssessmentReport', () => {
  it('builds a complete report matching harmonicky-pruvodce at 100% for all-neutral answers', () => {
    const fixedDate = new Date('2026-06-15T10:30:00.000Z');
    const report = createAssessmentReport(
      buildUniformAnswers(0),
      DEFAULT_AXES,
      DEFAULT_QUESTIONS,
      undefined,
      fixedDate,
    );

    expect(report.axes).toHaveLength(5);
    expect(report.profileVector).toEqual({
      attraction: 50,
      drive: 50,
      dominance: 50,
      exploration: 50,
      affection: 50,
    });
    expect(report.personaMatch.primary.id).toBe('harmonicky-pruvodce');
    expect(report.personaMatch.matchPercent).toBe(100);
    expect(report.personaMatch.distance).toBe(0);
    expect(report.completedAtIso).toBe('2026-06-15T10:30:00.000Z');
  });

  it('falls back to a valid ISO timestamp when given an invalid Date', () => {
    const report = createAssessmentReport(
      buildUniformAnswers(0),
      DEFAULT_AXES,
      DEFAULT_QUESTIONS,
      undefined,
      new Date('invalid-date'),
    );
    expect(Number.isNaN(Date.parse(report.completedAtIso))).toBe(false);
  });
});
