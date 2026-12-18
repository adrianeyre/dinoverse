import { Link, useParams } from 'react-router';
import { getCreature, questions } from '../../data';
import { CreatureNotFound } from '../dinosaurs/CreatureNotFound';
import { miniQuizFor } from './engine';
import { QuizRunner } from './QuizRunner';
import { miniQuizId } from './rewards';

/** A Creature's three-question Mini quiz with gentle feedback (PRD §8.5, Q4–Q8). */
export function MiniQuizPage() {
  const { id } = useParams();
  const creature = getCreature(id);
  if (!creature) return <CreatureNotFound />;

  const quiz = miniQuizFor(creature.quiz, questions);
  const name = creature.nickname ?? creature.name;
  const back = (
    <Link to={`/creatures/${creature.id}`} className="button secondary">
      Back to {name}
    </Link>
  );

  if (quiz.length === 0) {
    return (
      <>
        <h1>{name} Mini quiz</h1>
        <p>There are no questions about {name} yet. Check back soon!</p>
        {back}
      </>
    );
  }

  return (
    <QuizRunner
      key={creature.id}
      title={`${name} Mini quiz`}
      questions={quiz}
      quizId={miniQuizId(creature.id)}
      creatureId={creature.id}
      back={back}
    />
  );
}
