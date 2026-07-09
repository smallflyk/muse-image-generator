import { m } from '@/paraglide/messages.js';

export function About() {
  return (
    <section className="border-border border-t px-4 py-24 sm:py-32">
      <div className="mx-auto max-w-3xl">
        <h2 className="font-serif text-4xl font-normal tracking-tight sm:text-5xl">
          {m['landing.about.title']()}
        </h2>
        <h3 className="mt-8 text-xl font-medium">
          {m['landing.about.h3_what']()}
        </h3>
        <p className="text-foreground/90 mt-4 text-base leading-relaxed sm:text-lg">
          {m['landing.about.p1']()}
        </p>

        <h3 className="mt-10 text-xl font-medium">
          {m['landing.about.h3_who']()}
        </h3>
        <p className="text-foreground/90 mt-4 text-base leading-relaxed sm:text-lg">
          {m['landing.about.p2']()}
        </p>

        <h3 className="mt-10 text-xl font-medium">
          {m['landing.about.h3_why']()}
        </h3>
        <p className="text-foreground/90 mt-4 text-base leading-relaxed sm:text-lg">
          {m['landing.about.p3']()}
        </p>
      </div>
    </section>
  );
}
