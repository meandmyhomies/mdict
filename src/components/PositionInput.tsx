import { useEffect, useRef, useState } from 'react';

/**
 * PositionInput
 *
 * "3/119" where the 3 can be typed over to jump. Enter or leaving the field jumps, Escape does not.
 * Numbers out of range go to the first or last one.
 */

export interface PositionInputProps {
  position: number;
  total: number;
  title: string;
  onJump: (position: number) => void;
}

export const PositionInput: React.FC<PositionInputProps> = ({ position, total, title, onJump }) => {
  const [text, setText] = useState(String(position));
  const cancelled = useRef(false);

  useEffect(() => setText(String(position)), [position]);

  const handleBlur = () => {
    const target = Math.min(total, Math.max(1, parseInt(text, 10)));
    setText(String(position));
    if (!cancelled.current && !Number.isNaN(target) && target !== position) {
      onJump(target);
    }
    cancelled.current = false;
  };

  return (
    <span
      data-testid="dictionary-position"
      title={title}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        whiteSpace: 'nowrap',
        fontSize: '13px',
        fontVariantNumeric: 'tabular-nums',
        color: 'var(--ion-color-medium)',
      }}
    >
      <input
        className="position-input"
        inputMode="numeric"
        aria-label={title}
        value={text}
        maxLength={6}
        // Wide enough for the last one, so that the arrows do not move
        style={{ width: `calc(${String(total).length}ch + 10px)` }}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setText(e.target.value.replace(/\D/g, ''))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') {
            e.preventDefault();
            cancelled.current = e.key === 'Escape';
            e.currentTarget.blur();
          }
        }}
        onBlur={handleBlur}
      />
      /{total}
    </span>
  );
};
