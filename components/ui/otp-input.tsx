'use client';

import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';

export interface OtpInputProps {
  id?: string;
  length?: number;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  hasError?: boolean;
  ariaLabel?: string;
  ariaDescribedBy?: string;
}

export function OtpInput({
  id = 'otp-input',
  length = 6,
  value,
  onChange,
  disabled = false,
  hasError = false,
  ariaLabel = '6-digit verification code',
  ariaDescribedBy,
}: OtpInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] ?? '');

  function updateAt(index: number, char: string) {
    const clean = char.replace(/\D/g, '');
    const next = [...digits];
    if (!clean) {
      next[index] = '';
      onChange(next.join(''));
      return;
    }
    if (clean.length > 1) {
      const slice = clean.slice(0, length).split('');
      for (let i = 0; i < length; i++) {
        next[i] = slice[i] ?? '';
      }
      onChange(next.join(''));
      const focusIdx = Math.min(slice.length, length - 1);
      refs.current[focusIdx]?.focus();
      return;
    }
    next[index] = clean;
    onChange(next.join(''));
    if (index < length - 1) {
      refs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      e.preventDefault();
      const next = [...digits];
      next[index - 1] = '';
      onChange(next.join(''));
      refs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      refs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      e.preventDefault();
      refs.current[index + 1]?.focus();
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    const focusIdx = Math.min(pasted.length, length - 1);
    refs.current[focusIdx]?.focus();
  }

  return (
    <div role="group" aria-label={ariaLabel} aria-describedby={ariaDescribedBy} className="flex gap-2">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el;
          }}
          id={index === 0 ? id : `${id}-${index}`}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={index === 0 ? length : 1}
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${index + 1} of ${length}`}
          aria-invalid={hasError ? 'true' : undefined}
          disabled={disabled}
          value={digit}
          onChange={(e) => updateAt(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          className={cn(
            'h-11 w-10 sm:w-11 rounded-lg border bg-surface text-center font-mono text-base font-semibold text-foreground shadow-sm transition-colors',
            'disabled:cursor-not-allowed disabled:opacity-50',
            hasError
              ? 'border-danger focus-visible:outline-danger'
              : 'border-border hover:border-border-strong'
          )}
        />
      ))}
    </div>
  );
}
