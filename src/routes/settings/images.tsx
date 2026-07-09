import { useInfiniteQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { ImageOff, Loader2 } from 'lucide-react';

import { apiGet, pageQuery, type PageResult } from '@/lib/api-client';
import { m } from '@/paraglide/messages.js';
import { Button } from '@/components/ui/button';

type MyImage = {
  url: string;
  prompt: string;
  taskId: string;
  createdAt: string;
};

const PAGE_SIZE = 24;

function ImagesPage() {
  const query = useInfiniteQuery({
    queryKey: ['my-images'],
    queryFn: ({ pageParam }) =>
      apiGet<PageResult<MyImage>>(
        pageQuery('/api/images/my', { page: pageParam, pageSize: PAGE_SIZE })
      ),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((n, p) => n + p.items.length, 0);
      return loaded < lastPage.total ? allPages.length + 1 : undefined;
    },
  });

  const images = query.data?.pages.flatMap((p) => p.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {m['settings.images.title']()}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {m['settings.images.description']()}
        </p>
      </div>

      {query.isPending ? (
        <div className="text-muted-foreground flex items-center justify-center py-24 text-sm">
          <Loader2 className="mr-2 size-4 animate-spin" />
          {m['settings.images.loading']()}
        </div>
      ) : images.length === 0 ? (
        <div className="text-muted-foreground flex flex-col items-center justify-center gap-3 py-24 text-center text-sm">
          <ImageOff className="size-8" />
          <p>{m['settings.images.empty']()}</p>
        </div>
      ) : (
        <>
          <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
            {images.map((image, i) => (
              <div
                key={`${image.taskId}-${i}`}
                className="group relative mb-3 break-inside-avoid overflow-hidden rounded-xl"
              >
                <img
                  src={image.url}
                  alt={image.prompt}
                  loading="lazy"
                  className="block w-full"
                />
                <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/85 via-black/10 to-transparent p-4 opacity-0 transition-opacity group-hover:opacity-100">
                  <p className="line-clamp-2 text-sm text-white">
                    {image.prompt}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {query.hasNextPage ? (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                onClick={() => query.fetchNextPage()}
                disabled={query.isFetchingNextPage}
              >
                {query.isFetchingNextPage ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                {m['settings.images.load_more']()}
              </Button>
            </div>
          ) : (
            <p className="text-muted-foreground text-center text-xs">
              {m['settings.images.total_count']({ count: total })}
            </p>
          )}
        </>
      )}
    </div>
  );
}

export const Route = createFileRoute('/settings/images')({
  component: ImagesPage,
});
