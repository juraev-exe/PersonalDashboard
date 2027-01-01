import { House } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import PageBanner from '../components/scene/PageBanner';
import { navGroups } from '../components/layout/navConfig';

/** For an address that has no page, such as an old bookmark or a typing mistake. */
export default function NotFoundPage() {
  const { pathname } = useLocation();
  return (
    <div className="animate-fade-in flex flex-col gap-5">
      <PageBanner
        title="Page not found"
        subtitle={<>LifeOS has no page at <span className="break-all">{pathname.length > 60 ? `${pathname.slice(0, 60)}…` : pathname}</span>.</>}
      >
        <Link to="/" className="btn btn-primary"><House size={16} /> Go to Home</Link>
      </PageBanner>

      <nav className="tendly-card p-5" aria-label="All pages">
        <h2 className="card-title">Were you looking for one of these?</h2>
        <div className="grid grid-cols-2 gap-1 mt-3 -mx-3 sm:grid-cols-3 lg:grid-cols-4">
          {navGroups.flatMap((g) => g.items).filter((i) => i.path !== '/').map(({ path, label, icon: Icon, tone }) => (
            <Link key={path} to={path} data-tone={tone} className="flex items-center gap-3 min-h-[48px] px-3 rounded-[14px] text-[15px] font-medium text-foreground hover:bg-muted">
              <Icon size={19} style={{ color: 'var(--tone-ink)' }} /> {label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
