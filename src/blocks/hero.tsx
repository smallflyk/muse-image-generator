import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ImageIcon, Loader2, Share2, Sparkles, Wand2 } from 'lucide-react';
import { toast } from 'sonner';

import { useSession } from '@/core/auth/client';
import { Link } from '@/core/i18n/navigation';
import { apiPost } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { buttonVariants } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

const trust = [
  m['landing.hero.trust_free'],
  m['landing.hero.trust_fast'],
  m['landing.hero.trust_quality'],
];

const MODELS = [
  { value: 'black-forest-labs/flux-schnell', label: 'FLUX Schnell' },
  { value: 'black-forest-labs/flux-dev', label: 'FLUX Dev' },
  { value: 'openai/gpt-image-2', label: 'GPT Image 2' },
  { value: 'google/nano-banana-2', label: 'Nano Banana 2' },
];
const RATIOS = ['1:1', '16:9', '9:16', '4:3', '3:4'];
const COUNTS = ['1', '2', '4'];

interface GenerateResponse {
  images: string[];
  taskId: string;
}

export interface PrefillPrompt {
  value: string;
  nonce: number;
}

function GeneratorPanel({
  prefillPrompt,
}: {
  prefillPrompt?: PrefillPrompt | null;
}) {
  const { data: session } = useSession();
  const panelRef = useRef<HTMLDivElement>(null);
  const [model, setModel] = useState(MODELS[0].value);
  const [ratio, setRatio] = useState('1:1');
  const [count, setCount] = useState('4');
  const [prompt, setPrompt] = useState('');
  const [enhance, setEnhance] = useState(true);
  const [share, setShare] = useState(true);
  const [images, setImages] = useState<string[]>([]);

  useEffect(() => {
    if (!prefillPrompt) return;
    setPrompt(prefillPrompt.value);
    panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [prefillPrompt]);

  const generateMutation = useMutation({
    mutationFn: () =>
      apiPost<GenerateResponse>('/api/images/generate', {
        prompt: prompt.trim(),
        model,
        ratio,
        count: Number(count),
        enhance,
        share,
      }),
    onSuccess: (data) => setImages(data.images),
    onError: (err: Error) => toast.error(err.message),
  });

  function handleGenerate() {
    if (!prompt.trim()) {
      toast.error(m['landing.hero.error_empty_prompt']());
      return;
    }
    setImages([]);
    generateMutation.mutate();
  }

  return (
    <div
      ref={panelRef}
      className="border-border bg-card relative mx-auto mt-14 w-full max-w-[63rem] rounded-2xl border p-2 text-left shadow-xl shadow-black/5"
    >
      <div className="p-2 pb-4 sm:p-3 sm:pb-4">
        <Textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={m['landing.hero.gen_prompt_example']()}
          disabled={generateMutation.isPending}
          className="min-h-[3.75rem] resize-none border-none bg-transparent p-0 text-base leading-relaxed shadow-none focus-visible:ring-0 dark:bg-transparent"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-3 sm:px-3">
        <span className="text-muted-foreground inline-flex items-center gap-1.5 text-sm">
          <Share2 className="size-3.5" />
          {m['landing.hero.gen_share_label']()}
          <Switch
            checked={share}
            onCheckedChange={setShare}
            disabled={generateMutation.isPending}
            size="sm"
          />
        </span>
        <span className="text-muted-foreground inline-flex items-center gap-1.5 text-sm">
          <Wand2 className="size-3.5" />
          {m['landing.hero.gen_enhance']()}
          <Switch
            checked={enhance}
            onCheckedChange={setEnhance}
            disabled={generateMutation.isPending}
            size="sm"
          />
        </span>
      </div>

      <div className="border-border flex flex-col gap-2 border-t p-2 pt-3 sm:flex-row sm:items-center sm:p-3 sm:pt-3">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <Select
            value={model}
            onValueChange={(value) => value && setModel(value)}
          >
            <SelectTrigger>
              <SelectValue>
                {(value: string) =>
                  MODELS.find((opt) => opt.value === value)?.label ?? value
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {MODELS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={ratio}
            onValueChange={(value) => value && setRatio(value)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RATIOS.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={count}
            onValueChange={(value) => value && setCount(value)}
          >
            <SelectTrigger>
              <ImageIcon className="text-muted-foreground size-4 shrink-0" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COUNTS.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <span className="text-muted-foreground text-sm whitespace-nowrap">
            {m['landing.hero.gen_cost']({ count })}
          </span>
          {session?.user ? (
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generateMutation.isPending}
              className={cn(
                buttonVariants({ size: 'default' }),
                'h-10 gap-1.5 rounded-lg px-5'
              )}
            >
              {generateMutation.isPending ? (
                <>
                  {m['landing.hero.gen_button_loading']()}
                  <Loader2 className="size-4 animate-spin" />
                </>
              ) : (
                <>
                  {m['landing.hero.gen_button']()}
                  <Sparkles className="size-4" />
                </>
              )}
            </button>
          ) : (
            <Link
              href="/sign-in"
              className={cn(
                buttonVariants({ size: 'default' }),
                'h-10 gap-1.5 rounded-lg px-5'
              )}
            >
              {m['landing.hero.gen_button']()}
              <Sparkles className="size-4" />
            </Link>
          )}
        </div>
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-2 p-2 sm:grid-cols-4 sm:p-3">
          {images.map((url) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="border-border overflow-hidden rounded-lg border"
            >
              <img
                src={url}
                alt={prompt || 'Generated image'}
                className="aspect-square w-full object-cover"
              />
            </a>
          ))}
        </div>
      )}

      {!session?.user && (
        <p className="text-muted-foreground pt-1 pb-2 text-center text-xs">
          {m['landing.hero.gen_signin_hint']()}
        </p>
      )}
    </div>
  );
}

export function Hero({
  prefillPrompt,
}: {
  prefillPrompt?: PrefillPrompt | null;
} = {}) {
  return (
    <section
      className="relative isolate -mt-16 flex flex-col items-center overflow-hidden px-4 pt-36 pb-20 sm:pt-44 sm:pb-28"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 80% 60% at 50% 0%, oklch(0.86 0.06 300 / 0.9), transparent 70%)',
      }}
    >
      <div className="relative flex max-w-5xl flex-col items-center space-y-6 text-center">
        <span className="bg-background text-foreground/80 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium shadow-sm">
          <Sparkles className="text-primary size-3.5" />
          {m['landing.hero.badge']()}
        </span>
        <h1 className="text-foreground text-3xl leading-tight font-semibold tracking-tight sm:text-4xl sm:whitespace-nowrap lg:text-5xl">
          {m['landing.hero.headline']()}
        </h1>
        <p className="text-muted-foreground mx-auto max-w-2xl text-lg leading-relaxed sm:text-xl">
          {m['landing.hero.subheadline']()}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {trust.map((label) => (
            <span
              key={label()}
              className="bg-primary/10 text-primary rounded-full px-3.5 py-1.5 text-sm font-medium"
            >
              {label()}
            </span>
          ))}
        </div>
      </div>

      <div className="relative w-full">
        <GeneratorPanel prefillPrompt={prefillPrompt} />
      </div>
    </section>
  );
}
