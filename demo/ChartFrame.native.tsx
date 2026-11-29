import {useState} from 'react';
import {View, Text} from 'react-native';
import Svg, {Defs, LinearGradient, Line, Path, Stop, Text as SvgText} from 'react-native-svg';
import {useTheme, valueOf} from '@subiz/babel-plugin-astryx-native/runtime';
import {useSurfaceWidth} from './surfaceWidth.native';
import type {ChartFrameProps} from './ChartFrame';

export function ChartFrame({height, data, color, ticks, fillId}: ChartFrameProps) {
  const [layout, width] = useSurfaceWidth();
  const [selection, select] = useState<number | null>(null);
  const {tokens} = useTheme();
  const stroke = valueOf(color, tokens);
  const bottom = height - 24;
  const inset = 24;
  const span = Math.max(0, width - 2 * inset);
  const values = data.map(point => point.value);
  const min = Math.min(...values), max = Math.max(...values);
  const x = (index: number) => inset + index / Math.max(1, data.length - 1) * span;
  const y = (value: number) => max === min ? bottom / 2 : 4 + (max - value) / (max - min) * (bottom - 4);
  const line = data.map(({value}, i) => (i === 0 ? 'M' : 'L') + x(i) + ',' + y(value)).join(' ');
  const point = selection == null ? undefined : data[selection];
  return <View {...layout} style={{height}} accessible accessibilityLabel={point
    ? point.label + ', $' + point.value.toLocaleString() : 'Balance history'}
    onStartShouldSetResponder={() => span > 0} onResponderRelease={event => {
      const position = Math.max(0, Math.min(1, (event.nativeEvent.locationX - inset) / span));
      select(Math.round(position * (data.length - 1)));
    }}>
    {span > 0 && data.length > 0 && <Svg width={width} height={height} pointerEvents="none">
      <Defs><LinearGradient id={fillId} x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0%" stopColor={stroke} stopOpacity={0.2}/><Stop offset="100%" stopColor={stroke} stopOpacity={0}/>
      </LinearGradient></Defs>
      <Path d={line + ' L' + x(data.length - 1) + ',' + bottom + ' L' + inset + ',' + bottom + ' Z'} fill={'url(#' + fillId + ')'}/>
      <Line x1={inset} x2={width - inset} y1={y(values[0])} y2={y(values[0])} stroke={tokens['--color-border']} strokeDasharray="3 3"/>
      <Path d={line} stroke={stroke} strokeWidth={1.5} fill="none"/>
      {ticks.map(i => <SvgText key={i} x={x(i)} y={height - 5} textAnchor="middle" fontSize={11} fill={tokens['--color-text-secondary']}>{data[i].label}</SvgText>)}
    </Svg>}
    {point && <Text pointerEvents="none" style={{position: 'absolute', top: 0, right: inset, color: tokens['--color-text-primary']}}>
      {point.label} · ${point.value.toLocaleString()}
    </Text>}
  </View>;
}
