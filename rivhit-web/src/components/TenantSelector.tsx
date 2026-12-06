import type { UserTenant } from '../types/auth';
import { Icon } from './Icon';

interface TenantSelectorProps {
  /** compact: the desktop header control. wide: the full-width mobile row with the employee name. */
  variant: 'compact' | 'wide';
  employeeName: string;
  tenants: UserTenant[];
  selectedTenantId: number;
  onSelect: (tenantId: number) => void;
  disabled: boolean;
  loading: boolean;
}

/**
 * Company selector (states 6–8).
 * - One company: plain text, nothing to operate.
 * - Several companies: a styled box with a transparent native <select> on top, so the
 *   browser provides the menu, keyboard handling and screen-reader support.
 */
export function TenantSelector({ variant, employeeName, tenants, selectedTenantId, onSelect, disabled, loading }: TenantSelectorProps) {
  const selectedTenant = tenants.find((tenant) => tenant.tenantId === selectedTenantId);
  const companyName = selectedTenant?.tenantName ?? '';
  const isChoice = tenants.length > 1;

  const classNames = ['tenant-selector', `tenant-selector--${variant}`];
  if (!isChoice) classNames.push('tenant-selector--static');
  if (disabled) classNames.push('is-disabled');

  return (
    <div className={classNames.join(' ')}>
      {loading ? <span className="spinner spinner--on-light" aria-hidden="true" /> : <Icon name="building-2" className="tenant-selector__icon" />}

      {variant === 'wide' ? (
        <span className="tenant-selector__text">
          <span className="tenant-selector__employee">{employeeName}</span>
          <span className="tenant-selector__company">{companyName}</span>
        </span>
      ) : (
        <span className="tenant-selector__company">{companyName}</span>
      )}

      {isChoice && (
        <>
          <Icon name="chevron-down" className="tenant-selector__chevron" />
          <select
            className="tenant-selector__select"
            aria-label="Company"
            value={selectedTenantId}
            disabled={disabled}
            onChange={(event) => onSelect(Number(event.target.value))}
          >
            {tenants.map((tenant) => (
              <option key={tenant.tenantId} value={tenant.tenantId}>
                {tenant.tenantName}
              </option>
            ))}
          </select>
        </>
      )}
    </div>
  );
}
