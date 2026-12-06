import type { UserTenant } from '../types/auth';
import { Brand } from './Brand';
import { Icon } from './Icon';
import { TenantSelector } from './TenantSelector';

interface HeaderProps {
  employeeName: string;
  tenants: UserTenant[];
  selectedTenantId: number | null;
  onSelectTenant: (tenantId: number) => void;
  selectorDisabled: boolean;
  selectorLoading: boolean;
  onLogout: () => void;
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

/**
 * Desktop: brand, company selector, avatar + name, "Log out".
 * Mobile (CSS, ≤ 640px): brand and an icon-only log out button; the selector and the
 * name move to a full-width row rendered by AttendancePage.
 */
export function Header({ employeeName, tenants, selectedTenantId, onSelectTenant, selectorDisabled, selectorLoading, onLogout }: HeaderProps) {
  return (
    <header className="app-header">
      <div className="app-header__inner">
        <Brand variant="header" />
        <div className="app-header__right">
          {selectedTenantId !== null && (
            <>
              <div className="desktop-only">
                <TenantSelector
                  variant="compact"
                  employeeName={employeeName}
                  tenants={tenants}
                  selectedTenantId={selectedTenantId}
                  onSelect={onSelectTenant}
                  disabled={selectorDisabled}
                  loading={selectorLoading}
                />
              </div>
              <span className="app-header__divider desktop-only" aria-hidden="true" />
            </>
          )}
          <div className="app-header__user desktop-only">
            <span className="avatar" aria-hidden="true">
              {initialsOf(employeeName)}
            </span>
            <span className="app-header__name">{employeeName}</span>
          </div>
          <button type="button" className="button button--ghost desktop-only" onClick={onLogout}>
            <Icon name="log-out" />
            <span>Log out</span>
          </button>
          <button type="button" className="button button--ghost icon-button mobile-only" aria-label="Log out" onClick={onLogout}>
            <Icon name="log-out" className="icon--20" />
          </button>
        </div>
      </div>
    </header>
  );
}
