import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

import { getAuth } from '@/core/auth';
import {
  ALLOWED_MODELS,
  ALLOWED_RATIOS,
  generateImages,
} from '@/modules/images/service';
import { enforceMinIntervalRateLimit } from '@/lib/rate-limit';
import { respData, respErr } from '@/lib/resp';

const bodySchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
  model: z.enum(ALLOWED_MODELS),
  ratio: z.enum(ALLOWED_RATIOS),
  count: z.union([z.literal(1), z.literal(2), z.literal(4)]),
  enhance: z.boolean().optional(),
  share: z.boolean().optional(),
});

async function POST({ request }: { request: Request }) {
  const limited = enforceMinIntervalRateLimit(request, {
    intervalMs: 3000,
    keyPrefix: 'images-generate',
  });
  if (limited) return limited;

  try {
    const auth = getAuth();
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) return respErr('Unauthorized');

    const json = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return respErr(parsed.error.issues[0]?.message || 'Invalid request');
    }

    const { prompt, model, ratio, count, enhance, share } = parsed.data;

    const { images, taskId } = await generateImages({
      userId: session.user.id,
      prompt,
      model,
      ratio,
      count,
      enhance,
      isPublic: share,
    });

    return respData({ images, taskId });
  } catch (e: any) {
    console.error('image generation failed:', e);
    return respErr(e?.message || 'Image generation failed');
  }
}

export const Route = createFileRoute('/api/images/generate')({
  server: {
    handlers: { POST },
  },
});
