import { splitWindow } from "@/server/db/cutover";

import type {
  AttendanceCriteria,
  AttendanceRecord,
  AttendanceRepo,
  AttendanceSortField,
  ListOptions,
} from "./types";

/*
 * One logical attendance table over two databases (plan §6).
 *
 *   createdAt <  cutover → `legacy`  (MongoDB)
 *   createdAt >= cutover → `current` (PostgreSQL)
 *
 * Reads split the createdAt window at the cutover and only ask a store whose
 * side the window reaches. New days are opened in Postgres; an existing row is
 * updated or deleted in whichever store holds it, so a day opened just before
 * the cutover can still be closed, and admins can still correct history.
 */

/** Deepest row a non-time sort will merge across both stores (plan §6.2). */
export const MERGE_CAP = 2000;

/** Sorts that follow the partition key, so the stores simply concatenate. */
const TIME_SORTS = new Set<AttendanceSortField>(["createdAt", "date"]);

/** A Mongoose document → the plain object it serialises to, tagged with its store. */
function legacyRecord(doc: AttendanceRecord): AttendanceRecord {
  const plain = typeof doc?.toJSON === "function" ? doc.toJSON() : { ...doc };
  return { ...plain, source: "legacy" };
}

/** MongoDB's order for the values these columns hold: null/missing lowest, then strings/dates. */
function compareValues(a: unknown, b: unknown): number {
  const missingA = a === null || a === undefined;
  const missingB = b === null || b === undefined;
  if (missingA || missingB) return missingA === missingB ? 0 : missingA ? -1 : 1;
  const x = a instanceof Date ? a.getTime() : a;
  const y = b instanceof Date ? b.getTime() : b;
  return x < (y as any) ? -1 : x > (y as any) ? 1 : 0;
}

export function compareRecords(field: AttendanceSortField, direction: 1 | -1) {
  return (a: AttendanceRecord, b: AttendanceRecord) =>
    direction * compareValues(a[field], b[field]) || direction * compareValues(String(a._id), String(b._id));
}

export class HybridAttendanceRepo implements AttendanceRepo {
  private readonly current: AttendanceRepo;
  private readonly legacy: AttendanceRepo;
  private readonly cutover: Date;

  // plain assignments, not parameter properties: Node's type stripping (the tests) cannot run those
  constructor(current: AttendanceRepo, legacy: AttendanceRepo, cutover: Date) {
    this.current = current;
    this.legacy = legacy;
    this.cutover = cutover;
  }

  /** The criteria each store should answer; null when the window misses that store. */
  private split(criteria: AttendanceCriteria) {
    const { legacy, current } = splitWindow(criteria.created, this.cutover);
    return {
      legacy: legacy ? { ...criteria, created: legacy } : null,
      current: current ? { ...criteria, created: current } : null,
    };
  }

  async count(criteria: AttendanceCriteria) {
    const sides = this.split(criteria);
    const [current, legacy] = await Promise.all([
      sides.current ? this.current.count(sides.current) : 0,
      sides.legacy ? this.legacy.count(sides.legacy) : 0,
    ]);
    return current + legacy;
  }

  async list(criteria: AttendanceCriteria, options: ListOptions = {}) {
    const sides = this.split(criteria);
    const field = options.sort?.field ?? "createdAt";
    const direction = options.sort?.direction ?? -1;

    const fromCurrent = async (c: AttendanceCriteria | null, o: ListOptions) => (c ? this.current.list(c, o) : []);
    const fromLegacy = async (c: AttendanceCriteria | null, o: ListOptions) =>
      c ? (await this.legacy.list(c, o)).map(legacyRecord) : [];

    if (TIME_SORTS.has(field)) {
      /*
       * The stores hold disjoint time ranges, so the order is a concatenation:
       * newest first means every Postgres row precedes every Mongo row.
       */
      const first = direction === -1
        ? { read: fromCurrent, criteria: sides.current, store: this.current }
        : { read: fromLegacy, criteria: sides.legacy, store: this.legacy };
      const second = direction === -1
        ? { read: fromLegacy, criteria: sides.legacy }
        : { read: fromCurrent, criteria: sides.current };

      if (options.limit === undefined) {
        const [a, b] = await Promise.all([first.read(first.criteria, options), second.read(second.criteria, options)]);
        return [...a, ...b];
      }

      const offset = options.offset ?? 0;
      const firstTotal = first.criteria ? await first.store.count(first.criteria) : 0;
      const rows: AttendanceRecord[] = [];
      if (offset < firstTotal) rows.push(...(await first.read(first.criteria, { ...options, offset, limit: options.limit })));
      const remaining = options.limit - rows.length;
      if (remaining > 0) {
        rows.push(...(await second.read(second.criteria, { ...options, offset: Math.max(0, offset - firstTotal), limit: remaining })));
      }
      return rows;
    }

    /*
     * Any other column: each store returns its own first `offset + limit`
     * rows in the shared order, and the page is cut from their merge. Both
     * stores order identically (pg.ts orderBy), so the merge is exact.
     */
    const offset = options.offset ?? 0;
    const depth = options.limit === undefined ? undefined : Math.min(offset + options.limit, MERGE_CAP);
    const window: ListOptions = { ...options, offset: 0, ...(depth === undefined ? {} : { limit: depth }) };
    const [a, b] = await Promise.all([fromCurrent(sides.current, window), fromLegacy(sides.legacy, window)]);
    const merged = [...a, ...b].sort(compareRecords(field, direction));
    return options.limit === undefined ? merged : merged.slice(offset, offset + options.limit);
  }

  async findById(id: string) {
    return (await this.current.findById(id)) ?? (await this.legacy.findById(id));
  }

  async openDay(userId: string, stamp: string, extra: Record<string, unknown>, today: { from: Date; to: Date }) {
    // before the cutover instant, days still open in MongoDB
    if (new Date(stamp) < this.cutover) return this.legacy.openDay(userId, stamp, extra, today);

    // on the cutover day itself the window can reach back into MongoDB
    if (today.from < this.cutover) {
      const [existing] = await this.legacy.list({ userId, created: { from: today.from, to: this.cutover } }, { limit: 1 });
      if (existing) return { record: existing, created: false };
    }
    return this.current.openDay(userId, stamp, extra, today);
  }

  async update(id: string, guard: Record<string, unknown>, patch: Record<string, unknown>) {
    if (await this.current.findById(id)) return this.current.update(id, guard, patch);
    return this.legacy.update(id, guard, patch);
  }

  async closeStaleSessions(userId: string, before: Date, set: Record<string, unknown>) {
    const [current, legacy] = await Promise.all([
      this.current.closeStaleSessions(userId, before, set),
      this.legacy.closeStaleSessions(userId, before, set),
    ]);
    return current + legacy;
  }

  async delete(id: string) {
    if (await this.current.findById(id)) return this.current.delete(id);
    return this.legacy.delete(id);
  }
}
