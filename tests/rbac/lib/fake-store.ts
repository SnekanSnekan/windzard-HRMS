/*
 * In-memory RbacStore for tests/rbac/roles-service.test.ts.
 *
 * Mirrors what the Mongoose store guarantees: revision-filtered updates, a
 * unique live name (E11000 when `simulateDuplicateKey` is set, as the index
 * would), and a transaction that commits whole or not at all — the state is
 * snapshotted before `fn` and restored if it throws.
 */
import type { GrantPair } from "../../../src/lib/rbac/catalogue.ts";
import type { AuditRow } from "../../../src/server/rbac/audit.ts";
import type { RbacStore, RbacTx, StoredRole, StoredUser, UserCounts } from "../../../src/server/rbac/roles-service.ts";

export type FakeRole = StoredRole & { nameLower: string; isDeleted: boolean; deletedAt: Date | null; createdBy: string | null };
export type FakeUser = StoredUser & { isAdmin?: boolean; role?: string };

let seq = 0x100;
export const newId = () => (seq++).toString(16).padStart(24, "0");

export function fakeRole(over: Partial<FakeRole> & { name: string; permissions?: GrantPair[] }): FakeRole {
  return {
    _id: newId(),
    key: null,
    description: "",
    isSystem: false,
    superAdmin: false,
    revision: 1,
    permissions: [],
    copiedFrom: null,
    updatedAt: new Date(0),
    updatedBy: null,
    nameLower: over.name.toLowerCase(),
    isDeleted: false,
    deletedAt: null,
    createdBy: null,
    ...over,
  };
}

type State = { roles: FakeRole[]; users: FakeUser[]; version: number; audits: AuditRow[] };

export function createFakeStore(initial: { roles: FakeRole[]; users: FakeUser[]; version?: number }) {
  const state: State = { roles: initial.roles, users: initial.users, version: initial.version ?? 1, audits: [] };
  const knobs = {
    /** Make the next insertRole throw an E11000, as the unique index would. */
    simulateDuplicateKey: false,
    /** Make the next revision-filtered update miss, as a concurrent writer would. */
    simulateRace: false,
    /** Make the audit insert fail, to prove the transaction rolls back. */
    failAudit: false,
    transactions: 0,
  };
  /** Writes by a "concurrent" writer: applied after our transaction, never rolled back with it. */
  const concurrent: Array<() => void> = [];
  const live = () => state.roles.filter((r) => !r.isDeleted);
  const clone = <T>(v: T): T => structuredClone(v);

  const tx: RbacTx = {
    async findLiveRoleByName(nameLower) {
      const r = live().find((x) => x.nameLower === nameLower);
      return r ? { _id: r._id } : null;
    },
    async insertRole(doc) {
      if (knobs.simulateDuplicateKey) {
        knobs.simulateDuplicateKey = false;
        throw Object.assign(new Error("E11000 duplicate key error"), { code: 11000 });
      }
      const role = fakeRole({ ...doc, key: null, updatedAt: new Date() });
      state.roles.push(role);
      return role._id;
    },
    async updateRole(id, revision, set) {
      const r = live().find((x) => x._id === id);
      if (knobs.simulateRace) {
        knobs.simulateRace = false;
        concurrent.push(() => {
          const x = state.roles.find((y) => y._id === id);
          if (x) x.revision += 1;
        });
        return false;
      }
      if (!r || r.revision !== revision) return false;
      Object.assign(r, set, { updatedAt: new Date() });
      return true;
    },
    async countHolders(roleId) {
      return state.users.filter((u) => (u.roleIds ?? []).includes(roleId)).length;
    },
    async updateUserRoles(id, revision, set) {
      const u = state.users.find((x) => x._id === id);
      if (knobs.simulateRace) {
        knobs.simulateRace = false;
        concurrent.push(() => {
          const x = state.users.find((y) => y._id === id);
          if (x) x.rolesRevision = (x.rolesRevision ?? 1) + 1;
        });
        return false;
      }
      if (!u || (u.rolesRevision ?? 1) !== revision) return false;
      Object.assign(u, set);
      return true;
    },
    async bumpVersion() {
      return ++state.version;
    },
    async audit(row) {
      if (knobs.failAudit) throw new Error("audit write failed");
      state.audits.push(row);
    },
  };

  const store: RbacStore = {
    async listRoles() {
      return clone(live());
    },
    async findRole(id) {
      const r = live().find((x) => x._id === id);
      return r ? clone(r) : null;
    },
    async userCounts() {
      const counts: UserCounts = { byRole: {}, unassignedEmployers: 0, unassignedOthers: 0 };
      for (const u of state.users) {
        if (u.roleIds?.length) for (const id of u.roleIds) counts.byRole[id] = (counts.byRole[id] ?? 0) + 1;
        else if (u.userType === "employer") counts.unassignedEmployers++;
        else counts.unassignedOthers++;
      }
      return counts;
    },
    async userNames(ids) {
      return Object.fromEntries(
        state.users.filter((u) => ids.includes(u._id)).map((u) => [u._id, `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim()])
      );
    },
    async findUser(id) {
      const u = state.users.find((x) => x._id === id);
      return u ? clone(u) : null;
    },
    async transaction(fn) {
      knobs.transactions++;
      const snapshot = clone({ roles: state.roles, users: state.users, version: state.version, audits: state.audits });
      try {
        return await fn(tx);
      } catch (error) {
        state.roles.splice(0, state.roles.length, ...snapshot.roles);
        state.users.splice(0, state.users.length, ...snapshot.users);
        state.version = snapshot.version;
        state.audits.splice(0, state.audits.length, ...snapshot.audits);
        throw error;
      } finally {
        for (const write of concurrent.splice(0)) write();
      }
    },
  };

  return { store, state, knobs };
}
