import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_PERSONAS } from '../lib/personaMatcher';
import {
  DEFAULT_AXES,
  DEFAULT_QUESTIONS,
  createAssessmentReport,
} from '../lib/scoring';
import { isAssessmentComplete } from '../lib/validation';
import type {
  AnswerMap,
  AppView,
  AssessmentReport,
  AxisDefinition,
  LikertValue,
  Persona,
  Question,
} from '../types/assessment';

export interface UseQuizStateOptions {
  axes?: readonly AxisDefinition[];
  questions?: readonly Question[];
  personas?: readonly Persona[];
  isModalOpen?: boolean;
  autoAdvanceDelayMs?: number;
}

export interface UseQuizStateReturn {
  view: AppView;
  currentIndex: number;
  totalQuestions: number;
  currentQuestion: Question;
  currentAnswer: LikertValue | undefined;
  answers: AnswerMap;
  answeredCount: number;
  report: AssessmentReport | null;
  axes: readonly AxisDefinition[];
  personas: readonly Persona[];
  startQuiz: () => void;
  selectAnswer: (value: LikertValue) => void;
  goPrev: () => void;
  goNext: () => void;
  restartTest: () => void;
}

function safeScrollToTop(): void {
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    try {
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch {
      try {
        window.scrollTo(0, 0);
      } catch {
        // Ignore scroll errors in restricted/non-DOM environments
      }
    }
  }
}

export function useQuizState(
  options: UseQuizStateOptions = {},
): UseQuizStateReturn {
  const {
    axes = DEFAULT_AXES,
    questions = DEFAULT_QUESTIONS,
    personas = DEFAULT_PERSONAS,
    isModalOpen = false,
    autoAdvanceDelayMs = 220,
  } = options;

  const [view, setView] = useState<AppView>('landing');
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [report, setReport] = useState<AssessmentReport | null>(null);

  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSubmittingRef = useRef<boolean>(false);
  const answersRef = useRef<AnswerMap>({});
  const currentIndexRef = useRef<number>(0);
  const viewRef = useRef<AppView>('landing');

  const clearPendingTimer = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  const prevNavigationRef = useRef<{ view: AppView; currentIndex: number }>({
    view: 'landing',
    currentIndex: 0,
  });

  useEffect(() => () => clearPendingTimer(), [clearPendingTimer]);

  useEffect(() => {
    const prev = prevNavigationRef.current;
    const viewChanged = prev.view !== view;
    const questionChangedInQuiz =
      view === 'quiz' && prev.currentIndex !== currentIndex;

    prevNavigationRef.current = { view, currentIndex };

    if (viewChanged || questionChangedInQuiz) {
      safeScrollToTop();
    }
  }, [view, currentIndex]);

  const finalizeReport = useCallback(
    (finalAnswers: AnswerMap) => {
      if (isSubmittingRef.current) {
        return;
      }
      if (!isAssessmentComplete(finalAnswers, questions)) {
        return;
      }

      isSubmittingRef.current = true;
      clearPendingTimer();

      const nextReport = createAssessmentReport(
        finalAnswers,
        axes,
        questions,
        personas,
      );

      viewRef.current = 'report';
      setReport(nextReport);
      setView('report');
    },
    [axes, clearPendingTimer, personas, questions],
  );

  const startQuiz = useCallback(() => {
    clearPendingTimer();
    isSubmittingRef.current = false;
    answersRef.current = {};
    currentIndexRef.current = 0;
    viewRef.current = 'quiz';

    setAnswers({});
    setReport(null);
    setCurrentIndex(0);
    setView('quiz');
  }, [clearPendingTimer]);

  const restartTest = useCallback(() => {
    clearPendingTimer();
    isSubmittingRef.current = false;
    answersRef.current = {};
    currentIndexRef.current = 0;
    viewRef.current = 'landing';

    setAnswers({});
    setReport(null);
    setCurrentIndex(0);
    setView('landing');
  }, [clearPendingTimer]);

  const selectAnswer = useCallback(
    (value: LikertValue) => {
      if (viewRef.current !== 'quiz' || isSubmittingRef.current) {
        return;
      }

      const idx = currentIndexRef.current;
      const question = questions[idx];
      if (!question) {
        return;
      }

      clearPendingTimer();

      const nextAnswers: AnswerMap = {
        ...answersRef.current,
        [question.id]: value,
      };
      answersRef.current = nextAnswers;
      setAnswers(nextAnswers);

      autoAdvanceTimerRef.current = setTimeout(() => {
        autoAdvanceTimerRef.current = null;
        if (viewRef.current !== 'quiz' || isSubmittingRef.current) {
          return;
        }
        if (idx < questions.length - 1) {
          const nextIdx = Math.min(idx + 1, questions.length - 1);
          currentIndexRef.current = nextIdx;
          setCurrentIndex(nextIdx);
        } else {
          finalizeReport(answersRef.current);
        }
      }, autoAdvanceDelayMs);
    },
    [autoAdvanceDelayMs, clearPendingTimer, finalizeReport, questions],
  );

  const goPrev = useCallback(() => {
    if (viewRef.current !== 'quiz' || isSubmittingRef.current) {
      return;
    }
    if (currentIndexRef.current <= 0) {
      return;
    }

    clearPendingTimer();
    const prevIdx = currentIndexRef.current - 1;
    currentIndexRef.current = prevIdx;
    setCurrentIndex(prevIdx);
  }, [clearPendingTimer]);

  const goNext = useCallback(() => {
    if (viewRef.current !== 'quiz' || isSubmittingRef.current) {
      return;
    }

    const idx = currentIndexRef.current;
    const question = questions[idx];
    if (!question) {
      return;
    }
    if (!Object.prototype.hasOwnProperty.call(answersRef.current, question.id)) {
      return;
    }

    clearPendingTimer();

    if (idx < questions.length - 1) {
      const nextIdx = Math.min(idx + 1, questions.length - 1);
      currentIndexRef.current = nextIdx;
      setCurrentIndex(nextIdx);
    } else {
      finalizeReport(answersRef.current);
    }
  }, [clearPendingTimer, finalizeReport, questions]);

  useEffect(() => {
    if (view !== 'quiz' || isModalOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.repeat) return;
      if (event.isComposing || event.keyCode === 229) return;

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      switch (event.key) {
        case '1':
          event.preventDefault();
          selectAnswer(-2);
          break;
        case '2':
          event.preventDefault();
          selectAnswer(-1);
          break;
        case '3':
          event.preventDefault();
          selectAnswer(0);
          break;
        case '4':
          event.preventDefault();
          selectAnswer(1);
          break;
        case '5':
          event.preventDefault();
          selectAnswer(2);
          break;
        case 'ArrowLeft':
          if (event.shiftKey) return;
          event.preventDefault();
          goPrev();
          break;
        case 'ArrowRight':
          if (event.shiftKey) return;
          event.preventDefault();
          goNext();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [goNext, goPrev, isModalOpen, selectAnswer, view]);

  const safeIndex = Math.min(
    Math.max(0, currentIndex),
    Math.max(0, questions.length - 1),
  );
  const currentQuestion = questions[safeIndex];
  const currentAnswer = currentQuestion ? answers[currentQuestion.id] : undefined;
  const answeredCount = Object.keys(answers).length;

  return {
    view,
    currentIndex: safeIndex,
    totalQuestions: questions.length,
    currentQuestion,
    currentAnswer,
    answers,
    answeredCount,
    report,
    axes,
    personas,
    startQuiz,
    selectAnswer,
    goPrev,
    goNext,
    restartTest,
  };
}
