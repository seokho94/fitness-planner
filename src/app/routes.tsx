import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { RouteErrorScreen } from './ErrorBoundary';
import { AppLayout } from './layout/AppLayout';
import type { ScreenHandle } from './navigation/screenHandle';
import { BodyMeasurementFormPage } from './pages/body/BodyMeasurementFormPage';
import { BodyPage } from './pages/body/BodyPage';
import { ExerciseDetailPage } from './pages/exercises/ExerciseDetailPage';
import { ExerciseFormPage } from './pages/exercises/ExerciseFormPage';
import { ExerciseLibraryPage, ExercisePickerRoute } from './pages/exercises/ExerciseLibraryPage';
import { HistoryPage } from './pages/history/HistoryPage';
import { SessionDetailPage } from './pages/history/SessionDetailPage';
import { StatsPage } from './pages/history/StatsPage';
import { HomePage } from './pages/home/HomePage';
import { WeeklyPlanPage } from './pages/routines/WeeklyPlanPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { RoutineEditorPage } from './pages/routines/RoutineEditorPage';
import { RoutineListPage } from './pages/routines/RoutineListPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { SessionSummaryPage } from './pages/workout/SessionSummaryPage';
import { WorkoutSessionPage } from './pages/workout/WorkoutSessionPage';

function screen(handle: ScreenHandle): ScreenHandle {
  return handle;
}

const toRoutines = () => '/routines';
const toExercises = () => '/exercises';
const toHome = () => '/';
const toHistory = () => '/history';
const toBody = () => '/body';

/** 루틴 편집(S-06) 아래 선택 모드 S-02. 부모 경로는 편집 화면 */
function routinePicker(parent: ScreenHandle['parent']): RouteObject {
  return {
    path: 'exercises',
    element: <ExercisePickerRoute />,
    handle: screen({ screen: 'S-02', title: '운동 선택', tabBar: false, parent }),
  };
}

/** IA 2.1절 경로 표, 2.2절 라우트 구성 */
export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    errorElement: <RouteErrorScreen />,
    children: [
      {
        index: true,
        element: <HomePage />,
        handle: screen({ screen: 'S-01', title: '홈', tabBar: true }),
      },
      {
        path: 'exercises',
        element: <ExerciseLibraryPage />,
        handle: screen({
          screen: 'S-02',
          title: '운동 라이브러리',
          tabBar: true,
          parent: toRoutines,
        }),
      },
      {
        path: 'exercises/new',
        element: <ExerciseFormPage />,
        handle: screen({ screen: 'S-04', title: '운동 추가', tabBar: false, parent: toExercises }),
      },
      {
        path: 'exercises/:exerciseId',
        element: <ExerciseDetailPage />,
        handle: screen({ screen: 'S-03', title: '운동 상세', tabBar: true, parent: toExercises }),
      },
      {
        path: 'exercises/:exerciseId/edit',
        element: <ExerciseFormPage />,
        handle: screen({
          screen: 'S-04',
          title: '운동 편집',
          tabBar: false,
          parent: (p) => `/exercises/${p.exerciseId}`,
        }),
      },
      {
        path: 'routines',
        element: <RoutineListPage />,
        handle: screen({ screen: 'S-05', title: '루틴', tabBar: true }),
      },
      {
        path: 'routines/plan',
        element: <WeeklyPlanPage />,
        handle: screen({ screen: 'S-07', title: '주간 계획', tabBar: true, parent: toRoutines }),
      },
      {
        path: 'routines/new',
        element: <RoutineEditorPage />,
        handle: screen({ screen: 'S-06', title: '새 루틴', tabBar: false, parent: toRoutines }),
        children: [routinePicker(() => '/routines/new')],
      },
      {
        path: 'routines/:routineId/edit',
        element: <RoutineEditorPage />,
        handle: screen({ screen: 'S-06', title: '루틴 편집', tabBar: false, parent: toRoutines }),
        children: [routinePicker((p) => `/routines/${p.routineId}/edit`)],
      },
      {
        // S-09 휴식 타이머는 경로 없이 이 화면 위 바텀시트로 연다.
        path: 'workout',
        element: <WorkoutSessionPage />,
        handle: screen({
          screen: 'S-08',
          title: '운동 세션',
          tabBar: false,
          hideAllNav: true,
          parent: toHome,
          alwaysParent: true,
        }),
        children: [
          {
            path: 'exercises',
            element: <ExercisePickerRoute />,
            handle: screen({
              screen: 'S-02',
              title: '운동 선택',
              tabBar: false,
              hideAllNav: true,
              parent: () => '/workout',
            }),
          },
        ],
      },
      {
        path: 'workout/summary/:sessionId',
        element: <SessionSummaryPage />,
        handle: screen({
          screen: 'S-10',
          title: '세션 요약',
          tabBar: false,
          parent: toHome,
          alwaysParent: true,
          replaceToParent: true,
        }),
      },
      {
        path: 'history',
        element: <HistoryPage />,
        handle: screen({ screen: 'S-11', title: '히스토리', tabBar: true }),
      },
      {
        path: 'history/sessions/:sessionId',
        element: <SessionDetailPage />,
        handle: screen({ screen: 'S-12', title: '세션 상세', tabBar: true, parent: toHistory }),
      },
      {
        path: 'history/stats',
        element: <StatsPage />,
        handle: screen({ screen: 'S-13', title: '통계', tabBar: true, parent: toHistory }),
      },
      {
        path: 'body',
        element: <BodyPage />,
        handle: screen({ screen: 'S-14', title: '체성분', tabBar: true }),
      },
      {
        path: 'body/new',
        element: <BodyMeasurementFormPage />,
        handle: screen({ screen: 'S-15', title: '측정 추가', tabBar: false, parent: toBody }),
      },
      {
        path: 'body/:measurementId/edit',
        element: <BodyMeasurementFormPage />,
        handle: screen({ screen: 'S-15', title: '측정 수정', tabBar: false, parent: toBody }),
      },
      {
        path: 'settings',
        element: <SettingsPage />,
        handle: screen({ screen: 'S-16', title: '설정', tabBar: true }),
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];

/**
 * 앱 라우터. 웹 호스팅이 SPA 폴백을 지원하지 않으면 createHashRouter로 바꾼다(경로는 그대로, IA 2.2절).
 */
export function createAppRouter() {
  return createBrowserRouter(routes);
}
