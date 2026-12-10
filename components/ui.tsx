import * as React from "react";

// shadcn/ui 스타일의 경량 컴포넌트 (Radix 의존성 없이 Tailwind 만 사용)

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type ButtonVariant = "primary" | "outline" | "ghost" | "dark" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-kmr text-white hover:bg-kmr-dark",
  outline: "border border-gray-300 bg-white text-ink hover:bg-gray-50",
  ghost: "text-ink hover:bg-gray-100",
  dark: "bg-ink text-white hover:bg-black",
  danger: "border border-kmr text-kmr hover:bg-red-50",
};
const sizes: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-base",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", extra?: string) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    extra,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-lg border border-gray-200 bg-white", className)} {...props} />;
}

export function Badge({
  tone = "gray",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: "gray" | "red" | "beige" | "green" | "amber" | "blue" }) {
  const tones = {
    gray: "bg-gray-100 text-gray-700",
    red: "bg-red-50 text-kmr",
    beige: "bg-beige text-brick",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    blue: "bg-sky-50 text-sky-700",
  };
  return (
    <span
      className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap", tones[tone], className)}
      {...props}
    />
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        "h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm outline-none focus:border-kmr focus:ring-2 focus:ring-kmr/15 disabled:bg-gray-50",
        className,
      )}
      {...props}
    />
  );
});

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(
          "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-kmr focus:ring-2 focus:ring-kmr/15",
          className,
        )}
        {...props}
      />
    );
  },
);

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, ...props },
  ref,
) {
  return (
    <select
      ref={ref}
      className={cn(
        "h-10 rounded-md border border-gray-300 bg-white px-2 text-sm outline-none focus:border-kmr focus:ring-2 focus:ring-kmr/15",
        className,
      )}
      {...props}
    />
  );
});

export function Field({
  label,
  required,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1 block text-sm font-semibold">
        {label}
        {required ? <span className="ml-0.5 text-kmr">*</span> : null}
      </span>
      {children}
      {hint && !error ? <span className="mt-1 block text-xs text-sub">{hint}</span> : null}
      {error ? <span className="mt-1 block text-xs text-kmr">{error}</span> : null}
    </label>
  );
}

export function Alert({ tone = "info", children, className }: { tone?: "info" | "error" | "warn" | "ok"; children: React.ReactNode; className?: string }) {
  const tones = {
    info: "border-gray-200 bg-section text-ink",
    error: "border-red-200 bg-red-50 text-kmr",
    warn: "border-amber-200 bg-amber-50 text-amber-800",
    ok: "border-emerald-200 bg-emerald-50 text-emerald-800",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-md border px-4 py-3 text-sm", tones[tone], className)}>
      {children}
    </div>
  );
}

/** 선택 칩 (단일/복수) */
export function Chip({ selected, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "rounded-full border px-4 py-2 text-sm font-medium transition-colors",
        selected ? "border-kmr bg-kmr text-white" : "border-gray-300 bg-white text-ink hover:border-kmr hover:text-kmr",
        className,
      )}
      {...props}
    />
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-end gap-1.5", className)}>
      <span className="text-2xl leading-none font-bold tracking-tight text-kmr">KMR</span>
      <span className="pb-0.5 text-xs text-sub">한국경영인증원</span>
    </span>
  );
}
