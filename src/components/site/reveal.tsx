"use client";

// Fades a block in the first time it scrolls into view, and marks it
// [data-inview] while it is on screen so looping step animations only run
// when someone can see them. Styles: site-motion.css.
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

export function Reveal({
  children,
  as = "div",
  delay = 0,
  className,
}: {
  children: ReactNode;
  as?: "div" | "li" | "section";
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.dataset.shown = "";
          el.dataset.inview = "";
        } else {
          delete el.dataset.inview;
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -6% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // JSX rather than createElement: the lint rule that bars reading a ref
  // during render cannot tell that createElement only hands it to React,
  // and flags every call. Same element, same ref, no suppression comment.
  const Tag = as;
  return (
    <Tag
      ref={ref as React.RefObject<HTMLDivElement & HTMLLIElement>}
      className={className ? `reveal ${className}` : "reveal"}
      style={{ "--d": `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}
