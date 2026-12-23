"use client";

import { useState } from "react";
import { ArrowRight, ExternalLink, ImageIcon, Play, ShoppingBag, Sparkles, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StoreSettings } from "@/lib/types";

const canvaWatch = "https://www.canva.com/design/DAHej8_OR9g/Ul4e17_VdQtsP7Q_IujnHw/watch";
const defaultTitle = "Fresh Products. Honest Prices.";

export function Hero({ settings }: { settings: StoreSettings }) {
  const [showPhoto, setShowPhoto] = useState(false);
  const photo = showPhoto && settings.heroImageUrl;
  const title = settings.heroTitle?.trim() || defaultTitle;

  function scrollToProducts() {
    document.getElementById("products-section")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      block: "start",
    });
  }

  return (
    <section aria-labelledby="store-headline" className="border-b bg-muted/25">
      <div className="mx-auto max-w-7xl pb-6 sm:px-6 sm:pt-5 sm:pb-8">
        {/* Reserve the entire 5:2 Canva canvas. All store copy lives outside the player. */}
        {photo ? (
          <img
            src={photo}
            alt={`${settings.storeName} store banner`}
            className="block h-auto w-full object-contain sm:rounded-lg"
          />
        ) : (
          <iframe
            title="A3 Prime Store product animation"
            src={`${canvaWatch}?embed`}
            width={1500}
            height={600}
            className="block aspect-[5/2] h-auto w-full border-0 bg-muted shadow-sm sm:rounded-lg"
            loading="lazy"
            allow="fullscreen"
            allowFullScreen
          />
        )}

        <div className="px-4 sm:px-0">
          <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-1 py-2 text-xs font-medium text-muted-foreground">
            {settings.freeShipMsg && (
              <p className="mr-auto flex items-center gap-1.5">
                <Truck className="size-4 shrink-0 text-[var(--brand-orange)]" aria-hidden />
                {settings.freeShipMsg}
              </p>
            )}
            {settings.heroImageUrl && (
              <button
                type="button"
                aria-pressed={showPhoto}
                className="inline-flex min-h-8 items-center gap-1.5 hover:text-foreground hover:underline"
                onClick={() => setShowPhoto((visible) => !visible)}
              >
                {photo ? (
                  <Play className="size-3.5" aria-hidden />
                ) : (
                  <ImageIcon className="size-3.5" aria-hidden />
                )}
                {photo ? "Watch animation" : "View photo"}
              </button>
            )}
            <a
              href={`${canvaWatch}?utm_content=DAHej8_OR9g&utm_campaign=designshare&utm_medium=embeds&utm_source=link`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center gap-1.5 hover:text-foreground hover:underline"
            >
              Open in Canva <ExternalLink className="size-3.5" aria-hidden />
            </a>
          </div>

          <div className="flex flex-col gap-5 border-t pt-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
            <div className="min-w-0 space-y-2">
              {settings.announcement && (
                <p className="flex items-center gap-2 text-sm font-medium">
                  <Sparkles className="size-4 shrink-0 text-[var(--brand-orange)]" aria-hidden />
                  {settings.announcement}
                </p>
              )}
              <h1
                id="store-headline"
                className="text-balance break-words text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl xl:text-4xl"
              >
                {title === defaultTitle ? (
                  <>
                    Fresh Products. <span className="brand-gradient-text">Honest Prices.</span>
                  </>
                ) : (
                  title
                )}
              </h1>
              <p className="max-w-2xl break-words text-sm leading-relaxed text-muted-foreground sm:text-base">
                {settings.heroSubtitle ||
                  "Everything your home needs, delivered with care from A3 Prime Store."}
              </p>
            </div>
            <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:gap-3">
              <Button
                onClick={scrollToProducts}
                className="h-11 gap-2 bg-[var(--brand-orange)] px-3 font-semibold text-white shadow-sm hover:bg-orange-700 sm:px-6"
              >
                <ShoppingBag className="size-4" aria-hidden /> Shop Now
              </Button>
              <Button variant="outline" onClick={scrollToProducts} className="h-11 gap-2 px-3 sm:px-6">
                View Offers <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Hero;
