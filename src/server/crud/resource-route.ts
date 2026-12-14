import { NextResponse } from "next/server";
import type { Model } from "mongoose";
import type { ZodType } from "zod";

import { connectDB } from "@/config/dbConfig";
import { HttpError, can, forbidden, requireUser, type Session } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { messages } from "@/server/http/messages";
import { isObjectId } from "@/server/http/object-id";
import { StorageError, verifyPayloadKeys } from "@/server/storage/service";
import type { StorageModule } from "@/server/storage/paths";
import { listQuerySchema, literal, parseSort } from "@/features/resources/list-query";
import { partialOf } from "./partial-schema";
import { isDecidedStatus, isPendingStatus } from "@/features/resources/request-status";

/*
 * One CRUD route implementation for the master-data screens (blueprint §7:
 * same URLs, methods and message strings; auth guard, then the service).
 *
 * Nine resources had the same forty lines copied nine times, each with its own
 * bugs: `params` read synchronously (so DELETE silently deleted nothing),
 * `mongoose` referenced but never imported in a catch block (ledger #33), raw
 * database errors returned to the caller, and no validation at all. They now
 * share this.
 *
 * What is deliberately preserved: every message string byte for byte, typos
 * included ("Deptartment", "Status  deleted"), and the response envelope.
 */

export type ResourceMessages = {
  list: string;
  create: string;
  update: string;
  delete: string;
};

/**
 * One `.populate()` of a read: the path, the fields to select, and optionally
 * the refs *inside* that document to populate in turn.
 *
 * The third slot exists because the offer and relieving letters print the
 * employee's Designation and Work Location, and both are refs on the User
 * document — without a nested populate they reach the letter as bare ids and
 * the letter prints nothing there.
 */
export type PopulateSpec = [path: string, fields?: string, nested?: Array<[string, string?]>];

/** Applies a config's populate tuples to a Mongoose query. */
function withPopulate<T>(find: T, populate: PopulateSpec[]): T {
  let query = find as any;
  for (const [path, select, nested] of populate) {
    query = query.populate({
      ...(select ? { path, select } : { path }),
      ...(nested?.length
        ? { populate: nested.map(([child, childSelect]) => (childSelect ? { path: child, select: childSelect } : { path: child })) }
        : {}),
    });
  }
  return query as T;
}

/**
 * The model a reference field points at, or null when the path is not one.
 *
 * `options.ref` covers a single reference, `caster.options.ref` an array of
 * them. Read off the schema rather than configured a second time, so the two
 * cannot disagree.
 */
function referencedModel(model: Model<any>, path: string): Model<any> | null {
  const schemaPath = model.schema.path(path) as { options?: { ref?: string }; caster?: { options?: { ref?: string } } } | undefined;
  const ref = schemaPath?.options?.ref ?? schemaPath?.caster?.options?.ref;
  return ref ? (model.db.model(ref) as Model<any>) : null;
}

/**
 * What the search box looks in.
 *
 * A plain entry — "reason" — is a field on the document and becomes a regex.
 * A dotted one — "requestedBy.email" — is a field on a REFERENCED document,
 * and that is the whole point of this function: the list shows the requester's
 * email, but the record only stores their id, so a `find` on "requestedBy.email"
 * matches nothing and typing an email into the box returned an empty table.
 * Those are resolved first, to ids, and matched with `$in`.
 *
 * The `$in` clause is added even when the lookup found nobody. Leaving it out
 * would be the dangerous case: a resource whose searchable columns are ALL
 * references would end up with an empty `$or`, no filter at all, and a search
 * for a name nobody has would answer with the entire list.
 */
async function searchFilter(model: Model<any>, searchFields: string[], q: string) {
  if (!q || !searchFields.length) return {};
  const pattern = new RegExp(literal(q), "i");
  const or: Record<string, unknown>[] = searchFields.filter((field) => !field.includes(".")).map((field) => ({ [field]: pattern }));

  /* grouped by path, so client.clientName + client.email cost one lookup */
  const byPath = new Map<string, string[]>();
  for (const entry of searchFields.filter((field) => field.includes("."))) {
    const [path, ...rest] = entry.split(".");
    byPath.set(path, [...(byPath.get(path) ?? []), rest.join(".")]);
  }

  for (const [path, fields] of byPath) {
    const referenced = referencedModel(model, path);
    if (!referenced) continue;
    const matches = await referenced
      .find({ $or: fields.map((field) => ({ [field]: pattern })) })
      .select("_id")
      .lean()
      .exec();
    or.push({ [path]: { $in: matches.map((doc: { _id: unknown }) => doc._id) } });
  }

  return or.length ? { $or: or } : {};
}

export type ResourceRouteConfig = {
  model: Model<any>;
  messages: ResourceMessages;
  /** Zod schema for the POST / PUT body */
  schema: ZodType;
  /** `[path, fields?, nested?]` tuples applied to every read of this resource */
  populate?: PopulateSpec[];
  /**
   * Fields the `q` search looks in.
   *
   * A dotted entry searches a POPULATED reference — "requestedBy.email" finds
   * the requests whose requester's email matches. Use one wherever a column
   * shows a referenced document, or that column is on screen and unsearchable.
   */
  searchFields?: string[];
  /** table column id → document field, for `sort` */
  sortFields?: Record<string, string>;
  /**
   * Default order. ledger #31: the lists that used Mongo's natural order are
   * given an explicit one (effectively the same order, now guaranteed).
   */
  defaultSort?: Record<string, 1 | -1>;
  /** label used only in server-side error logs */
  label: string;
  /**
   * Fields that carry a storage key, and the module each one must belong to.
   *
   * Pins a `files` array to its own module, so a notice cannot be given a key
   * from `user-documents`. Fields left out are still verified — they just
   * cannot be pinned to a module (see verifyPayloadKeys).
   */
  fileFields?: Record<string, StorageModule>;
  /**
   * Server-side rewrite of the body on the way to the database, applied after
   * validation and after `sanitize`. Only the two status resources have one:
   * the legacy routes lower-cased `name` and re-derived `slug` themselves
   * (ledger #17, decision Keep).
   *
   * `raw` is the request body as it arrived, before the schema trimmed it.
   * The legacy routes derived the slug from that untrimmed value, so a padded
   * name produced `-like-this-`; deriving it from the trimmed value instead
   * would quietly change the stored slug.
   */
  write?: {
    create?: (data: Record<string, unknown>, raw: Record<string, unknown>) => Record<string, unknown>;
    update?: (data: Record<string, unknown>, raw: Record<string, unknown>) => Record<string, unknown>;
  };
  /**
   * Extra filters this resource reads from the query string, on top of `q`.
   * Returning `{}` for a missing parameter leaves the list unfiltered.
   */
  filters?: (searchParams: URLSearchParams) => Record<string, unknown>;
  /**
   * Per-user resources (leave requests, payslip requests, sales tasks).
   * An employee then sees and touches only the rows that are theirs, while an
   * admin sees everyone's. Without it, writes are admin-only.
   */
  owner?: {
    /** document field holding the owner's user id */
    field: string;
    /** an employee may create a row for themselves */
    employeeCreate?: boolean;
    /** an employee may edit their own row */
    employeeUpdate?: boolean;
    /**
     * An employee may delete their own row.
     *
     * Off by default, so every resource that does not opt in keeps the
     * admin-only delete it has today. Where it IS set, the row's stored owner
     * decides — never an id from the request — so an employee can remove their
     * own request and nobody else's.
     */
    employeeDelete?: boolean;
    /**
     * The status field that locks an employee's own row once it is decided.
     *
     * Set alongside `employeeDelete` to allow an employee to withdraw a request
     * only while it is still In Processing. An admin is never subject to it.
     * The rule itself lives in src/features/resources/request-status.ts, shared
     * with the delete button so the two cannot disagree.
     */
    employeeDeleteStatusField?: string;
    /**
     * Fields only a holder of `<rbac.module>:edit` may set (assignment, …).
     * Stripped from a self-service write.
     */
    adminFields?: string[];
    /**
     * The decision on a request (approvalStatus, approvedBy, …). Changing one
     * needs `<rbac.module>:approve`, never `edit`; a holder of only `approve`
     * may change these and nothing else. Stripped from a self-service write.
     */
    approvalFields?: string[];
  };
  /**
   * Which RBAC permissions govern this resource (blueprint §9).
   *
   *   module    the "all rows" module: view/create/edit/delete/approve on ANY row
   *   self      the self-service module: the same actions on the caller's OWN
   *             rows, where `owner` allows that operation for employees
   *   readAll   "authenticated": every signed-in user may list it (pickers,
   *             dashboard notices); writes still need `module`
   */
  rbac: {
    module: string;
    self?: string;
    readAll?: "authenticated";
  };
};

/** A safe `.select()` from `?fields=a,b`: identifiers only, never an exclusion. */
export function projection(raw: string | null) {
  if (!raw) return null;
  const fields = raw
    .split(",")
    .map((field) => field.trim())
    .filter((field) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(field));
  return fields.length ? fields.join(" ") : null;
}

const envelope = (data: unknown, message: string, status = 200) => NextResponse.json({ data, message }, { status });

/**
 * Confirms every storage key in a write before it is persisted.
 *
 * Returns a response to send on failure, or null to continue — so the call site
 * stays two lines and the StorageError never escapes as a 500.
 */
async function verifyKeys(
  payload: Record<string, unknown>,
  fileFields?: Record<string, StorageModule>
): Promise<NextResponse | null> {
  try {
    await verifyPayloadKeys(payload, fileFields ? { fieldModules: fileFields } : {});
    return null;
  } catch (error) {
    if (error instanceof StorageError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}

function failure(error: unknown, label: string, fallback: string, withData: boolean) {
  if (error instanceof HttpError) {
    return NextResponse.json(errorBody(error, { withData }), { status: error.status });
  }
  // §8: the raw database error text is never returned; the detail is logged here
  console.error(`${label} failed:`, error);
  const body = withData ? { data: null, message: fallback } : { message: fallback };
  return NextResponse.json(body, { status: 500 });
}

/* ------------------------------------------------------------------ *
 * RBAC scoping (blueprint §9, layers 3 and 4)
 *
 * Every operation is in one of two modes, or refused:
 *   "all"  the caller holds `<rbac.module>:<action>` — any row, as an admin did
 *   "own"  the caller holds `<rbac.self>:<action>` AND the resource lets an
 *          employee do this (`owner.employeeCreate/Update/Delete`) — their own
 *          rows only, with the admin-only fields stripped
 * With the two system roles this is exactly the old admin/employee split.
 * ------------------------------------------------------------------ */

type Scope = "all" | "own";
type RbacConfig = Pick<ResourceRouteConfig, "rbac" | "owner">;

/** The refusal for "that row is not yours": today's message, now with a code. */
const notYours = (module: string, action: string) =>
  new HttpError(messages.errors.forbidden, 403, "FORBIDDEN", { module, action });

/** May the caller act on their own rows through the self-service module? */
function selfMay(session: Session, { rbac, owner }: RbacConfig, action: string, employeeFlag: boolean | undefined) {
  return Boolean(owner && rbac.self && employeeFlag && can(session, rbac.self, action));
}

/** GET: everyone's rows, the caller's own, or 403. */
function readScope(session: Session, config: RbacConfig): Scope {
  if (config.rbac.readAll === "authenticated" || can(session, config.rbac.module, "view")) return "all";
  if (selfMay(session, config, "view", true)) return "own";
  throw forbidden(config.rbac.module, "view");
}

/** Rows this session may see: everyone's in "all" mode, their own otherwise. */
function ownerFilter(session: Session, scope: Scope, owner: ResourceRouteConfig["owner"]) {
  if (!owner || scope === "all") return {};
  return { [owner.field]: session._id };
}

const without = (data: Record<string, unknown>, blocked: Iterable<string>) => {
  const drop = new Set(blocked);
  return Object.fromEntries(Object.entries(data).filter(([key]) => !drop.has(key)));
};

/** Strips what a self-service write may not set: the owner, admin-only and approval fields. */
function selfSanitize(data: Record<string, unknown>, owner: ResourceRouteConfig["owner"]) {
  if (!owner) return data;
  return without(data, [owner.field, ...(owner.adminFields ?? []), ...(owner.approvalFields ?? [])]);
}

/** Keys the body actually carries (a partial update leaves the rest absent). */
const sentKeys = (data: Record<string, unknown>) => Object.keys(data).filter((key) => data[key] !== undefined);

/** Builds the GET / POST / PUT handlers for `/api/<resource>`. */
export function resourceCollectionRoute(config: ResourceRouteConfig) {
  const {
    model,
    messages: text,
    schema,
    populate = [],
    searchFields = ["name"],
    sortFields = {},
    defaultSort = { createdAt: -1 },
    label,
    fileFields,
    owner,
    filters,
    write,
    rbac,
  } = config;

  /* D-partial: PUT validates only the fields the body actually carries */
  const updateSchema = partialOf(schema);

  async function GET(request: any) {
    try {
      await connectDB();
      const session = await requireUser(request);
      const scope = readScope(session, config);

      const searchParams: URLSearchParams = request.nextUrl.searchParams;
      const query = listQuerySchema.parse(Object.fromEntries(searchParams.entries()));
      // Paging is opt-in: without page/limit the whole list comes back, which is
      // what the option pickers on other screens read.
      const paged = searchParams.has("page") || searchParams.has("limit");

      const filter: Record<string, unknown> = {
        ...ownerFilter(session, scope, owner),
        ...(filters ? filters(searchParams) : {}),
        ...(await searchFilter(model, searchFields, query.q)),
      };

      const order = parseSort(query.sort, sortFields);
      let find = model.find(filter).sort(order ? { [order.field]: order.direction } : defaultSort);
      // `?fields=` lets an option picker ask for two columns instead of fifty
      const fields = projection(searchParams.get("fields"));
      if (fields) find = find.select(fields);
      find = withPopulate(find, populate);
      if (paged) find = find.skip((query.page - 1) * query.limit).limit(query.limit);

      const [rows, total] = await Promise.all([find.exec(), paged ? model.countDocuments(filter) : null]);

      return NextResponse.json(
        { data: rows, message: text.list, ...(paged ? { total, page: query.page, limit: query.limit } : {}) },
        { status: 200 }
      );
    } catch (error) {
      return failure(error, label, messages.errors.loadFailed, true);
    }
  }

  async function POST(request: any) {
    try {
      await connectDB();
      const session = await requireUser(request);
      let scope: Scope;
      if (can(session, rbac.module, "create")) scope = "all";
      else if (selfMay(session, config, "create", owner?.employeeCreate)) scope = "own";
      else throw forbidden(rbac.module, "create");

      const body = await request.json().catch(() => ({}));
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
      }

      let data = parsed.data as Record<string, unknown>;
      if (scope === "own") {
        data = selfSanitize(data, owner);
        // a self-service row always belongs to the caller, whatever the body said
        data[owner!.field] = session._id;
      } else if (owner?.approvalFields?.length && !can(session, rbac.module, "approve")) {
        // raising a request for someone is `create`; deciding it is `approve`
        data = without(data, owner.approvalFields);
      }

      /*
       * Requirement 2/12: no storage key is persisted until the object behind it
       * has been confirmed. Done here rather than in each route so every
       * resource this factory serves — notices, events, sales tasks, letters —
       * is covered by one check, and a new resource gets it for free.
       */
      const keyFailure = await verifyKeys(data, fileFields);
      if (keyFailure) return keyFailure;

      const created = await model.create(write?.create ? write.create(data, body) : data);
      return envelope(created, text.create);
    } catch (error) {
      return failure(error, label, messages.errors.createFailed, false);
    }
  }

  async function PUT(request: any) {
    try {
      await connectDB();
      const session = await requireUser(request);
      const canEdit = can(session, rbac.module, "edit");
      const approvalFields = owner?.approvalFields ?? [];
      const canApprove = approvalFields.length > 0 && can(session, rbac.module, "approve");
      const selfEdit = selfMay(session, config, "edit", owner?.employeeUpdate);
      if (!canEdit && !canApprove && !selfEdit) throw forbidden(rbac.module, "edit");

      const body = await request.json().catch(() => ({}));
      const parsed = updateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
      }
      // the same rule as the path-segment guards, from the same helper
      if (!isObjectId(body._id)) {
        return NextResponse.json({ message: messages.errors.missingId }, { status: 400 });
      }

      /*
       * What this caller may change on this row:
       *   edit     every field except the approval fields
       *   approve  the approval fields (on anyone's row)
       *   self     on their OWN row only: every field except owner, admin-only
       *            and approval fields — what an employee could always do
       * The body is cut down to that; a body left with nothing is refused.
       */
      const data = parsed.data as Record<string, unknown>;
      const allowed = new Set<string>();
      const isApproval = (key: string) => approvalFields.includes(key);
      if (canEdit) sentKeys(data).filter((key) => !isApproval(key)).forEach((key) => allowed.add(key));
      if (canApprove) sentKeys(data).filter(isApproval).forEach((key) => allowed.add(key));

      let ownRow = false;
      if (!canEdit && selfEdit && owner) {
        const existing = await model.findById(body._id).select(owner.field);
        if (!existing) return NextResponse.json({ message: messages.errors.notFound }, { status: 404 });
        ownRow = String((existing as Record<string, unknown>)[owner.field]) === session._id;
        if (ownRow) sentKeys(selfSanitize(data, owner)).forEach((key) => allowed.add(key));
        else if (!canApprove) throw notYours(rbac.module, "edit");
      }

      const sent = sentKeys(data);
      const sanitized = Object.fromEntries(Object.entries(data).filter(([key]) => allowed.has(key)));
      // (on their own row a self-service caller's stripped fields are dropped silently, as always)
      if (!ownRow && sent.length > 0 && Object.keys(sanitized).length === 0) {
        // everything sent was outside this caller's grant: name what was missing
        throw sent.some(isApproval) && !canApprove ? forbidden(rbac.module, "approve") : forbidden(rbac.module, "edit");
      }
      const update = write?.update ? write.update(sanitized, body) : sanitized;

      // same rule on update: a key only lands once its object is confirmed
      const keyFailure = await verifyKeys(update, fileFields);
      if (keyFailure) return keyFailure;

      const updated = await model.findByIdAndUpdate(body._id, update, { new: true });
      if (!updated) return NextResponse.json({ message: messages.errors.notFound }, { status: 404 });

      return envelope(updated, text.update);
    } catch (error) {
      return failure(error, label, messages.errors.updateFailed, false);
    }
  }

  return { GET, POST, PUT };
}

/**
 * Builds the GET handler for `/api/<resource>/[id]` where the segment is a
 * USER id, not a record id (§7: "keep the segment-meaning quirks").
 * `<rbac.module>:view` may ask for anyone's rows; `<rbac.self>:view` only for
 * the caller's own.
 */
export function resourceOwnerListRoute(config: ResourceRouteConfig & { owner: NonNullable<ResourceRouteConfig["owner"]>; ownerMessage: string }) {
  const { model, schema: _schema, populate = [], defaultSort = { createdAt: -1 }, label, owner, ownerMessage } = config;
  void _schema;

  async function GET(request: any, ctx: { params: Promise<Record<string, string>> }) {
    try {
      const params = await ctx.params;
      const userId = Object.values(params)[0];

      await connectDB();
      const session = await requireUser(request);
      // view → anyone's rows; self view → only when the id is the caller's own
      if (!can(session, config.rbac.module, "view")) {
        if (!selfMay(session, config, "view", true)) throw forbidden(config.rbac.module, "view");
        if (userId !== session._id) throw notYours(config.rbac.module, "view");
      }

      /*
       * AFTER the ownership check, deliberately. An employee sending an id
       * that is not their own is refused 403 whether or not it is well formed,
       * so a malformed id cannot be used to learn anything about the id space
       * — and 403 is what that caller already received.
       *
       * An admin reaching here with a malformed id used to put the raw segment
       * into `model.find()`, where it became a CastError and surfaced as 500.
       * It is a bad request, so it is answered as one, with the same message
       * and the same envelope `resourceItemGetRoute` below has always used.
       *
       * A well-formed id that matches nobody still returns 200 with an empty
       * array: this is a by-OWNER list, so an unknown owner legitimately has
       * no rows. That behaviour is unchanged and is not a defect.
       */
      if (!isObjectId(userId)) {
        return NextResponse.json({ data: null, message: messages.errors.missingId }, { status: 400 });
      }

      const find = withPopulate(model.find({ [owner.field]: userId }).sort(defaultSort), populate);

      return NextResponse.json({ message: ownerMessage, data: await find.exec() });
    } catch (error) {
      return failure(error, label, messages.errors.loadFailed, true);
    }
  }

  return { GET };
}

/**
 * Builds a GET handler that returns ONE record by its id.
 *
 * Only safe to add where the `[id]` GET is not already taken by the by-owner
 * list (§7 keeps that quirk). It saves the editor screens downloading a whole
 * collection just to find the record they are editing.
 */
export function resourceItemGetRoute(config: ResourceRouteConfig) {
  const { model, messages: text, populate = [], label, owner } = config;

  async function GET(request: any, ctx: { params: Promise<Record<string, string>> }) {
    try {
      const params = await ctx.params;
      const id = Object.values(params)[0];

      await connectDB();
      const session = await requireUser(request);
      const scope = readScope(session, config);

      /*
       * The same guard this route has always had, now from the shared helper
       * and moved after `requireUser`: authentication answers first, so a
       * caller with no session is told to sign in rather than told about the
       * shape of their id. An anonymous request is already refused by the
       * proxy, so this changes nothing observable — it keeps the order the
       * same as the by-owner list above for any route that is ever added to
       * the public allowlist.
       */
      if (!isObjectId(id)) {
        return NextResponse.json({ data: null, message: messages.errors.missingId }, { status: 400 });
      }

      const find = withPopulate(model.findById(id), populate);
      const record = await find.exec();

      if (!record) return NextResponse.json({ data: null, message: messages.errors.notFound }, { status: 404 });
      if (owner && scope === "own" && String((record as Record<string, unknown>)[owner.field]) !== session._id) {
        throw notYours(config.rbac.module, "view");
      }

      return NextResponse.json({ data: record, message: text.list });
    } catch (error) {
      return failure(error, label, messages.errors.loadFailed, true);
    }
  }

  return { GET };
}

/**
 * Builds the DELETE handler for `/api/<resource>/[id]`.
 *
 * `<rbac.module>:delete` deletes any row. Without it, a resource that sets
 * `owner.employeeDelete` lets `<rbac.self>:delete` delete a row that is the
 * caller's own (and still pending, see employeeDeleteStatusField). `access.ts` listed
 * `/api/leave-requests` and `/api/payslip-requests` under `EMPLOYEE_DELETE`,
 * so the proxy let an employee's DELETE through and this handler then refused
 * every one of them with `requireAdmin` — the allowlist entries could never
 * take effect.
 *
 * Ownership is read from the STORED row, never from the request: the id in the
 * URL names the record, and the session names the person. The check is the
 * same shape, order and messages as the owner check in
 * `resourceCollectionRoute`'s PUT — 404 before 403, so a missing row is not
 * reported differently depending on who asks.
 */
export function resourceItemRoute(config: Pick<ResourceRouteConfig, "model" | "messages" | "label" | "owner" | "rbac">) {
  const { model, messages: text, label, owner, rbac } = config;

  async function DELETE(request: any, ctx: { params: Promise<Record<string, string>> }) {
    try {
      // §7: Next 16 removed synchronous params. Read synchronously the id was
      // undefined, so this deleted nothing and still answered 200.
      const params = await ctx.params;
      const id = Object.values(params)[0];

      await connectDB();
      const session = await requireUser(request);
      // delete → any row; self delete → own row, still subject to the pending rule
      const all = can(session, rbac.module, "delete");
      if (!all && !selfMay(session, config, "delete", owner?.employeeDelete)) throw forbidden(rbac.module, "delete");

      if (!all && owner) {
        const statusField = owner.employeeDeleteStatusField;
        const existing = await model
          .findById(id)
          .select([owner.field, statusField].filter(Boolean).join(" "));

        /*
         * Order matters, and it is the whole of requirement 5.
         *
         * Absent → 404, then not-yours → the GENERIC forbidden message, and
         * only then the status. A caller therefore learns nothing about another
         * employee's request: not whether it exists beyond the 404 every
         * caller already gets, and never its approval state. The specific
         * "already decided" message below is reachable only for a row the
         * caller owns.
         */
        if (!existing) return NextResponse.json({ message: messages.errors.notFound }, { status: 404 });

        const row = existing as Record<string, unknown>;
        if (String(row[owner.field] ?? "") !== session._id) {
          throw new HttpError(messages.errors.forbidden, 403, "FORBIDDEN", { module: rbac.module, action: "delete" });
        }

        /*
         * Allowlisted, not denylisted: the status must be exactly
         * "inprocessing". A blank, "nil", missing or unrecognised legacy value
         * is refused rather than treated as permission.
         *
         * The message is chosen truthfully. "Already reviewed" is used only
         * when a review really happened ("yes"/"no"); an unrecognised status
         * gets the generic refusal, because telling someone their blank-status
         * request was reviewed would be a lie.
         */
        if (statusField && !isPendingStatus(row[statusField])) {
          const message = isDecidedStatus(row[statusField])
            ? messages.errors.requestDecided
            : messages.errors.forbidden;
          return NextResponse.json({ message }, { status: 403 });
        }
      }

      const deleted = await model.findByIdAndDelete(id);
      if (!deleted) return NextResponse.json({ message: messages.errors.notFound }, { status: 404 });

      return NextResponse.json({ message: text.delete });
    } catch (error) {
      return failure(error, label, messages.errors.deleteFailed, false);
    }
  }

  return { DELETE };
}
