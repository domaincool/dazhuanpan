import { createShareResponse } from './create-share-response';

export const runtime = 'nodejs';

export function POST(request: Request): Promise<Response> {
  return createShareResponse(request);
}
