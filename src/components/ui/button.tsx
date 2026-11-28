import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/* ============================================================
 * Buttons — how they FEEL, not just how they look.
 *
 *  Press (anticipation / squash): scales to 97% in 90ms the moment
 *    a finger or click lands, so the tap is acknowledged before any
 *    network work starts (Doherty threshold).
 *  Release (follow-through): springs back on --ease-spring, a small
 *    overshoot that reads as physical rather than mechanical.
 *  Hover lift only on devices that can hover — on touch screens a
 *    "hover" sticks after the tap and leaves the button floating.
 *  Only transform, shadow and colour transition: no transition-all,
 *    which also animated layout properties and cost frames.
 *  Solid brand colours instead of gradients on every button — the
 *    brand greens and gold are unchanged, the gradient wash is gone.
 *  Hit areas: small buttons grow to 44px tall on touch screens
 *    (Fitts's law) while keeping their compact look with a mouse.
 * ============================================================ */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold ring-offset-background " +
    "transition-[transform,box-shadow,background-color,color,border-color] duration-base ease-spring " +
    "active:scale-[0.97] active:duration-press active:ease-out " +
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 " +
    "disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 " +
    "motion-reduce:transition-none motion-reduce:active:scale-100",
  {
    variants: {
      variant: {
        default:
          "bg-forest-600 text-white shadow-soft hover:bg-forest-700 [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:shadow-premium",
        gold: "bg-gold text-forest-900 shadow-soft hover:bg-gold-500 [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:shadow-premium",
        outline:
          "border border-forest/25 bg-white text-forest hover:border-forest hover:bg-forest hover:text-white",
        ghost: "text-forest hover:bg-forest/5",
        secondary: "bg-muted text-forest hover:bg-muted/70",
        link: "text-forest underline-offset-4 hover:underline active:scale-100",
      },
      size: {
        default: "h-11 px-6 py-2",
        sm: "h-9 px-4 text-xs [@media(pointer:coarse)]:h-11",
        lg: "h-12 px-8 text-base",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
