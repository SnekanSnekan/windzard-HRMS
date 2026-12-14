import mongoose from "mongoose";

/*
 * RBAC role (blueprint §11, MongoDB form).
 *
 * The matrix lives on the role as (module, action) pairs. The catalogue of
 * modules and actions is NOT stored: it is code (src/lib/rbac/catalogue.ts),
 * and every pair is validated against it on save and intersected with it on read.
 *
 * System roles (`isSystem`, with a fixed `key`) are written only by the RBAC
 * migration, from src/lib/rbac/default-matrix.ts. They are locked (rule R4).
 * Custom roles have no `key`.
 */
const permissionSchema = new mongoose.Schema(
  {
    module: { type: String, required: true },
    action: { type: String, required: true },
  },
  { _id: false }
);

const roleSchema = new mongoose.Schema(
  {
    /** "admin" | "employee" for system roles; absent on custom roles. */
    key: { type: String, trim: true },
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 50 },
    /** lower-cased name: the unique index that enforces rule R13 (case-insensitive). */
    nameLower: { type: String, required: true },
    description: { type: String, default: "", trim: true, maxlength: 300 },
    isSystem: { type: Boolean, default: false },
    /** Holds every supported action on every module, resolved at read time. */
    superAdmin: { type: Boolean, default: false },
    permissions: { type: [permissionSchema], default: [] },
    copiedFrom: { type: mongoose.Schema.Types.ObjectId, ref: "Role", default: null },
    /** Optimistic concurrency (rule R14): every save sends the revision it read. */
    revision: { type: Number, default: 1 },
    /** null on system roles, which the migration creates. */
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    /** Soft delete (rule R10). `isDeleted` exists so the unique indexes can be partial on it. */
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

roleSchema.index({ key: 1 }, { unique: true, partialFilterExpression: { key: { $type: "string" } } });
roleSchema.index({ nameLower: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });

roleSchema.pre("validate", function (next) {
  if (this.name) this.nameLower = this.name.trim().toLowerCase();
  next();
});

const Role = mongoose.models.Role || mongoose.model("Role", roleSchema);
export default Role;
