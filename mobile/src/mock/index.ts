import { dispatch, type MockMethod, type MockResponse } from './router';

// Importing a module registers its handlers (on(...) at module level).
import './session';
import './attendance';
import './leave';
import './payslips';
import './payslip-requests';
import './letters';
import './tasks';
import './notices';

export { restoreDemoToken } from './session';
export { DEMO_ACCOUNTS } from './db';

export function mockRequest(method: MockMethod, path: string, body: unknown): Promise<MockResponse> {
  return dispatch(method, path, body);
}
