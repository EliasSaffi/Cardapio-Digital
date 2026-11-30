"use client";
import { useEffect, useId, useRef, createContext, type ReactNode } from "react";
export const LanguageContext = createContext("pt");
import { X, Coffee, CakeSlice, Sandwich, Leaf } from "lucide-react";
export const categoryIcons: Record<string, typeof Coffee> = {
  coffee: Coffee,
  cake: CakeSlice,
  sandwich: Sandwich,
  leaf: Leaf,
};
export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const el = ref.current!;
    const selector =
      'button:not([disabled]),a[href],input:not([disabled]),select,textarea,[tabindex="0"]';
    (el.querySelector(selector) as HTMLElement)?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const items = Array.from(
          el.querySelectorAll<HTMLElement>(selector),
        ).filter((x) => x.offsetParent !== null);
        const first = items[0],
          last = items.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    }
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []); // The owning action uses stable state setters; keep the original focused element.
  return (
    <div
      className="modal-shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`modal ${wide ? "wide" : ""}`}
      >
        <div className="modal-heading">
          <h2 id={titleId}>{title}</h2>
          <button
            className="icon-button"
            aria-label="Fechar janela"
            onClick={onClose}
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
export async function api<T = any>(
  path: string,
  store: string,
  body?: unknown,
  method = "POST",
): Promise<T> {
  const response = await fetch(
    `${path}${path.includes("?") ? "&" : "?"}s=${encodeURIComponent(store)}`,
    {
      method: body === undefined ? "GET" : method,
      headers:
        body instanceof FormData ? {} : { "Content-Type": "application/json" },
      ...(body === undefined
        ? {}
        : { body: body instanceof FormData ? body : JSON.stringify(body) }),
    },
  );
  const data: any = await response.json();
  if (!response.ok)
    throw new Error(
      data.error || "Não foi possível concluir. Tente novamente.",
    );
  return data as T;
}
