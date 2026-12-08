/*
 * Message catalogue (blueprint §7: "Contract freeze").
 *
 * The API's response strings live here so they stay byte-identical to the
 * legacy routes, double spaces and lower-case words included. Do not "tidy"
 * them: the golden recordings compare them exactly.
 *
 * Only the modules ported so far are listed; the rest still carry their
 * strings inline.
 */

export const messages = {
  auth: {
    loginOk: "Login successful",
    /* Deliberately one message for "no such user" and "wrong password" (§8: no account enumeration) */
    loginFailed: "Invalid email or password",
    inactive: "User is inactive , please contact admin",
    logoutOk: "Logout Successfully",
    currentUserOk: "Current user fetched successfully",
    registerOk: "User created successfully",
    /* self sign-up: the account exists but an admin has to activate it before it can log in */
    registerPending: "Account created. An admin will activate it before you can sign in.",
    userExists: "User already exists",
    /*
     * A NEW case, so no recording is being changed: the create route used to
     * generate the employee code itself, which made a clash all but
     * impossible. Now that the form's Employee Code is kept, a clash is
     * reachable and "User already exists" would point at the wrong box.
     */
    userCodeExists: "That employee code is already in use",
    userUpdated: "User data updated successfully",
    noUser: "No user found",
    passwordUpdated: "Password updated successfully",
    wrongCurrentPassword: "Current password is incorrect",
    samePassword: "New password must be different from the current one",
  },

  /** the admin "Switch user" menu */
  accounts: {
    listOk: "Accounts fetched successfully",
    listFailed: "Could not load the users",
    switchOk: "Account switched successfully",
    switchFailed: "Could not switch account",
    unavailable: "That account is inactive or no longer exists",
  },

  users: {
    /* two spaces after "All", exactly as the legacy route returned it */
    listOk: "All  users fetched successfully",
    deleteOk: "User deleted successfully",
  },

  letters: {
    templateOk: "Letter template fetched successfully",
    templateSaved: "Letter template saved successfully",
    historyOk: "Letter template history fetched successfully",
    snapshotsOk: "Issued letters fetched successfully",
    snapshotSaved: "Letter saved successfully",
  },

  attendance: {
    listOk: "All attendances fetched successfully",
    createOk: "attendance created successfully",
    updateOk: "Attendance Updated Successfully",
    deleteOk: "Attendance deleted successfully",
    monthOk: "All Attendance Fetched Successfully",
    monthAllOk: "All Attendance By User Fetched Successfully",
    todayOk: "Today's attendances fetched successfully",
    todayForUserOk: "Today's Attendance Fetched Successfully",
    notFound: "No attendance found",
    alreadyIn: "You have already punched Office In for today",
    alreadyOut: "Today's attendance is already closed",
  },

  /** §8: the raw database error text is never returned; these replace it. */
  errors: {
    unauthenticated: "Please log in to continue",
    forbidden: "You do not have permission to do this",
    sessionInvalid: "Session is no longer valid",
    loginFailed: "Login failed. Please try again.",
    tooManyLogins: "Too many login attempts. Please try again later.",
    currentUser: "Could not load the current user",
    register: "Could not create the user",
    userUpdate: "Could not update the user",
    userList: "Could not load users",
    userDelete: "Could not delete the user",
    deleteSelf: "You cannot delete your own account",
    /*
     * An employee withdrawing their own request after it has been decided.
     * A new string, not a changed one: employees could not delete at all
     * before, so no frozen wording is being altered. It is only ever returned
     * for a row the caller owns (see resourceItemRoute's DELETE).
     */
    requestDecided: "This request has already been reviewed and can no longer be deleted",
    /* shared by the master-data routes (src/server/crud/resource-route.ts) */
    loadFailed: "Could not load the records",
    createFailed: "Could not create the record",
    updateFailed: "Could not update the record",
    deleteFailed: "Could not delete the record",
    notFound: "No record found",
    missingId: "An id is required",
    noFiles: "At least one file is required",
    duplicateUser: "That email or mobile number is already in use",
    changePassword: "Could not update the password",
    attendanceList: "Could not load attendance",
    attendanceToday: "Could not load today's attendance",
    attendanceCreate: "Could not save the punch",
    attendanceUpdate: "Could not update the attendance",
    attendanceDelete: "Could not delete the attendance",
  },
} as const;
