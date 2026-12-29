import { adminRoute } from '@/lib/server/admin-route';
import { runDiagnostics } from '@/lib/server/diagnostics';

export const GET = adminRoute(({ db }) => runDiagnostics(db));
