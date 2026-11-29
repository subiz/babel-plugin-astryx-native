import {useRef, useState, useEffect, type ReactElement} from 'react';
import {
  ResponsiveContainer,
  Area,
  AreaChart,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {VStack} from '@astryxdesign/core/Layout';
import {Skeleton} from '@astryxdesign/core/Skeleton';

/**
 * How long the row this content sits in takes to open.
 *
 * The animating element is an ancestor, so its `transitionend` never reaches
 * us — bubbling runs child to parent. Walking up to read the duration off
 * whichever ancestor actually carries the transition costs one pass and keeps
 * this honest: reduced motion zeroes the token and a theme override changes
 * it, and both are picked up without knowing a class name.
 */
function openDurationMs(from: HTMLElement | null): number {
  for (let el = from; el; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (style.transitionProperty.includes('grid-template-rows')) {
      return parseFloat(style.transitionDuration) * 1000;
    }
  }
  return 0;
}

/**
 * Recharts costs around 400ms of main thread to mount, and spending it while
 * the row is still growing starves the open: measured 9-12 frames across a
 * transition with budget for roughly 40. So hold a skeleton of the chart's
 * exact height until the row has finished opening, then swap. The row animates
 * over a cheap box, and the chart mounts into a panel that is already still.
 * The chart arrives at the same moment either way — only the jank moves off
 * the animation.
 */
function useSettledAfterOpen(): [
  React.RefObject<HTMLDivElement | null>,
  boolean,
] {
  const ref = useRef<HTMLDivElement>(null);
  const [isSettled, setIsSettled] = useState(false);

  useEffect(() => {
    const duration = openDurationMs(ref.current);
    // Nothing to protect when there is no animation.
    if (duration === 0) {
      setIsSettled(true);
      return;
    }
    const timer = setTimeout(() => setIsSettled(true), duration);
    return () => clearTimeout(timer);
  }, []);

  return [ref, isSettled];
}

export interface ChartFrameProps {
  height: number;
  data: {day: number; label: string; value: number}[];
  group: string;
  color: string;
  ticks: number[];
  fillId: string;
  tooltip: ReactElement;
}

const AXIS_TICK = {
  fontSize: 'var(--font-size-sm, 12px)',
  fill: 'var(--color-text-secondary, #445564)',
};
const GRID_COLOR = 'var(--color-border, rgba(5, 54, 89, 0.1))';

export function ChartFrame({height, data, group, color, ticks, fillId, tooltip}: ChartFrameProps) {
  const [ref, settled] = useSettledAfterOpen();
  return <VStack gap={0} ref={ref}>{settled
    ? <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} syncId={group} margin={{top: 4, right: 24, left: 24, bottom: 0}}>
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.2} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        {/* No CartesianGrid and no axis line. A rule at every Y tick reads
          as a table ruled behind a table, and an axis line at the bottom
          marks the frame rather than anything in the data. The one rule
          worth drawing is where the window opened: everything above it is
          the gain the Change column reports, everything below the loss. */}
        <XAxis
          dataKey="day"
          type="number"
          domain={[0, data.length - 1]}
          ticks={ticks}
          tickFormatter={(day: number) => data[day]?.label ?? ''}
          tick={AXIS_TICK}
          axisLine={false}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <ReferenceLine
          y={data[0].value}
          stroke={GRID_COLOR}
          strokeDasharray="3 3"
        />
        <YAxis hide domain={['dataMin', 'dataMax']} />
        <Tooltip content={tooltip} />
        <Area
          type="linear"
          dataKey="value"
          stroke={color}
          strokeWidth={1.5}
          fill={`url(#${fillId})`}
          dot={false}
          activeDot={{r: 3, strokeWidth: 0}}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
    : <Skeleton width="100%" height={height} radius={2}/>}</VStack>;
}
