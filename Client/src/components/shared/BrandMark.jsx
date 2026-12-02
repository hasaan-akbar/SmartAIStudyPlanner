import { Link } from 'react-router-dom';
import { PUBLIC_ROUTES } from '../../app/constants/routes';

export default function BrandMark({
  size = 'md',
  variant = 'light',
  asLink = true,
  to = PUBLIC_ROUTES.HOME,
}) {
  const iconBoxSize =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-9 h-9' : 'w-8 h-8';
  const imgSize = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  const isDark = variant === 'dark';

  const boxTone = isDark
    ? 'bg-primary text-on-primary'
    : 'bg-primary-navy text-on-primary-navy';
  const textTone = isDark ? 'text-on-primary-navy' : 'text-primary-navy';

  const content = (
    <>
      <span
        className={`inline-flex items-center justify-center ${iconBoxSize} rounded ${boxTone} shrink-0`}
      >
        <img
          src="/images/logo/smart-ai-icon-white.svg"
          alt=""
          aria-hidden="true"
          className={`${imgSize} object-contain`}
        />
      </span>
      <span className={`font-headline text-title-md ${textTone} whitespace-nowrap`}>
        Smart AI Study Planner
      </span>
    </>
  );

  if (!asLink) {
    return <div className={`flex items-center gap-2.5 ${textTone}`}>{content}</div>;
  }

  return (
    <Link
      to={to}
      className={`flex items-center gap-2.5 ${textTone} focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded`}
    >
      {content}
    </Link>
  );
}
