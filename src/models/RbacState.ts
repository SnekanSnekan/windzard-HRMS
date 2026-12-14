import mongoose from "mongoose";

/*
 * The single company-wide RBAC state document (`_id: "rbac"`), blueprint §6.2.
 *
 * `permissionsVersion` is increased on ANY change to roles, role permissions or
 * user role assignments, in the same transaction as the change. Every cached
 * set of effective permissions is keyed by it, so a change applies on the
 * user's next request with no re-login (rule R9).
 */
export const RBAC_STATE_ID = "rbac";

const rbacStateSchema = new mongoose.Schema(
  {
    _id: { type: String, default: RBAC_STATE_ID },
    permissionsVersion: { type: Number, default: 1 },
  },
  { timestamps: true, collection: "rbacstate" }
);

const RbacState = mongoose.models.RbacState || mongoose.model("RbacState", rbacStateSchema);
export default RbacState;
