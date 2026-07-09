import { ArrowRight } from 'lucide-react';

import type { ShowcaseImage } from '@/modules/images/service';
import { m } from '@/paraglide/messages.js';

function ShowcaseCard({
  image,
  onUsePrompt,
}: {
  image: ShowcaseImage;
  onUsePrompt: (prompt: string) => void;
}) {
  return (
    <div className="group relative mb-3 break-inside-avoid overflow-hidden rounded-xl">
      <img
        src={image.url}
        alt={image.prompt}
        loading="lazy"
        className="block w-full"
      />
      <button
        type="button"
        onClick={() => onUsePrompt(image.prompt)}
        className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/85 via-black/10 to-transparent p-4 text-left opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none"
      >
        <p className="line-clamp-2 text-sm text-white">{image.prompt}</p>
        <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-white/90">
          {m['landing.showcase.click_to_use']()}
          <ArrowRight className="size-3" />
        </span>
      </button>
    </div>
  );
}

export function Showcase({
  images,
  onUsePrompt,
}: {
  images: ShowcaseImage[];
  onUsePrompt: (prompt: string) => void;
}) {
  return (
    <section className="border-border border-t px-4 py-24 sm:py-32">
      <div className="mx-auto max-w-6xl">
        <div className="mb-16 text-center">
          <h2 className="font-serif text-4xl font-normal tracking-tight sm:text-5xl">
            {m['landing.showcase.title']()}
          </h2>
          <p className="text-muted-foreground mx-auto mt-5 max-w-lg">
            {m['landing.showcase.description']()}
          </p>
        </div>

        {images.length > 0 ? (
          <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
            {images.map((image, i) => (
              <ShowcaseCard
                key={`${image.url}-${i}`}
                image={image}
                onUsePrompt={onUsePrompt}
              />
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground text-center">
            {m['landing.showcase.empty']()}
          </p>
        )}
      </div>
    </section>
  );
}
