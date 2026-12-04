import { detectSensitivePattern } from '../../shared/patterns';
import { COPY } from '../copy';

/** Inline, non-blocking warning. Evaluated on every render, purely in the browser. */
export function InputWarning({ value }: { value: string }) {
  const category = detectSensitivePattern(value);
  if (!category) return null;
  return (
    <p role="status" className="m-0 mt-1.5 text-[14px] text-marigold">
      {COPY.inputWarning(category)}
    </p>
  );
}
