import { Link } from 'react-router-dom';

export default function ListRow({ children, className = '', to, ...rest }) {
  const classes = `flex flex-wrap items-center justify-between gap-4 border-b border-line-soft py-4 last:border-b-0 ${className}`;

  if (to) {
    return (
      <Link {...rest} to={to} className={`${classes} rounded-control transition-colors hover:bg-bg`}>
        {children}
      </Link>
    );
  }

  return (
    <div {...rest} className={classes}>
      {children}
    </div>
  );
}
