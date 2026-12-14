/* One stand-in for every @/models/* import.

   Two jobs:

     1. resolve without Mongoose or a connection, so a handler can be imported
        and called;
     2. RECORD every query it is asked for, in `globalThis.__MODEL_CALLS__`.

   The recording is what makes "the malformed id never reached the driver" a
   measurable claim rather than an inference from the status code: a 400 with a
   recorded `find` would mean the guard ran too late to protect the query.

   The query object is chainable and thenable, so it satisfies both shapes the
   handlers use: `await Model.find(f).populate(p).sort(s)` and
   `Model.find(f).sort(s).skip(n).limit(n).exec()`. */

globalThis.__MODEL_CALLS__ ??= [];

/** Rows the next `find` resolves to; a test sets it when it needs data back. */
const rows = () => globalThis.__TEST_ROWS__ ?? [];

function query(result) {
  const chain = new Proxy(
    {},
    {
      get(_target, property) {
        if (property === "then") return (resolve, reject) => Promise.resolve(result()).then(resolve, reject);
        if (property === "exec") return () => Promise.resolve(result());
        if (property === "catch" || property === "finally") return undefined;
        // populate / sort / select / skip / limit / lean / countDocuments…
        return () => chain;
      },
    }
  );
  return chain;
}

/* `payload` is the write's data (an update or a created document), so a test
   can assert which fields actually reached the database. */
const record = (op, argument, payload) => {
  globalThis.__MODEL_CALLS__.push({ op, argument, ...(payload === undefined ? {} : { payload }) });
};

const model = {
  find(filter) {
    record("find", filter);
    return query(rows);
  },
  findOne(filter) {
    record("findOne", filter);
    return query(() => null);
  },
  findById(id) {
    record("findById", id);
    return query(() => (globalThis.__TEST_ROWS__ ?? [])[0] ?? null);
  },
  countDocuments(filter) {
    record("countDocuments", filter);
    return Promise.resolve(rows().length);
  },
  findByIdAndUpdate(id, update) {
    record("findByIdAndUpdate", id, update);
    // __TEST_UPDATED__ lets a test have the write "find" its row (default: none, 404)
    return query(() => globalThis.__TEST_UPDATED__ ?? null);
  },
  create(data) {
    record("create", null, data);
    return Promise.resolve({ _id: "6ae0493ac8ef97de4e253fff", ...data });
  },
  findByIdAndDelete(id) {
    record("findByIdAndDelete", id);
    return query(() => null);
  },

  /* Enough schema for a route to tell a reference field from a plain one.

     `searchFields` may name a field on a REFERENCED document, such as
     "requestedBy.email"; the route resolves those by reading `options.ref` off
     the schema path and querying that model. A test declares the references it
     cares about in `globalThis.__TEST_REFS__` ({ requestedBy: "User" }); a path
     left out is reported as a plain field, which is what most of them are. */
  schema: {
    path(name) {
      const ref = (globalThis.__TEST_REFS__ ?? {})[name];
      return ref ? { options: { ref } } : { options: {} };
    },
  },

  /* `model.db.model("User")` — the referenced model is this same stub, so its
     lookup is recorded in __MODEL_CALLS__ like every other query. */
  get db() {
    return { model: () => model };
  },
};

export default model;
