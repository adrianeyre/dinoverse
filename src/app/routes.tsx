import type { RouteObject } from 'react-router';
import {
  JournalPage,
  SameTimePage,
  ParkPage,
  PrintModelsPage,
  PrintablesPage,
  CreatePage,
  PaintPage,
  AboutSciencePage,
  VolcanoMakerPage,
  SkeletonPage,
} from './lazy-pages';
import { Layout } from './Layout';
import { HeadTags } from './useHeadTags';
import { HomePage } from './HomePage';
import { NotFoundPage } from './NotFoundPage';
import { BrowsePage } from '../features/dinosaurs/BrowsePage';
import { CreaturePage } from '../features/dinosaurs/CreaturePage';
import { BigQuizPage } from '../features/quiz/BigQuizPage';
import { MiniQuizPage } from '../features/quiz/MiniQuizPage';
import { LineupPage } from '../features/size/LineupPage';
import { SizePage } from '../features/size/SizePage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { CreditsPage } from '../features/settings/CreditsPage';
import { QuestionBankPage } from '../features/settings/QuestionBankPage';
import { GamePage, GamesHubPage } from '../features/games/GamesHubPage';
import { TimelinePage } from '../features/timeline/TimelinePage';
import { FossilMapPage } from '../features/map/FossilMapPage';
import { CollectionPage } from '../features/collection/CollectionPage';
import { getGame } from '../features/games/registry';
import { creature, title, volcano } from './page-title';

export const routes: RouteObject[] = [
  {
    path: '/',
    element: (
      <>
        <HeadTags />
        <Layout />
      </>
    ),
    children: [
      { index: true, element: <HomePage />, handle: title() },
      { path: 'browse', element: <BrowsePage />, handle: title('Browse Creatures') },
      { path: 'creatures/:id', element: <CreaturePage />, handle: title(creature('')) },
      {
        path: 'creatures/:id/quiz',
        element: <MiniQuizPage />,
        handle: title(creature('Mini quiz')),
      },
      { path: 'creatures/:id/size', element: <SizePage />, handle: title(creature('How big?')) },
      {
        path: 'creatures/:id/same-time',
        element: <SameTimePage />,
        handle: title(creature('Who lived at the same time?')),
      },
      {
        path: 'creatures/:id/paint',
        element: <PaintPage />,
        handle: title(creature('Colour it in')),
      },
      { path: 'skeleton', element: <SkeletonPage />, handle: title('Skeleton explorer') },
      { path: 'skeleton/:id', element: <SkeletonPage />, handle: title('Skeleton explorer') },
      { path: 'quiz', element: <BigQuizPage />, handle: title('Big quiz') },
      { path: 'lineup', element: <LineupPage />, handle: title('Size lineup') },
      { path: 'games', element: <GamesHubPage />, handle: title('Games') },
      {
        path: 'games/:gameId',
        element: <GamePage />,
        handle: title(({ gameId }) => getGame(gameId)?.name ?? 'Game not found'),
      },
      { path: 'timeline', element: <TimelinePage />, handle: title('Timeline') },
      { path: 'fossil-map', element: <FossilMapPage />, handle: title('Where fossils were found') },
      { path: 'collection', element: <CollectionPage />, handle: title('My Collection') },
      { path: 'journal', element: <JournalPage />, handle: title('My Journal') },
      { path: 'park', element: <ParkPage />, handle: title('My Dino Park') },
      { path: 'create', element: <CreatePage />, handle: title('Design a dinosaur') },
      { path: 'create/:id', element: <CreatePage />, handle: title('Design a dinosaur') },
      { path: 'volcano', element: <VolcanoMakerPage />, handle: title('Volcano Maker') },
      { path: 'volcano/:id', element: <VolcanoMakerPage />, handle: title(volcano()) },
      { path: 'settings', element: <SettingsPage />, handle: title('Settings') },
      { path: 'settings/questions', element: <QuestionBankPage />, handle: title('Question bank') },
      { path: 'credits', element: <CreditsPage />, handle: title('Credits') },
      { path: 'about-science', element: <AboutSciencePage />, handle: title('About the science') },
      { path: 'printables', element: <PrintablesPage />, handle: title('Printables') },
      {
        path: 'printables/3d-models',
        element: <PrintModelsPage />,
        handle: title('3D-printable models'),
      },
      { path: '*', element: <NotFoundPage />, handle: title('Page not found') },
    ],
  },
];
