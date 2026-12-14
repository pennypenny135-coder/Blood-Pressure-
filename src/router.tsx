import { Navigate, createHashRouter, useRouteError } from 'react-router-dom';
import Layout from './components/Layout';
import ChartsPage from './pages/ChartsPage';
import HistoryPage from './pages/HistoryPage';
import RecordPage from './pages/RecordPage';
import ReportPage from './pages/ReportPage';
import SettingsPage from './pages/SettingsPage';

function RouteError() {
  const error = useRouteError();
  const detail = error instanceof Error ? error.message : '';
  return (
    <div className="mx-auto max-w-lg p-6 text-center">
      <h1 className="text-2xl font-bold text-red-800">頁面出咗問題</h1>
      <p className="mt-2 text-base text-slate-700">你嘅記錄冇受影響。請重新載入，或者返去記錄頁。</p>
      {detail && <p className="mt-2 break-words text-sm text-slate-500">{detail}</p>}
      <a
        href="./#/record"
        onClick={() => window.setTimeout(() => window.location.reload(), 0)}
        className="mt-4 inline-flex min-h-12 items-center rounded-xl bg-teal-700 px-6 text-base font-semibold text-white"
      >
        返去記錄頁
      </a>
    </div>
  );
}

// 用 hash 路由：同 Vercel／Cloudflare Pages 嘅任何 base path 都兼容，亦唔使 SPA rewrite
export const router = createHashRouter([
  {
    path: '/',
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Navigate to="/record" replace /> },
      { path: 'record', element: <RecordPage /> },
      { path: 'history', element: <HistoryPage /> },
      { path: 'charts', element: <ChartsPage /> },
      { path: 'report', element: <ReportPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <Navigate to="/record" replace /> },
    ],
  },
]);
