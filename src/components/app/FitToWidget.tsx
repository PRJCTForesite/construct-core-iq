import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Content up to this much taller than its widget is shrunk to fit; anything taller scrolls. */
export const FIT_LIMIT = 1.3;

export function fitScale(natural: number, available: number): number {
  if (available <= 0 || natural <= available + 1) return 1;
  const ratio = natural / available;
  return ratio <= FIT_LIMIT ? available / natural : 1;
}

export function FitToWidget({ children, className }: { children: ReactNode; className?: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const scaleRef = useRef(1);
  useLayoutEffect(() => {
    const o = outer.current, i = inner.current;
    if (!o || !i || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const natural = i.getBoundingClientRect().height / scaleRef.current;
      const next = fitScale(natural, o.clientHeight);
      if (Math.abs(next - scaleRef.current) > 0.01) { scaleRef.current = next; setScale(next); }
    };
    const ro = new ResizeObserver(measure);
    ro.observe(o); ro.observe(i); measure();
    return () => ro.disconnect();
  }, []);
  const fitted = scale < 1;
  return <div ref={outer} className={cn(className, fitted && 'widget-fitted')} data-fit={fitted ? scale.toFixed(2) : undefined}>
    <div ref={inner} className="grid min-h-full" style={fitted ? { zoom: scale } : undefined}>{children}</div>
  </div>;
}
