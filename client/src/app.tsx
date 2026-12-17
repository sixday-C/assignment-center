import { lazy, Suspense } from 'react';
import type { ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';

import Layout from './components/Layout';
import PageSkeleton from './components/PageSkeleton';
import HallPage from './pages/Hall/HallPage';
import NotFound from './pages/NotFound/NotFound';

const AssignmentPage = lazy(() => import('./pages/Assignment/AssignmentPage'));
const MyDeskPage = lazy(() => import('./pages/MyDesk/MyDeskPage'));
const RecordsPage = lazy(() => import('./pages/Records/RecordsPage'));
const SubmissionPage = lazy(() => import('./pages/submission'));

const withSuspense = (node: ReactNode) => (
  <Suspense fallback={<PageSkeleton />}>{node}</Suspense>
);

const RoutesComponent = () => {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HallPage />} />
        <Route path="publish" element={withSuspense(<AssignmentPage />)} />
        <Route path="my" element={withSuspense(<MyDeskPage />)} />
        <Route path="records" element={withSuspense(<RecordsPage />)} />
        <Route path="assignments/:id/submit" element={withSuspense(<SubmissionPage />)} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

export default RoutesComponent;
