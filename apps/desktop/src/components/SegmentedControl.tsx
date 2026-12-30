interface Option<T> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T> {
  /** 묶음 이름 (접근성) */
  label: string;
  options: readonly Option<T>[];
  value: T | undefined;
  disabled?: boolean;
  onChange: (value: T) => void;
}

/** 작은 세그먼트 버튼(라디오 묶음) */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  disabled = false,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-md bg-air-bg p-0.5">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={`rounded px-2 py-0.5 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-air-accent disabled:opacity-40 ${selected ? "bg-air-surface-2 text-air-text" : "text-air-muted hover:text-air-text"}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
