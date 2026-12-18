import { useState } from 'react';
import { Link } from 'react-router';
import { creatures, questions, regions } from '../../data';
import { bigQuiz } from './engine';
import { QuizRunner } from './QuizRunner';
import { BIG_QUIZ_ID } from './rewards';

/** Questions already asked in this visit, so "Play again" brings new ones where it can. */
const askedThisSession = new Set<string>();

function drawQuiz() {
  const quiz = bigQuiz(
    questions,
    creatures,
    regions.map((region) => region.name),
    { random: Math.random, avoid: askedThisSession },
  );
  quiz.forEach((question) => askedThisSession.add(question.id));
  return quiz;
}

/** The mixed Big quiz across every Creature (PRD Q1, Q5). */
export function BigQuizPage() {
  const [round, setRound] = useState(() => ({ id: 0, quiz: drawQuiz() }));
  return (
    <QuizRunner
      key={round.id}
      title="Big quiz"
      questions={round.quiz}
      quizId={BIG_QUIZ_ID}
      onRestart={() => setRound((previous) => ({ id: previous.id + 1, quiz: drawQuiz() }))}
      back={
        <Link to="/" className="button secondary">
          Back home
        </Link>
      }
    />
  );
}
