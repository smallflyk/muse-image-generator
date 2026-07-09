import { createFileRoute } from '@tanstack/react-router';

import { getAuth } from '@/core/auth';
import { getMyImages } from '@/modules/images/service';
import { respData, respErr } from '@/lib/resp';

async function GET({ request }: { request: Request }) {
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) return respErr('Unauthorized');

  const url = new URL(request.url);
  const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number(url.searchParams.get('pageSize')) || 24)
  );

  const result = await getMyImages({ userId: session.user.id, page, pageSize });
  return respData(result);
}

export const Route = createFileRoute('/api/images/my')({
  server: {
    handlers: { GET },
  },
});
