import React, { useState, useEffect, useRef } from 'react';
import { Minus, Plus } from 'lucide-react';

export interface QuantityInputProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  ariaLabel?: string;
  allowDirectInput?: boolean;
}

export const QuantityInput: React.FC<QuantityInputProps> = ({
  value,
  onChange,
  min = 1,
  max,
  step = 1,
  disabled = false,
  size = 'md',
  className = '',
  ariaLabel = 'Quantity',
  allowDirectInput = true,
}) => {
  const [localText, setLocalText] = useState<string>(String(value ?? min));
  const isFocusedRef = useRef(false);

  // Sync external value changes into local text when not being actively edited
  useEffect(() => {
    if (!isFocusedRef.current) {
      setLocalText(String(value ?? min));
    }
  }, [value, min]);

  const commitValue = (textToCommit: string) => {
    const parsed = parseInt(textToCommit, 10);
    if (isNaN(parsed) || textToCommit.trim() === '') {
      // Revert to current valid value
      setLocalText(String(value));
      return;
    }

    let clamped = parsed;
    if (clamped < min) {
      clamped = min;
    }
    if (max !== undefined && clamped > max) {
      clamped = max;
    }

    setLocalText(String(clamped));
    if (clamped !== value) {
      onChange(clamped);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    // Allow typing freely (including temporary empty string while backspacing)
    setLocalText(raw);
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
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      handleIncrement();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      handleDecrement();
    }
  };

  const handleIncrement = () => {
    if (disabled) return;
    const current = parseInt(localText, 10) || value;
    const next = current + step;
    const clamped = max !== undefined ? Math.min(max, next) : next;
    setLocalText(String(clamped));
    onChange(clamped);
  };

  const handleDecrement = () => {
    if (disabled) return;
    const current = parseInt(localText, 10) || value;
    const next = current - step;
    const clamped = Math.max(min, next);
    setLocalText(String(clamped));
    onChange(clamped);
  };

  const isMinReached = value <= min;
  const isMaxReached = max !== undefined && value >= max;

  // Size styling variants
  const sizeConfig = {
    sm: {
      btn: 'w-6 h-6 text-xs',
      icon: 'w-3 h-3',
      input: 'w-10 text-xs py-0.5',
      container: 'h-7',
    },
    md: {
      btn: 'w-7.5 h-7.5 text-xs',
      icon: 'w-3.5 h-3.5',
      input: 'w-12 text-xs py-1',
      container: 'h-8.5',
    },
    lg: {
      btn: 'w-9 h-9 text-sm',
      icon: 'w-4 h-4',
      input: 'w-16 text-sm py-1.5',
      container: 'h-10',
    },
  }[size];

  return (
    <div
      className={`inline-flex items-center border border-slate-200 rounded-xl bg-white shadow-2xs overflow-hidden transition-all ${
 disabled ? 'opacity-50 pointer-events-none' : 'hover:border-slate-300'
 } ${sizeConfig.container} ${className}`}
    >
      <button
        type="button"
        onClick={handleDecrement}
        disabled={disabled || isMinReached}
        aria-label={`Decrease ${ariaLabel}`}
        className={`${sizeConfig.btn} flex items-center justify-center text-slate-600 hover:bg-slate-100 active:bg-slate-200 disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer`}
      >
        <Minus className={sizeConfig.icon} />
      </button>

      {allowDirectInput ? (
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={localText}
          onChange={handleInputChange}
          onBlur={handleBlur}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          aria-label={ariaLabel}
          className={`${sizeConfig.input} text-center font-bold text-slate-900 bg-transparent focus:outline-none focus:bg-amber-50/50 tabular-nums transition-colors`}
        />
      ) : (
        <span
          className={`${sizeConfig.input} text-center font-bold text-slate-900 tabular-nums select-none`}
        >
          {value}
        </span>
      )}

      <button
        type="button"
        onClick={handleIncrement}
        disabled={disabled || isMaxReached}
        aria-label={`Increase ${ariaLabel}`}
        className={`${sizeConfig.btn} flex items-center justify-center text-slate-600 hover:bg-slate-100 active:bg-slate-200 disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer`}
      >
        <Plus className={sizeConfig.icon} />
      </button>
    </div>
  );
};
