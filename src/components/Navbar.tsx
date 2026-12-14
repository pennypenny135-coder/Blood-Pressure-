import { NavLink } from 'react-router-dom';
import { cn } from '../utils/cn';
import { ChartIcon, DocIcon, GearIcon, HeartPulseIcon, ListIcon, PencilIcon } from './icons';

const TABS = [
  { to: '/record', label: '記錄', Icon: PencilIcon },
  { to: '/history', label: '歷史', Icon: ListIcon },
  { to: '/charts', label: '睇圖', Icon: ChartIcon },
  { to: '/report', label: '報告', Icon: DocIcon },
  { to: '/settings', label: '設定', Icon: GearIcon },
];

export default function Navbar() {
  return (
    <>
      {/* 桌面／平板：左 sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-teal-100 bg-white md:flex">
        <div className="flex items-center gap-3 px-5 py-6 text-teal-800">
          <HeartPulseIcon width={36} height={36} />
          <span className="text-2xl font-extrabold">血壓日誌</span>
        </div>
        <nav aria-label="主選單" className="flex flex-col gap-2 px-3">
          {TABS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex min-h-14 items-center gap-3 rounded-xl px-4 text-lg font-semibold transition-colors',
                  isActive ? 'bg-teal-700 text-white' : 'text-slate-700 hover:bg-teal-50'
                )
              }
            >
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>
        <p className="mt-auto px-5 pb-6 text-sm text-slate-500">數據只存喺你部機，唔會上傳。</p>
      </aside>

      {/* 手機：底欄 5 tab */}
      <nav
        aria-label="主選單"
        className="no-print safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-teal-100 bg-white md:hidden"
      >
        <ul className="grid grid-cols-5">
          {TABS.map(({ to, label, Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-16 flex-col items-center justify-center gap-0.5 text-sm font-semibold transition-colors',
                    isActive ? 'text-teal-800' : 'text-slate-500'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={cn('flex h-8 w-14 items-center justify-center rounded-full', isActive && 'bg-teal-100')}>
                      <Icon />
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
