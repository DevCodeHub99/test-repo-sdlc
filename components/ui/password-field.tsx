'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { FieldError, FieldHint, Input, Label } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface PasswordFieldProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  autoComplete: 'current-password' | 'new-password';
  error?: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  enterKeyHint?: 'next' | 'done' | 'go';
  placeholder?: string;
}

export function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  onBlur,
  autoComplete,
  error,
  hint,
  required = true,
  disabled = false,
  enterKeyHint,
  placeholder,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative flex items-center">
        <Input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          enterKeyHint={enterKeyHint}
          placeholder={placeholder}
          hasError={Boolean(error)}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className="pr-20"
        />
        <button
          type="button"
          className={cn(
            'absolute right-1.5 inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface-muted px-2 text-xs font-medium text-muted transition-colors hover:text-foreground cursor-pointer'
          )}
          onClick={() => setVisible((prev) => !prev)}
          aria-pressed={visible}
          aria-label={visible ? 'Hide' : 'Show'}
        >
          {visible ? (
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{visible ? 'Hide' : 'Show'}</span>
        </button>
      </div>
      {hint ? <FieldHint id={hintId}>{hint}</FieldHint> : null}
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </div>
  );
}
