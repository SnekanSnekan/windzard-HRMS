import mongoose from "mongoose";

/*
 * RBAC audit trail (blueprint §11, rule R15).
 *
 * One row per create / update / delete of a role, a role's permissions, or a
 * user's role assignments, written in the SAME transaction as the change, so a
 * change and its audit row commit or roll back together.
 *
 * Append-only: the app never updates or deletes a row, and nothing purges them
 * (blueprint Q6 default: keep forever).
 */
export const AUDIT_ENTITY_TYPES = ["role", "role_permissions", "user_roles"] as const;
export const AUDIT_OPERATIONS = ["create", "update", "delete"] as const;

const rbacAuditSchema = new mongoose.Schema(
  {
    /** The signed-in user who made the change; null for the migration ("system"). */
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    /** Set when the actor was working through "Switch user": the admin behind the session. */
    onBehalfOf: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    entityType: { type: String, required: true, enum: AUDIT_ENTITY_TYPES },
    /** A role id or a user id, per entityType. */
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
    operation: { type: String, required: true, enum: AUDIT_OPERATIONS },
    before: { type: mongoose.Schema.Types.Mixed, default: null },
    after: { type: mongoose.Schema.Types.Mixed, default: null },
    /** Required for changes on sensitive modules (rule R8). */
    reason: { type: String, default: null },
    ip: { type: String, default: null },
    userAgent: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "rbacaudits" }
);

rbacAuditSchema.index({ createdAt: -1 });
rbacAuditSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });

const RbacAudit = mongoose.models.RbacAudit || mongoose.model("RbacAudit", rbacAuditSchema);
export default RbacAudit;
