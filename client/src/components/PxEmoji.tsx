import { EMO, pxUrl } from '../lib/pxemoji';

interface PxEmojiProps {
  emoji: string;
  size?: number | string;
  className?: string;
}

export function PxEmoji({ emoji, size, className = '' }: PxEmojiProps) {
  const style =
    size !== undefined
      ? { width: typeof size === 'number' ? `${size}px` : size, height: typeof size === 'number' ? `${size}px` : size }
      : undefined;

  return (
    <img
      src={pxUrl(emoji)}
      alt={emoji}
      draggable={false}
      style={style}
      className={`pxe ${className}`}
    />
  );
}

export function PxText({ text, className }: { text: string; className?: string }) {
  const parts = String(text).split(EMO);
  return (
    <span className={className} data-no-pxe="1">
      {parts.map((part, i) =>
        part ? (
          i % 2 ? (
            <PxEmoji key={i} emoji={part} />
          ) : (
            <span key={i}>{part}</span>
          )
        ) : null
      )}
    </span>
  );
}
