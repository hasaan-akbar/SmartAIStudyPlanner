import { Link, useLocation } from 'react-router-dom';
import { PUBLIC_ROUTES } from '../../app/constants/routes';
import PublicLayout from '../layout/PublicLayout';

export default function PendingScreenNotice({ title, description }) {
  const { pathname } = useLocation();

  return (
    <PublicLayout>
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="max-w-xl bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col gap-4">
          <span className="inline-flex items-center self-start px-2.5 py-0.5 rounded-full bg-surface-subtle text-text-secondary font-label text-label-md">
            Route registered · {pathname}
          </span>
          <h1 className="font-headline text-headline-lg text-primary-navy">{title}</h1>
          <p className="font-body text-body-md text-text-secondary text-pretty">
            {description ||
              'This route is registered in the application router and will be connected to its dedicated screen implementation in an upcoming development step.'}
          </p>
          <div className="pt-2">
            <Link
              to={PUBLIC_ROUTES.HOME}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change"
            >
              Return to Landing Page
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
