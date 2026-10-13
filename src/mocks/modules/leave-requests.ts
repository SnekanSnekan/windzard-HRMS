/**
 * Demo data for /leave-requests (module 7). Messages copied from
 * src/app/api/leave-requests/** routes ("All Client Fetched Successfully" is
 * the real list message).
 */
import { defineMockCollection, defineMockRoute, mockDocs, newMockId, type MockDoc } from "../server";

const LEAVES = "/api/leave-requests";
const USERS = "/api/users/allusers";

/** populate("requestedBy" | "approvedBy", "firstName lastName email") */
function person(id: unknown) {
  const user = mockDocs(USERS).find((doc) => doc._id === id);
  return user ? { _id: user._id, firstName: user.firstName, lastName: user.lastName, email: user.email } : null;
}

const populate = (doc: MockDoc) => ({ ...doc, requestedBy: person(doc.requestedBy), approvedBy: person(doc.approvedBy) });

/** Local date `days` from today at hh:mm, stored as the API returns dates (ISO) */
const day = (days: number, hour: number, minute = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

const created = (days: number) => day(days, 10, 15);

defineMockCollection(LEAVES, {
  seed: [
    {
      requestedBy: "u-arun",
      startDate: day(9, 9, 30),
      endDate: day(11, 18, 30),
      reason: "Sister's wedding at Madurai",
      approvalStatus: "inprocessing",
      approvalRemarks: "nil",
      createdAt: created(-1),
    },
    {
      requestedBy: "u-hr",
      startDate: day(4, 14, 0),
      endDate: day(4, 18, 30),
      reason: "Half day - bank work at T. Nagar branch",
      approvalStatus: "yes",
      approvalRemarks: "Approved. Hand over the HDFC Life interview schedule to Arun.",
      approvedBy: "demo-admin",
      createdAt: created(-3),
    },
    {
      requestedBy: "u-arun",
      startDate: day(-12, 9, 30),
      endDate: day(-12, 18, 30),
      reason: "Fever, doctor advised rest",
      approvalStatus: "yes",
      approvalRemarks: "Get well soon",
      approvedBy: "u-hr",
      createdAt: created(-12),
    },
    {
      requestedBy: "u-arun",
      startDate: day(-20, 9, 30),
      endDate: day(-18, 18, 30),
      reason: "Travel to native place, Tirunelveli",
      approvalStatus: "no",
      approvalRemarks: "ICICI Prudential drive is scheduled that week. Please reschedule after the 25th.",
      approvedBy: "demo-admin",
      createdAt: created(-24),
    },
    {
      requestedBy: "demo-admin",
      startDate: day(-33, 9, 30),
      endDate: day(-33, 18, 30),
      reason: "Client visit - Star Health, Coimbatore (on duty)",
      approvalStatus: "yes",
      approvalRemarks: "nil",
      approvedBy: "u-hr",
      createdAt: created(-35),
    },
  ],
  messages: {
    list: "All Client Fetched Successfully",
    create: "Leave Requests created successfully",
    update: "Leave Request Updated Successfully",
    delete: "Leave Request deleted successfully",
  },
  populate,
});

// GET /api/leave-requests/{userId}: the param is the REQUESTER's user id (DELETE uses a record id)
defineMockRoute("GET", "/api/leave-requests/:userId", ({ params }) => ({
  message: "All Leave Requests By You Fetched Successfully",
  data: mockDocs(LEAVES)
    .filter((doc) => doc.requestedBy === params.userId)
    .map(populate),
}));

// POST: apply the LeaveRequest model defaults, which the generic collection does not know
defineMockRoute("POST", "/api/leave-requests", ({ body }) => {
  const now = new Date().toISOString();
  const doc: MockDoc = {
    startDate: null,
    endDate: null,
    reason: "nil",
    approvalStatus: "inprocessing",
    approvalRemarks: "nil",
    ...body,
    _id: newMockId(),
    createdAt: now,
    updatedAt: now,
  };
  mockDocs(LEAVES).unshift(doc);
  return { message: "Leave Requests created successfully", data: doc };
});
