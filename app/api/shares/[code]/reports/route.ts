import { createReportResponse } from './create-report-response';

export const runtime = 'nodejs';

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
): Promise<Response> {
  const { code } = await context.params;
  return createReportResponse(request, code);
}
