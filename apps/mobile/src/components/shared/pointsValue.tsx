import { Text, View } from 'react-native';
import { cn } from '~/lib/utils';

interface PointsValueProps {
  points: number;
  /** Styles the whole number */
  className?: string;
  /** Styles both digits of the stacked ½; include the divider's border color */
  fractionClassName?: string;
  /** Styles the view holding the stacked ½ */
  fractionWrapperClassName?: string;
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
  fractionWrapperClassName,
  dividerClassName = 'border-b-2'
}: PointsValueProps) {
  // Split the sign off first so -1.5 reads as -1½, not -2½
  const sign = points < 0 ? '-' : '';
  const whole = Math.floor(Math.abs(points));
  const isHalfPoint = Math.abs(points) - whole > 0;

  return (
    <View className='flex-row items-center'>
      <Text allowFontScaling={false} className={className}>
        {sign}{whole}
      </Text>
      {isHalfPoint && (
        <View className={fractionWrapperClassName}>
          <Text allowFontScaling={false} className={cn('text-center', dividerClassName, fractionClassName)}>
            1
          </Text>
          <Text allowFontScaling={false} className={cn('text-center', fractionClassName)}>
            2
          </Text>
        </View>
      )}
    </View>
  );
}
