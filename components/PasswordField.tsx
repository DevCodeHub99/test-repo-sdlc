'use client';

import { useId, useState } from 'react';

interface PasswordFieldProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  autoComplete: 'current-password' | 'new-password';
  enterKeyHint?: 'next' | 'done';
  hint?: string;
  error?: string;
  required?: boolean;
  minLength?: number;
}

export function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  onBlur,
  autoComplete,
  enterKeyHint = 'done',
  hint,
  error,
  required = true,
  minLength = 8,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const hintId = useId();
  const errorId = useId();
  const warningId = useId();

  const describedBy = [hint ? hintId : null, error ? errorId : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="form-group">
      <label htmlFor={id} className="form-label">
        {label}
      </label>
      {hint ? (
        <span id={hintId} className="form-hint">
          {hint}
        </span>
      ) : null}
      <div className="input-row">
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          className="form-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          autoComplete={autoComplete}
          enterKeyHint={enterKeyHint}
          required={required}
          minLength={minLength}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy || undefined}
        />
        <button
          type="button"
          className="btn btn-secondary"
          aria-pressed={visible}
          aria-describedby={warningId}
          onClick={() => setVisible((prev) => !prev)}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
      <span id={warningId} className="visually-hidden">
        Warning: showing your password displays it on screen.
      </span>
      {error ? (
        <span id={errorId} className="field-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
