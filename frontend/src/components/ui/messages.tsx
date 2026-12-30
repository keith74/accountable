import { Toaster } from "sonner";

export { toast } from "sonner";

/** Short messages in the corner of the screen, such as "Dana Reyes is now a customer." */
export function Messages() {
  return (
    <Toaster
      position="bottom-right"
      duration={6000}
      style={{ fontFamily: "var(--font-sans)" }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-[356px] items-center gap-2.5 rounded-xl bg-ink px-4 py-3 text-[14px] font-medium text-white shadow-float",
          error: "bg-alert-dark!",
          icon: "shrink-0",
        },
      }}
    />
  );
}
