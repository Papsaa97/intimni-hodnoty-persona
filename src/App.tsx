import { useCallback, useState } from 'react';
import { Header } from './components/Header';
import { LandingView } from './components/LandingView';
import { QuizView } from './components/QuizView';
import { ReportView } from './components/ReportView';
import { useQuizState } from './hooks/useQuizState';

export default function App() {
  const [isPersonasModalOpen, setIsPersonasModalOpen] = useState(false);

  const {
    view,
    currentIndex,
    totalQuestions,
    currentQuestion,
    currentAnswer,
    report,
    axes,
    personas,
    startQuiz,
    selectAnswer,
    goPrev,
    goNext,
    restartTest,
  } = useQuizState({ isModalOpen: isPersonasModalOpen });

  const handleOpenPersonasModal = useCallback(() => {
    setIsPersonasModalOpen(true);
  }, []);

  const handleClosePersonasModal = useCallback(() => {
    setIsPersonasModalOpen(false);
  }, []);

  const handleRestartTest = useCallback(() => {
    setIsPersonasModalOpen(false);
    restartTest();
  }, [restartTest]);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Header />

      {view === 'landing' && (
        <LandingView axes={axes} onStartTest={startQuiz} />
      )}

      {view === 'quiz' && currentQuestion && (
        <QuizView
          currentQuestion={currentQuestion}
          currentIndex={currentIndex}
          totalQuestions={totalQuestions}
          selectedValue={currentAnswer}
          onSelectAnswer={selectAnswer}
          onPrev={goPrev}
          onNext={goNext}
        />
      )}

      {view === 'report' && report && (
        <ReportView
          report={report}
          axes={axes}
          personas={personas}
          isPersonasModalOpen={isPersonasModalOpen}
          onOpenPersonasModal={handleOpenPersonasModal}
          onClosePersonasModal={handleClosePersonasModal}
          onRestartTest={handleRestartTest}
        />
      )}
    </div>
  );
}
