"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ProductImage } from "@/components/store/product-image";

type Props = {
  src?: string | null;
  alt: string;
  gallery?: string[];
  children: ReactNode;
  hint?: boolean;
  banner?: boolean;
};

const control =
  "grid size-11 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white";

export function ImagePreview({
  src,
  alt,
  gallery,
  children,
  hint,
  banner,
}: Props) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("popstate", close);
    return () => window.removeEventListener("popstate", close);
  }, [open]);

  if (!src) return children;
  const images = gallery?.includes(src) ? gallery : [src];
  const current = images[index] ?? src;
  const multiple = images.length > 1;
  function changeOpen(next: boolean) {
    if (next) {
      // Give the phone Back button a step without changing the URL or product route.
      history.pushState(
        { ...history.state, a3Preview: true },
        "",
        location.href,
      );
      setIndex(images.indexOf(src!));
      setZoom(false);
    } else if (history.state?.a3Preview) {
      history.back();
    }
    setOpen(next);
  }
  function move(direction: number) {
    setZoom(false);
    setIndex((i) => (i + direction + images.length) % images.length);
  }
  function toggleZoom() {
    setZoom(!zoom);
    if (!zoom)
      requestAnimationFrame(() => {
        const el = frame.current;
        if (el)
          el.scrollTo(
            (el.scrollWidth - el.clientWidth) / 2,
            (el.scrollHeight - el.clientHeight) / 2,
          );
      });
  }
  return (
    <div className="contents" onClick={(e) => e.stopPropagation()}>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogTrigger asChild>
          <button
            type="button"
            aria-label={"Enlarge " + alt}
            className={`relative block w-full cursor-zoom-in focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${banner ? "h-auto" : "h-full"}`}
          >
            {children}
            {hint && (
              <span className="absolute right-2 bottom-2 grid size-8 place-items-center rounded-full bg-black/55 text-white">
                <Expand size={16} />
              </span>
            )}
          </button>
        </DialogTrigger>
        {open && (
          <DialogContent
            showCloseButton={false}
            aria-describedby={undefined}
            className="h-dvh w-screen max-w-none grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-2 rounded-none border-0 bg-slate-950 p-3 pt-[max(.75rem,env(safe-area-inset-top))] pb-[max(.75rem,env(safe-area-inset-bottom))] text-white sm:max-w-none"
            onKeyDown={(event) => {
              if (!multiple || zoom) return;
              if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                event.preventDefault();
                move(event.key === "ArrowRight" ? 1 : -1);
              }
            }}
          >
            <div className="flex min-w-0 items-center gap-2">
              <DialogTitle className="min-w-0 flex-1 truncate text-base">
                {alt}
              </DialogTitle>
              <button
                type="button"
                className={control}
                aria-label={zoom ? "Zoom out" : "Zoom in"}
                onClick={toggleZoom}
              >
                {zoom ? <ZoomOut /> : <ZoomIn />}
              </button>
              <DialogClose aria-label="Close image" className={control}>
                <X />
              </DialogClose>
            </div>
            <div
              ref={frame}
              className={
                zoom
                  ? "overflow-auto overscroll-contain"
                  : "touch-pan-y touch-pinch-zoom overflow-hidden"
              }
              onTouchStart={(event) => {
                const t = event.touches[0];
                start.current =
                  multiple && !zoom && event.touches.length === 1
                    ? { x: t.clientX, y: t.clientY }
                    : null;
              }}
              onTouchCancel={() => {
                start.current = null;
              }}
              onTouchEnd={(event) => {
                const from = start.current;
                start.current = null;
                if (!from) return;
                const t = event.changedTouches[0];
                const dx = t.clientX - from.x;
                if (
                  Math.abs(dx) > 45 &&
                  Math.abs(dx) > Math.abs(t.clientY - from.y)
                )
                  move(dx < 0 ? 1 : -1);
              }}
            >
              <button
                type="button"
                aria-label={zoom ? "Fit image" : "Magnify image"}
                onClick={toggleZoom}
                className={
                  zoom
                    ? "block size-[200%] cursor-zoom-out"
                    : "block size-full cursor-zoom-in"
                }
              >
                <ProductImage
                  src={current}
                  alt={alt}
                  className="size-full object-contain"
                />
              </button>
            </div>
            {multiple && (
              <div className="flex items-center justify-center gap-5">
                <button
                  type="button"
                  className={control}
                  aria-label="Previous image"
                  onClick={() => move(-1)}
                >
                  <ChevronLeft />
                </button>
                <span
                  aria-live="polite"
                  className="text-sm font-medium tabular-nums"
                >
                  {index + 1} / {images.length}
                </span>
                <button
                  type="button"
                  className={control}
                  aria-label="Next image"
                  onClick={() => move(1)}
                >
                  <ChevronRight />
                </button>
              </div>
            )}
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
