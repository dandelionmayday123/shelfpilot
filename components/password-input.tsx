"use client";

import { Eye, EyeOff } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

export const PasswordInput = React.forwardRef<
  HTMLInputElement,
  React.ComponentProps<typeof Input> & {
    showToggle?: boolean;
    ariaLabelShow?: string;
    ariaLabelHide?: string;
  }
>(
  (
    {
      className,
      showToggle = true,
      ariaLabelShow = "Show password",
      ariaLabelHide = "Hide password",
      type: _type,
      autoComplete,
      ...props
    },
    ref
  ) => {
    const [visible, setVisible] = React.useState(false);

    return (
      <div className="relative">
        <Input
          className={cn("pr-10", className)}
          ref={ref}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete ?? "current-password"}
          {...props}
        />
        {showToggle && (
          <Button
            aria-label={visible ? ariaLabelHide : ariaLabelShow}
            className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
            onClick={() => setVisible((v) => !v)}
            tabIndex={-1}
            type="button"
            variant="ghost"
          >
            {visible ? (
              <EyeOff className="text-muted-foreground size-4" />
            ) : (
              <Eye className="text-muted-foreground size-4" />
            )}
          </Button>
        )}
      </div>
    );
  }
);
PasswordInput.displayName = "PasswordInput";
