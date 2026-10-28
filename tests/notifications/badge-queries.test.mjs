/**
 * The badge asks for little, and asks again only when it should.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/notifications/badge-queries.test.mjs
 *
 * Offline: pure functions. No database, no network, no React.
 *
 * Two regressions are guarded here, and both are about load rather than
 * correctness:
 *
 *   - a badge URL with no page or limit. `resourceCollectionRoute` returns the
 *     WHOLE collection when given neither ("Paging is opt-in"), so such a URL
 *     costs more every month the app is used — in every open tab, every poll.
 *   - invalidating the badge on writes it does not count, which would turn
 *     renaming a Designation into three extra requests.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import {
  BADGE_ROWS,
  DECIDED_STATUSES,
  NAV_BADGE_KEY,
  PENDING_STATUS,
  feedsBadges,
  leaveBadgeUrl,
  payslipBadgeUrl,
  tasksBadgeUrl,
} from "@/features/notifications/badge-queries.ts";

const params = (url) => new URLSearchParams(url.split("?")[1] ?? "");

describe("every badge request is bounded", () => {
  const urls = () => [leaveBadgeUrl(true), leaveBadgeUrl(false), payslipBadgeUrl(true), payslipBadgeUrl(false), tasksBadgeUrl("6adf45fd460a54377d5435b3")];

  test("each one sends a limit, so the list route pages instead of returning everything", () => {
    for (const url of urls()) {
      const limit = params(url).get("limit");
      assert.equal(limit, String(BADGE_ROWS), `${url} must cap its rows`);
    }
  });

  test("each one sends a projection, so whole documents are never transferred", () => {
    for (const url of urls()) {
      assert.ok(params(url).get("fields"), `${url} must project`);
    }
  });

  test("the row cap is a size the list contract accepts", () => {
    // listQuerySchema validates `limit` against PAGE_SIZES and silently falls
    // back to 10 otherwise, which would make the cap a lie
    assert.ok([10, 20, 50, 100].includes(BADGE_ROWS));
  });
});

describe("each role is sent only the rows it counts", () => {
  test("an admin gets what is still waiting", () => {
    for (const url of [leaveBadgeUrl(true), payslipBadgeUrl(true)]) {
      assert.equal(params(url).get("status"), PENDING_STATUS);
    }
  });

  test("an employee gets what has been decided", () => {
    for (const url of [leaveBadgeUrl(false), payslipBadgeUrl(false)]) {
      assert.equal(params(url).get("status"), DECIDED_STATUSES);
    }
  });

  test("the right status column is projected for each collection", () => {
    assert.equal(params(leaveBadgeUrl(true)).get("fields"), "approvalStatus,updatedAt");
    assert.equal(params(payslipBadgeUrl(true)).get("fields"), "status,updatedAt");
  });

  test("rows come newest-CHANGED first, not newest-created", () => {
    // a request raised months ago and decided this morning is the one that
    // matters, and sorting by creation date would push it out of the window
    for (const url of [leaveBadgeUrl(true), leaveBadgeUrl(false), payslipBadgeUrl(false)]) {
      assert.equal(params(url).get("sort"), "updatedAt.desc");
    }
  });

  test("the tasks request carries no populated references, only a timestamp", () => {
    assert.equal(params(tasksBadgeUrl("abc")).get("fields"), "updatedAt");
    assert.ok(tasksBadgeUrl("abc").startsWith("/api/tasks/abc?"));
  });
});

describe("feedsBadges picks out the writes that matter", () => {
  test("the three collections the badges count", () => {
    for (const endpoint of ["/api/leave-requests", "/api/payslip-requests", "/api/tasks"]) {
      assert.equal(feedsBadges(endpoint), true, endpoint);
    }
  });

  test("their per-record and per-user paths too", () => {
    for (const endpoint of ["/api/leave-requests/6adf45fd460a54377d5435b3", "/api/tasks/6adf45fd460a54377d5435b3"]) {
      assert.equal(feedsBadges(endpoint), true, endpoint);
    }
  });

  test("a query string does not confuse it", () => {
    assert.equal(feedsBadges("/api/leave-requests?fields=approvalStatus"), true);
  });

  test("everything else is left alone", () => {
    for (const endpoint of [
      "/api/designations",
      "/api/users",
      "/api/payslips",
      "/api/notices",
      "/api/sales-tasks",
      "/api/letter-snapshots",
    ]) {
      assert.equal(feedsBadges(endpoint), false, `${endpoint} must not refetch the badges`);
    }
  });

  test("a name that merely starts the same is not a match", () => {
    assert.equal(feedsBadges("/api/tasks-archive"), false);
    assert.equal(feedsBadges("/api/leave-requests-export"), false);
  });
});

describe("the cache key", () => {
  test("is a prefix, so one invalidation covers all three queries", () => {
    assert.deepEqual([...NAV_BADGE_KEY], ["nav-badge"]);
  });
});
