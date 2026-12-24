// Copied from the web's src/features/users/age.ts (same rule on both forms).
/**
 * Age in whole years on `today` for a 'yyyy-MM-dd' date of birth, or '' when
 * the date is incomplete, invalid or in the future. The user form fills Age
 * from Date Of Birth with it; Age stays editable.
 */
export function ageFrom(dob: string, today = new Date()): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dob.trim());
  if (!match) return '';
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const born = new Date(y, m - 1, d);
  if (born.getFullYear() !== y || born.getMonth() !== m - 1 || born.getDate() !== d) return '';
  let age = today.getFullYear() - y;
  // not yet had this year's birthday
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age--;
  return age >= 0 && age < 150 ? String(age) : '';
}
