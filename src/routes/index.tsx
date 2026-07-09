import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';

import { envConfigs } from '@/config';
import { m } from '@/paraglide/messages.js';
import { getLocale, locales, localizeUrl } from '@/paraglide/runtime.js';
import { About } from '@/blocks/about';
import { CTA } from '@/blocks/cta';
import { FAQ } from '@/blocks/faq';
import { Features } from '@/blocks/features';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { Hero, type PrefillPrompt } from '@/blocks/hero';
import { HowItWorks } from '@/blocks/how-it-works';
import { Pricing } from '@/blocks/pricing';
import { Showcase } from '@/blocks/showcase';
import { SupportWidget } from '@/blocks/support-widget';

const SHOWCASE_LIMIT = 24;

// Only ever real, opt-in (isPublic: true) generations from this site's own
// users — never seeded or placeholder content.
const getShowcaseImagesFn = createServerFn().handler(async () => {
  const { getShowcaseImages } = await import('@/modules/images/service');
  return getShowcaseImages({ limit: SHOWCASE_LIMIT });
});

function HomePage() {
  const { images } = Route.useLoaderData();
  const [prefillPrompt, setPrefillPrompt] = useState<PrefillPrompt | null>(
    null
  );

  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <Header />
      <main>
        <Hero prefillPrompt={prefillPrompt} />
        <Showcase
          images={images}
          onUsePrompt={(prompt) =>
            setPrefillPrompt({ value: prompt, nonce: Date.now() })
          }
        />
        <Features />
        <HowItWorks />
        <About />
        <Pricing />
        <FAQ />
        <CTA />
      </main>
      <Footer />
      <SupportWidget />
    </div>
  );
}

const FAQ_KEYS = [
  'free',
  'account',
  'commercial',
  'models',
  'private',
] as const;

export const Route = createFileRoute('/')({
  loader: async () => {
    const locale = getLocale();
    const images = await getShowcaseImagesFn();
    return { locale, images };
  },
  head: ({ loaderData }) => {
    const locale = (loaderData?.locale ?? 'en') as any;
    const urlFor = (loc: string) =>
      localizeUrl(`${envConfigs.app_url}/`, { locale: loc as any }).href;
    const pageUrl = urlFor(locale);
    const title = m['landing.hero.meta_title']({}, { locale });
    const description = m['landing.hero.meta_description']({}, { locale });

    return {
      meta: [
        { title },
        { name: 'description', content: description },
        { property: 'og:title', content: title },
        { property: 'og:description', content: description },
        { property: 'og:url', content: pageUrl },
        { name: 'twitter:title', content: title },
        { name: 'twitter:description', content: description },
        {
          'script:ld+json': {
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: envConfigs.app_name,
            applicationCategory: 'DesignApplication',
            operatingSystem: 'Web',
            url: pageUrl,
            description,
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'USD',
            },
          },
        },
        {
          'script:ld+json': {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: FAQ_KEYS.map((key) => ({
              '@type': 'Question',
              name: m[`landing.faq.${key}.question`]({}, { locale }),
              acceptedAnswer: {
                '@type': 'Answer',
                text: m[`landing.faq.${key}.answer`]({}, { locale }),
              },
            })),
          },
        },
      ],
      links: [
        { rel: 'canonical', href: pageUrl },
        ...locales.map((loc) => ({
          rel: 'alternate',
          hrefLang: loc,
          href: urlFor(loc),
        })),
        { rel: 'alternate', hrefLang: 'x-default', href: urlFor('en') },
      ],
    };
  },
  component: HomePage,
});
