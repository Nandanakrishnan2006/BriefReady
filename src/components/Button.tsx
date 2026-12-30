import type { ComponentProps } from "react";
import { LoaderCircle } from "lucide-react";
export default function Button({
  primary,
  busy,
  className = "",
  children,
  disabled,
  ...props
}: ComponentProps<"button"> & { primary?: boolean; busy?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || busy}
      aria-busy={busy}
      className={"press " + (primary ? "primary " : "") + className}
    >
      {busy && <LoaderCircle className="animate-spin" />}
      {children}
    </button>
  );
}
