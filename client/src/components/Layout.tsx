import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { ClipboardList, FileClock, LayoutDashboard, NotebookPen } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: '作业大厅', icon: LayoutDashboard, end: true },
  { to: '/my', label: '我的作业台', icon: NotebookPen, end: false },
  { to: '/records', label: '作业记录', icon: FileClock, end: false },
];

const Layout = () => {
  const location = useLocation();
  const onPublishPage = location.pathname.startsWith('/publish');

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 lg:h-16 lg:flex-nowrap lg:gap-6 lg:px-6 lg:py-0">
          <div className="flex min-w-0 shrink-0 items-center gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
              <ClipboardList className="size-4" aria-hidden="true" />
            </span>
            <span className="font-display text-[16px]">作业中心</span>
          </div>
          <div className="order-2 ml-auto flex shrink-0 items-center gap-2 lg:order-3 lg:ml-auto">
            {onPublishPage ? null : (
              <Button asChild size="sm">
                <NavLink to="/publish">发布作业</NavLink>
              </Button>
            )}
          </div>
          <nav
            className="order-last -mx-1 flex w-full min-w-0 items-center gap-1 overflow-x-auto px-1 lg:order-2 lg:mx-0 lg:ml-6 lg:w-auto lg:overflow-visible lg:px-0"
            aria-label="主导航"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    'relative flex h-10 shrink-0 items-center gap-1.5 px-2 sm:px-3 text-[13px] transition-colors duration-150 lg:h-16',
                    isActive
                      ? 'font-semibold text-primary'
                      : 'text-muted-foreground hover:text-foreground',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    <item.icon className="size-4" aria-hidden="true" />
                    {item.label}
                    <span
                      aria-hidden="true"
                      className={
                        isActive
                          ? 'absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary'
                          : 'hidden'
                      }
                    />
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6 sm:py-6">
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;
