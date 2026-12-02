import { detectSensitivePattern } from '../../shared/patterns';
import { COPY } from '../copy';

/** Inline, non-blocking warning. Evaluated on every render, purely in the browser. */
export function InputWarning({ value }: { value: string }) {
  const category = detectSensitivePattern(value);
  if (!category) return null;
  return (
    <p role="status" className="mt-1 text-sm text-amber-300">
      {COPY.inputWarning(category)}
    </p>
  );
}
