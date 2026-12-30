import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const styles = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl font-semibold whitespace-nowrap transition-colors disabled:opacity-50",
  {
    variants: {
      variant: {
        main: "bg-new text-ink hover:not-disabled:bg-[#05c592]",
        plain: "bg-field text-ink hover:not-disabled:bg-mist",
        quiet: "text-ink hover:not-disabled:bg-page",
        danger: "bg-alert-dark text-white hover:not-disabled:bg-[#a81c40]",
      },
      size: {
        normal: "h-9 px-4",
        small: "h-8 px-3 text-[13px]",
        icon: "size-8 rounded-lg",
      },
    },
    defaultVariants: { variant: "main", size: "normal" },
  },
);

type Props = ComponentProps<"button"> &
  VariantProps<typeof styles> & { asChild?: boolean };

export function Button({
  variant,
  size,
  className,
  asChild,
  type = "button",
  ...props
}: Props) {
  const Part = asChild ? Slot.Root : "button";
  return (
    <Part
      type={asChild ? undefined : type}
      className={cn(styles({ variant, size }), className)}
      {...props}
    />
  );
}
