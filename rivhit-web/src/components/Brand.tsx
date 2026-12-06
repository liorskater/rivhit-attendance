import { Icon } from './Icon';

/** Brand mark + "Rivhit Attendance" wordmark. The login variant is slightly larger. */
export function Brand({ variant }: { variant: 'header' | 'login' }) {
  return (
    <div className={`brand brand--${variant}`}>
      <span className="brand__mark">
        <Icon name="clock" />
      </span>
      <span className="brand__name">
        Rivhit <span className="brand__product">Attendance</span>
      </span>
    </div>
  );
}
