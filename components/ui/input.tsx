import * as React from 'react';
import { cn } from '@/lib/utils';

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn('block text-sm font-medium text-foreground', className)}
    {...props}
  />
));
Label.displayName = 'Label';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, hasError, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          'flex h-10 w-full rounded-lg border bg-surface px-3 py-2 text-sm text-foreground shadow-sm transition-colors',
          'placeholder:text-subtle',
          'disabled:cursor-not-allowed disabled:opacity-50',
          hasError
            ? 'border-danger focus-visible:outline-danger'
            : 'border-border hover:border-border-strong',
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export function FieldHint({
  id,
  className,
  children,
}: {
  id?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <p id={id} className={cn('mt-1.5 text-xs text-muted', className)}>
      {children}
    </p>
  );
}

export function FieldError({
  id,
  className,
  children,
}: {
  id?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <p id={id} role="alert" className={cn('mt-1.5 text-xs font-medium text-danger-text', className)}>
      {children}
    </p>
  );
}
