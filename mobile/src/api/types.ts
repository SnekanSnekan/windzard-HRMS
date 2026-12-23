// Shapes the HRMS API returns, kept as close to the web's JSON as possible (Mongo field names,
// 24-hex `_id`, ISO date strings). Domain types for each module live beside its screens'
// queries in src/api/<module>.ts.

/** { "LV-REQ": ["view", "approve"], … } — /api/me/permissions `grants`. */
export type Grants = Record<string, readonly string[] | undefined>;

export type Access = { superAdmin: boolean; grants: Grants };

export type Ref = { _id: string; name: string };

export type User = {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  mobileNumber?: string;
  userType?: 'employer' | 'employee';
  employeeId?: string;
  /** The mobile session endpoint populates these; the web's currentuser sends ids. */
  department?: Ref | string | null;
  designation?: Ref | string | null;
  dateOfJoining?: string;
  photo?: string[];
};

export type Session = { user: User; access: Access };

export const fullName = (u: Pick<User, 'firstName' | 'lastName'>) =>
  `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim();

export const initials = (u: Pick<User, 'firstName' | 'lastName'>) =>
  `${u.firstName?.[0] ?? ''}${u.lastName?.[0] ?? ''}`.toUpperCase() || '•';

export const refName = (r: Ref | string | null | undefined) =>
  r && typeof r === 'object' ? r.name : '';
