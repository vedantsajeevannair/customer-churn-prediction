import { useCountUp } from '../lib/hooks';

/**
 * Animated number. Accepts either a plain number or a formatted string
 * like "86.9%", "$632" or "23.4 mo" — the numeric part animates while
 * prefix/suffix render statically.
 */
export default function CountUp({ value, duration = 900 }) {
  const str = String(value ?? '');
  const match = str.match(/-?\d+(\.\d+)?/);

  const target = match ? parseFloat(match[0]) : 0;
  const decimals = match?.[1] ? match[1].length - 1 : 0;
  const animated = useCountUp(target, duration);

  if (!match) return <>{str}</>;

  const prefix = str.slice(0, match.index);
  const suffix = str.slice(match.index + match[0].length);
  return <>{prefix}{animated.toFixed(decimals)}{suffix}</>;
}
