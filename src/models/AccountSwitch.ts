import mongoose from "mongoose";

/*
 * Audit trail of the admin "Switch user" menu: who opened whose account, when.
 * Written before the session changes (src/app/api/users/accounts/route.ts), and
 * never updated or deleted by the app.
 */
const accountSwitchSchema = new mongoose.Schema(
  {
    /** the admin who signed in with a password */
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    /** the account that was open before, and the one opened */
    from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    ip: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const AccountSwitch = mongoose.models.AccountSwitch || mongoose.model("AccountSwitch", accountSwitchSchema);
export default AccountSwitch;
