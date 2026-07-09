import { and, desc, eq, isNull } from 'drizzle-orm';

import { ReplicateProvider } from '@/core/ai/replicate';
import {
  AIMediaType,
  AITaskStatus as ProviderTaskStatus,
  type AIFile,
} from '@/core/ai/types';
import { db } from '@/core/db';
import { aiTask } from '@/config/db/schema';
import {
  createTask,
  AITaskStatus as DbTaskStatus,
  updateTask,
} from '@/modules/ai-tasks/service';
import { getAllConfigs } from '@/modules/config/service';
import { getStorage } from '@/modules/storage/service';
import { getUuid } from '@/lib/hash';

// Whitelisted server-side — never pass a client-supplied model/ratio/count
// straight to Replicate. These mirror the options exposed in the hero UI.
export const ALLOWED_MODELS = [
  'black-forest-labs/flux-schnell',
  'black-forest-labs/flux-dev',
  'openai/gpt-image-2',
  'google/nano-banana-2',
] as const;
export type AllowedModel = (typeof ALLOWED_MODELS)[number];

export const ALLOWED_RATIOS = ['1:1', '16:9', '9:16', '4:3', '3:4'] as const;
export type AllowedRatio = (typeof ALLOWED_RATIOS)[number];

export const ALLOWED_COUNTS = [1, 2, 4] as const;
export type AllowedCount = (typeof ALLOWED_COUNTS)[number];

// google/nano-banana-2 has no "number of images" input — it returns exactly
// one image per call, so multi-image requests fan out into parallel calls.
const SINGLE_IMAGE_PER_CALL_MODELS = new Set<AllowedModel>([
  'google/nano-banana-2',
]);

/** Each Replicate model names its "how many / what size" inputs differently. */
function buildModelOptions(
  model: AllowedModel,
  ratio: AllowedRatio,
  count: AllowedCount
): Record<string, unknown> {
  switch (model) {
    case 'openai/gpt-image-2':
      return { aspect_ratio: ratio, number_of_images: count };
    case 'google/nano-banana-2':
      // No count param — one image per call (see SINGLE_IMAGE_PER_CALL_MODELS).
      return { aspect_ratio: ratio, resolution: '1K' };
    case 'black-forest-labs/flux-schnell':
    case 'black-forest-labs/flux-dev':
    default:
      return { aspect_ratio: ratio, num_outputs: count };
  }
}

const POLL_INTERVAL_MS = 1500;
const POLL_TIMEOUT_MS = 60_000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Kicks off one Replicate prediction and polls it to completion. */
async function runSingleGeneration(params: {
  provider: ReplicateProvider;
  model: AllowedModel;
  prompt: string;
  options: Record<string, unknown>;
}): Promise<string[]> {
  const { provider, model, prompt, options } = params;

  let result = await provider.generate({
    params: { mediaType: AIMediaType.IMAGE, model, prompt, options },
  });

  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (
    result.taskStatus === ProviderTaskStatus.PENDING ||
    result.taskStatus === ProviderTaskStatus.PROCESSING
  ) {
    if (Date.now() > deadline) {
      throw new Error('Generation timed out. Please try again.');
    }
    await sleep(POLL_INTERVAL_MS);
    result = await provider.query({
      taskId: result.taskId,
      mediaType: AIMediaType.IMAGE,
    });
  }

  if (result.taskStatus !== ProviderTaskStatus.SUCCESS) {
    throw new Error(
      result.taskInfo?.errorMessage || 'Image generation failed.'
    );
  }

  const images = (result.taskInfo?.images || [])
    .map((img) => img.imageUrl)
    .filter((url): url is string => Boolean(url));

  if (!images.length) {
    throw new Error('No images were returned.');
  }

  return images;
}

export async function generateImages(params: {
  userId: string;
  prompt: string;
  model: AllowedModel;
  ratio: AllowedRatio;
  count: AllowedCount;
  enhance?: boolean;
  isPublic?: boolean;
}): Promise<{ images: string[]; taskId: string }> {
  const { userId, prompt, model, ratio, count, enhance, isPublic } = params;

  const configs = await getAllConfigs();
  const apiToken = configs.replicate_api_token as string | undefined;
  if (!apiToken) {
    throw new Error(
      "Image generation isn't configured yet. Add a Replicate API token in Admin → Settings → AI."
    );
  }

  const storage = await getStorage().catch(() => null);
  const provider = new ReplicateProvider({
    apiToken,
    customStorage: Boolean(storage),
    saveFiles: storage
      ? async (files: AIFile[]) => {
          const uploaded: AIFile[] = [];
          for (const file of files) {
            try {
              const result = await storage.downloadAndUpload({
                url: file.url,
                key: `generated/${getUuid()}.png`,
                contentType: file.contentType,
                disposition: 'inline',
              });
              uploaded.push(
                result.success && result.url
                  ? { ...file, url: result.url }
                  : file
              );
            } catch {
              uploaded.push(file);
            }
          }
          return uploaded;
        }
      : undefined,
  });

  const finalPrompt = enhance
    ? `${prompt}, highly detailed, professional quality, sharp focus`
    : prompt;

  const task = await createTask({
    userId,
    mediaType: AIMediaType.IMAGE,
    provider: 'replicate',
    model,
    prompt: finalPrompt,
    costCredits: count,
    options: { ratio, count, enhance: Boolean(enhance) },
  });

  // createTask() doesn't take isPublic — it's opt-in sharing, set separately
  // so the (unrelated) credit-consuming insert above stays untouched.
  if (isPublic) {
    await db()
      .update(aiTask)
      .set({ isPublic: true })
      .where(eq(aiTask.id, task.id));
  }

  try {
    const options = buildModelOptions(model, ratio, count);
    let images: string[];

    if (SINGLE_IMAGE_PER_CALL_MODELS.has(model)) {
      // This model returns one image per call — fan out N parallel calls.
      // Promise.all (not allSettled): any single failure fails the whole
      // batch, so updateTask's FAILED path revokes the full credit charge
      // rather than leaving the user charged for images they never got.
      const batches = await Promise.all(
        Array.from({ length: count }, () =>
          runSingleGeneration({ provider, model, prompt: finalPrompt, options })
        )
      );
      images = batches.flat();
    } else {
      images = await runSingleGeneration({
        provider,
        model,
        prompt: finalPrompt,
        options,
      });
    }

    await updateTask({
      taskId: task.id,
      status: DbTaskStatus.SUCCESS,
      taskResult: { images },
    });

    return { images, taskId: task.id };
  } catch (error) {
    await updateTask({
      taskId: task.id,
      status: DbTaskStatus.FAILED,
      taskResult: {
        error: error instanceof Error ? error.message : String(error),
      },
    }).catch(() => {});
    throw error;
  }
}

export interface ShowcaseImage {
  url: string;
  prompt: string;
}

export interface MyImage {
  url: string;
  prompt: string;
  taskId: string;
  createdAt: string;
}

// Caps how many recent tasks we scan when flattening a user's images —
// keeps pagination simple (in-memory slice) without a dialect-specific
// JSON-array-length query against taskResult.
const MY_IMAGES_TASK_SCAN_LIMIT = 300;

/**
 * A signed-in user's own successful image generations, newest first —
 * always scoped to `userId`, never returns another user's private images.
 */
export async function getMyImages(params: {
  userId: string;
  page?: number;
  pageSize?: number;
}): Promise<{ items: MyImage[]; total: number }> {
  const { userId, page = 1, pageSize = 24 } = params;

  const rows = await db()
    .select({
      id: aiTask.id,
      prompt: aiTask.prompt,
      taskResult: aiTask.taskResult,
      createdAt: aiTask.createdAt,
    })
    .from(aiTask)
    .where(
      and(
        eq(aiTask.userId, userId),
        eq(aiTask.mediaType, AIMediaType.IMAGE),
        eq(aiTask.status, DbTaskStatus.SUCCESS),
        isNull(aiTask.deletedAt)
      )
    )
    .orderBy(desc(aiTask.createdAt))
    .limit(MY_IMAGES_TASK_SCAN_LIMIT);

  const items: MyImage[] = [];
  for (const row of rows) {
    if (!row.taskResult) continue;
    try {
      const parsed = JSON.parse(row.taskResult);
      const urls: unknown = parsed?.images;
      if (Array.isArray(urls)) {
        for (const url of urls) {
          if (typeof url === 'string' && url) {
            items.push({
              url,
              prompt: row.prompt,
              taskId: row.id,
              createdAt: String(row.createdAt),
            });
          }
        }
      }
    } catch {
      // Ignore malformed taskResult rows.
    }
  }

  const total = items.length;
  const start = (page - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), total };
}

/**
 * Public showcase — only ever returns generations the user explicitly opted
 * into sharing (`isPublic: true`). Never queries private generations.
 */
export async function getShowcaseImages(
  params: { limit?: number } = {}
): Promise<ShowcaseImage[]> {
  const limit = params.limit ?? 24;

  const rows = await db()
    .select({
      prompt: aiTask.prompt,
      taskResult: aiTask.taskResult,
    })
    .from(aiTask)
    .where(
      and(
        eq(aiTask.mediaType, AIMediaType.IMAGE),
        eq(aiTask.status, DbTaskStatus.SUCCESS),
        eq(aiTask.isPublic, true),
        isNull(aiTask.deletedAt)
      )
    )
    .orderBy(desc(aiTask.createdAt))
    .limit(limit);

  const images: ShowcaseImage[] = [];
  for (const row of rows) {
    if (!row.taskResult) continue;
    try {
      const parsed = JSON.parse(row.taskResult);
      const urls: unknown = parsed?.images;
      if (Array.isArray(urls)) {
        for (const url of urls) {
          if (typeof url === 'string' && url) {
            images.push({ url, prompt: row.prompt });
          }
        }
      }
    } catch {
      // Ignore malformed taskResult rows.
    }
    if (images.length >= limit) break;
  }

  return images.slice(0, limit);
}
