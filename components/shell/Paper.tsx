import type { ReactNode } from "react";

type PaperProps = {
  children: ReactNode;
  className?: string;
  pin?: "red" | "blue" | "green" | "yellow";
  tape?: boolean;
};

// Krem renkli kagit not; istege bagli raptiye ve bant ekler.
export function Paper({ children, className = "", pin, tape }: PaperProps) {
  const classes = [
    "paper",
    pin ? `pin pin-${pin}` : "",
    tape ? "tape" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return <div className={classes}>{children}</div>;
}