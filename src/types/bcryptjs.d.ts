/**
 * bcryptjs 2.4.3 ships no types and `@types/bcryptjs` is not a dependency of
 * this project, so the two calls the auth routes make are declared here.
 * Delete this file if the package (or its types) is ever added.
 */
declare module "bcryptjs" {
  export function hash(data: string, saltOrRounds: string | number): Promise<string>;
  export function compare(data: string, encrypted: string): Promise<boolean>;
  export function genSalt(rounds?: number): Promise<string>;
  export function hashSync(data: string, saltOrRounds: string | number): string;
  export function compareSync(data: string, encrypted: string): boolean;
  const bcrypt: {
    hash: typeof hash;
    compare: typeof compare;
    genSalt: typeof genSalt;
    hashSync: typeof hashSync;
    compareSync: typeof compareSync;
  };
  export default bcrypt;
}
