import { cn } from '~/lib/utils';

interface PointsValueProps {
  points: number;
  /** Styles the whole number */
  className?: string;
  /** Styles both digits of the stacked ½; include the divider's border color */
  fractionClassName?: string;
  /** Width of the line between the 1 and the 2 */
  dividerClassName?: string;
}

/**
  * A point total with any half point shown as a stacked 1 over 2,
  * the way the scoreboard shows it.
  */
export default function PointsValue({
  points,
  className,
  fractionClassName,
  dividerClassName = 'border-b-2'
}: PointsValueProps) {
  // Split the sign off first so -1.5 reads as -1½, not -2½
  const sign = points < 0 ? '-' : '';
  const whole = Math.floor(Math.abs(points));
  const isHalfPoint = Math.abs(points) - whole > 0;

  // Every element is text-black globally, so the digits are styled directly rather than inheriting
  return (
    <span className='inline-flex items-center'>
      <span className={className}>{sign}{whole}</span>
      {isHalfPoint && (
        <span className='inline-flex flex-col'>
          <span className={cn('leading-none text-center', dividerClassName, fractionClassName)}>1</span>
          <span className={cn('leading-none text-center', fractionClassName)}>2</span>
        </span>
      )}
    </span>
  );
}
