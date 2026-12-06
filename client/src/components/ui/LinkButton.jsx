import { Link } from 'react-router-dom';
import { buttonClassName } from './buttonStyles';

export default function LinkButton({
  to,
  variant = 'primary',
  className = '',
  children,
  ...props
}) {
  return (
    <Link to={to} className={buttonClassName(variant, className)} {...props}>
      {children}
    </Link>
  );
}
