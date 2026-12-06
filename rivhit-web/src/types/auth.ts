// Mirrors Rivhit.Api/Models/Results/CurrentUserResultModel.cs (JSON is camelCase).

/** GET /api/auth/me → tenants[] */
export interface UserTenant {
  tenantId: number;
  tenantName: string;
  role: string;
}

/** GET /api/auth/me */
export interface CurrentUser {
  userId: number;
  email: string;
  firstName: string;
  lastName: string;
  tenants: UserTenant[];
}
