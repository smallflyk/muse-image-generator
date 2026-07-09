import { tDynamic } from '@/core/i18n/dynamic';
import { m } from '@/paraglide/messages.js';

const STEPS = ['step1', 'step2', 'step3'] as const;

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="border-border border-t px-4 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-16 text-center">
          <h2 className="font-serif text-4xl font-normal tracking-tight sm:text-5xl">
            {m['landing.how.title']()}
          </h2>
          <p className="text-muted-foreground mx-auto mt-5 max-w-lg">
            {m['landing.how.description']()}
          </p>
        </div>

        <div className="grid gap-8 sm:grid-cols-3">
          {STEPS.map((key, i) => (
            <div key={key} className="relative flex flex-col gap-4">
              <span className="text-primary/80 font-serif text-5xl font-medium tabular-nums">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3 className="text-lg font-medium">
                {tDynamic(`landing.how.${key}.title`)}
              </h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {tDynamic(`landing.how.${key}.description`)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
