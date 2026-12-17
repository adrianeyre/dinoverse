import { lazy } from 'react';

/** Pages added in Phases 5 to 7b load on first visit, so the main bundle stays small. */
export const JournalPage = lazy(() =>
  import('../features/collection/JournalPage').then((module) => ({ default: module.JournalPage })),
);
export const SameTimePage = lazy(() =>
  import('../features/timeline/SameTimePage').then((module) => ({ default: module.SameTimePage })),
);
export const ParkPage = lazy(() =>
  import('../features/park/ParkPage').then((module) => ({ default: module.ParkPage })),
);
export const PrintModelsPage = lazy(() =>
  import('../features/printables/PrintModelsPage').then((module) => ({
    default: module.PrintModelsPage,
  })),
);
export const PrintablesPage = lazy(() =>
  import('../features/printables/PrintablesPage').then((module) => ({
    default: module.PrintablesPage,
  })),
);
export const CreatePage = lazy(() =>
  import('../features/creative/CreatePage').then((module) => ({ default: module.CreatePage })),
);
export const AboutSciencePage = lazy(() =>
  import('../features/science/AboutSciencePage').then((module) => ({
    default: module.AboutSciencePage,
  })),
);
export const SkeletonPage = lazy(() =>
  import('../features/skeleton/SkeletonPage').then((module) => ({
    default: module.SkeletonPage,
  })),
);
export const PaintPage = lazy(() =>
  import('../features/creative/paint/PaintPage').then((module) => ({ default: module.PaintPage })),
);
export const VolcanoMakerPage = lazy(() =>
  import('../features/volcano/VolcanoMakerPage').then((module) => ({
    default: module.VolcanoMakerPage,
  })),
);
