"use client";
import { ImagePreview } from "@/components/image-preview";

import { ArrowRight, ShoppingBag, Sparkles, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StoreSettings } from "@/lib/types";

const defaultTitle = "Fresh Products. Honest Prices.";

export function Hero({ settings }: { settings: StoreSettings }) {
  const photo = settings.heroImageUrl;
  const title = settings.heroTitle?.trim();
  const subtitle = settings.heroSubtitle?.trim();

  function scrollToProducts() {
    document.getElementById("products-section")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      block: "start",
    });
  }

  return (
    <section aria-labelledby="store-headline" className="border-b bg-muted/25">
      <div className="mx-auto max-w-7xl pb-6 sm:px-6 sm:pt-5 sm:pb-8">
        {photo && (
          <ImagePreview banner src={photo} alt={settings.storeName + " store banner"}>
            <img
              src={photo}
              alt={settings.storeName + " store banner"}
              fetchPriority="high"
              className="block h-auto max-h-[68svh] w-full object-contain sm:rounded-lg"
            />
          </ImagePreview>
        )}
        <div className="px-4 sm:px-0">
          {settings.freeShipMsg && (
            <p className="flex items-center gap-1.5 border-b py-3 text-xs font-medium text-muted-foreground">
              <Truck className="size-4 shrink-0 text-[var(--brand-orange)]" aria-hidden />
              {settings.freeShipMsg}
            </p>
          )}
          <div className="flex flex-col gap-5 pt-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
            <div className="min-w-0 space-y-2">
              {settings.announcement && (
                <p className="flex items-center gap-2 text-sm font-medium">
                  <Sparkles className="size-4 shrink-0 text-[var(--brand-orange)]" aria-hidden />
                  {settings.announcement}
                </p>
              )}
              <h1
                id="store-headline"
                className={title ? "text-balance break-words text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl xl:text-4xl" : "sr-only"}
              >
                {title === defaultTitle ? (
                  <>
                    Fresh Products. <span className="brand-gradient-text">Honest Prices.</span>
                  </>
                ) : (
                  title || settings.storeName
                )}
              </h1>
              {subtitle && (
                <p className="max-w-2xl break-words text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {subtitle}
                </p>
              )}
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
