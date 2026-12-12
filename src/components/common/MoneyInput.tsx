import React, { useState, useEffect, useRef } from 'react';

export interface MoneyInputProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  allowDecimals?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}

export const MoneyInput: React.FC<MoneyInputProps> = ({
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  allowDecimals = true,
  disabled = false,
  placeholder = '0',
  className = '',
  ariaLabel = 'Amount',
}) => {
  const [localText, setLocalText] = useState<string>(value ? String(value) : '');
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (!isFocusedRef.current) {
      setLocalText(value !== undefined && value !== null ? String(value) : '');
    }
  }, [value]);

  const commitValue = (textToCommit: string) => {
    const trimmed = textToCommit.trim();
    if (trimmed === '') {
      setLocalText(String(min));
      if (value !== min) onChange(min);
      return;
    }

    const parsed = allowDecimals ? parseFloat(trimmed) : parseInt(trimmed, 10);
    if (isNaN(parsed)) {
      setLocalText(String(value ?? min));
      return;
    }

    let clamped = parsed;
    if (clamped < min) clamped = min;
    if (max !== undefined && clamped > max) clamped = max;

    // Optional rounding
    const finalVal = allowDecimals ? Math.round(clamped * 100) / 100 : Math.round(clamped);
    setLocalText(String(finalVal));
    if (finalVal !== value) {
      onChange(finalVal);
    }
  };

  const handleBlur = () => {
    isFocusedRef.current = false;
    commitValue(localText);
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = true;
    e.target.select();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      commitValue(localText);
      (e.target as HTMLInputElement).blur();
    }
  };

  return (
    <div
      className={`inline-flex items-center border border-slate-300 rounded-xl bg-white px-2.5 py-1.5 shadow-2xs focus-within:border-amber-500 focus-within:ring-2 focus-within:ring-amber-500/20 transition-all ${
 disabled ? 'opacity-50 pointer-events-none' : ''
 } ${className}`}
    >
      <span className="text-slate-400 font-bold text-xs mr-1 select-none">₹</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        placeholder={placeholder}
        value={localText}
        onChange={(e) => setLocalText(e.target.value)}
        onBlur={handleBlur}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
        aria-label={ariaLabel}
        className="w-full bg-transparent font-bold text-slate-900 text-xs focus:outline-none tabular-nums"
      />
    </div>
  );
};
