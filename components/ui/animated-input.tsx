"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface AnimatedInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  placeholders?: string[];
  className?: string;
}

export function AnimatedInput({
  placeholders = [],
  className,
  value: controlledValue,
  defaultValue,
  onChange,
  ...props
}: AnimatedInputProps) {
  const [currentPlaceholder, setCurrentPlaceholder] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const [internalValue, setInternalValue] = useState(defaultValue || '');
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // Determine if controlled or uncontrolled
  const isControlled = controlledValue !== undefined;
  const currentValue = isControlled ? controlledValue : internalValue;

  const startAnimation = () => {
    if (placeholders.length <= 1) return;
    intervalRef.current = setInterval(() => {
      setCurrentPlaceholder((prev) => (prev + 1) % placeholders.length);
    }, 3000);
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState !== "visible" && intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    } else if (document.visibilityState === "visible") {
      startAnimation();
    }
  };

  useEffect(() => {
    startAnimation();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [placeholders]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isControlled) {
      setInternalValue(e.target.value);
    }
    onChange?.(e);
  };

  const hasValue = currentValue && String(currentValue).length > 0;
  const showPlaceholder = !hasValue && !isFocused;

  // Extract padding class from className
  const paddingClass = className?.match(/pl-\d+/)?.[0] || 'pl-3.5';

  return (
    <div className="relative w-full">
      <input
        {...props}
        {...(isControlled ? { value: controlledValue } : { defaultValue })}
        onChange={handleChange}
        onFocus={(e) => {
          setIsFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setIsFocused(false);
          props.onBlur?.(e);
        }}
        className={cn(
          "w-full relative z-10 bg-transparent",
          className
        )}
        placeholder="" // Hide native placeholder
      />
      
      {/* Animated placeholder layer */}
      <div className="absolute inset-0 flex items-center pointer-events-none overflow-hidden">
        <AnimatePresence mode="wait">
          {showPlaceholder && placeholders.length > 0 && (
            <motion.span
              key={`placeholder-${currentPlaceholder}`}
              initial={{ y: 5, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -10, opacity: 0 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className={cn(
                "text-zinc-500 dark:text-zinc-400 truncate",
                paddingClass
              )}
            >
              {placeholders[currentPlaceholder]}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
