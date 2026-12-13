import { PointsIcon } from '~/components/icons/generated';
import PointsValue from '~/components/shared/pointsValue';
import { cn } from '~/lib/utils';

interface PointsTotalProps {
  points: number;
  className?: string;
  /** Text color of the number and its ½ */
  textClassName?: string;
  /** Color of the line in the ½ */
  borderClassName?: string;
  iconClassName?: string;
}

/** A point total with its ½ and points icon, laid out as on the scoreboard */
export default function PointsTotal({
  points,
  className,
  textClassName = 'text-primary',
  borderClassName = 'border-primary',
  iconClassName = 'fill-secondary'
}: PointsTotalProps) {
  return (
    <div className={cn('flex items-center not-italic', className)}>
      <PointsValue
        points={points}
        className={cn('leading-none font-black text-lg tabular-nums', textClassName)}
        fractionClassName={cn('font-black text-xs tabular-nums', textClassName, borderClassName)} />
      <PointsIcon className={cn('inline w-4 h-4 -mt-0.5', iconClassName)} />
    </div>
  );
}
