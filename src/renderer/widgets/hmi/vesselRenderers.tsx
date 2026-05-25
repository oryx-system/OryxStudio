import { Circle, Ellipse, Line, Rect, Text } from 'react-konva';
import type { HmiElement } from '../../../shared/types';
import { CaptionText } from './caption';

export function renderVesselElement(element: HmiElement, active: boolean, numeric: number) {
  if (element.kind === 'agitator' || element.kind === 'mixer' || element.kind === 'reactor') return <MixerReactor element={element} active={active} variant={element.kind} value={numeric} />;
  if (element.kind === 'silo' || element.kind === 'filter') return <SiloFilter element={element} active={active} variant={element.kind} value={numeric} />;
  if (element.kind === 'separator') return <SeparatorUnit element={element} active={active} value={numeric} />;
  return undefined;
}
function MixerReactor({ element, active, variant, value }: { element: HmiElement; active: boolean; variant: 'agitator' | 'mixer' | 'reactor'; value: number }) {
  const bodyTop = variant === 'agitator' ? element.height * 0.34 : element.height * 0.25;
  const bodyHeight = element.height * 0.58;
  const fill = Math.max(0, Math.min(bodyHeight - 18, ((bodyHeight - 18) * value) / 100));
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={14} fontStyle="bold" ellipsis />
      <Rect x={element.width * 0.43} y={element.height * 0.08} width={element.width * 0.14} height={bodyTop - element.height * 0.08} fill="#687780" stroke="#c6d0d5" cornerRadius={6} />
      <Ellipse x={element.width / 2} y={bodyTop} radiusX={element.width * 0.36} radiusY={element.height * 0.07} fill="#d6dde0" stroke="#9eabb2" strokeWidth={2} />
      <Rect x={element.width * 0.14} y={bodyTop} width={element.width * 0.72} height={bodyHeight} fillLinearGradientStartPoint={{ x: 0, y: 0 }} fillLinearGradientEndPoint={{ x: element.width * 0.72, y: 0 }} fillLinearGradientColorStops={[0, '#37454e', 0.2, '#d7dee1', 0.5, '#6f7e86', 0.78, '#d9e0e3', 1, '#34424a']} stroke="#aebbc0" strokeWidth={2.4} cornerRadius={variant === 'reactor' ? 28 : 16} />
      <Rect x={element.width * 0.17} y={bodyTop + bodyHeight - fill - 8} width={element.width * 0.66} height={fill} fill={variant === 'reactor' ? '#67c7a2' : '#5fa7ff'} opacity={0.58} cornerRadius={12} />
      <Line points={[element.width / 2, bodyTop + 8, element.width / 2, bodyTop + bodyHeight * 0.72]} stroke={active ? '#bffff2' : '#7b8990'} strokeWidth={4} />
      <Line points={[element.width / 2 - 38, bodyTop + bodyHeight * 0.58, element.width / 2 + 38, bodyTop + bodyHeight * 0.75]} stroke={active ? '#bffff2' : '#7b8990'} strokeWidth={5} lineCap="round" />
      <Ellipse x={element.width / 2} y={bodyTop + bodyHeight} radiusX={element.width * 0.34} radiusY={element.height * 0.065} fill="#61717a" stroke="#aebbc0" strokeWidth={2} />
    </>
  );
}

function SiloFilter({ element, active, variant, value }: { element: HmiElement; active: boolean; variant: 'silo' | 'filter'; value: number }) {
  const bodyY = element.height * 0.13;
  const bodyH = element.height * 0.62;
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={14} fontStyle="bold" ellipsis />
      <Ellipse x={element.width / 2} y={bodyY} radiusX={element.width * 0.34} radiusY={element.height * 0.065} fill="#d6dde0" stroke="#aebbc0" strokeWidth={2} />
      <Rect x={element.width * 0.16} y={bodyY} width={element.width * 0.68} height={bodyH} fillLinearGradientStartPoint={{ x: 0, y: 0 }} fillLinearGradientEndPoint={{ x: element.width * 0.68, y: 0 }} fillLinearGradientColorStops={[0, '#3e4c54', 0.18, '#d9e0e3', 0.52, '#6d7b83', 0.82, '#d3dadd', 1, '#344149']} stroke="#aebbc0" strokeWidth={2.2} cornerRadius={variant === 'filter' ? 22 : 12} />
      {variant === 'filter' && Array.from({ length: 5 }).map((_, index) => (
        <Line key={index} points={[element.width * 0.24, bodyY + 36 + index * 22, element.width * 0.76, bodyY + 36 + index * 22]} stroke={active ? '#74e4ec' : '#84939a'} strokeWidth={2} opacity={0.7} />
      ))}
      {variant === 'silo' && <Line points={[element.width * 0.16, bodyY + bodyH, element.width / 2, element.height * 0.9, element.width * 0.84, bodyY + bodyH]} closed fill="#65737b" stroke="#aebbc0" strokeWidth={2} />}
      <Text text={variant === 'silo' ? `${Math.round(value)} %` : active ? 'ONLINE' : 'READY'} fill={active ? '#74e4ec' : '#dce8ef'} y={bodyY + bodyH * 0.45} width={element.width} align="center" fontSize={18} fontStyle="bold" />
      <Line points={[element.width * 0.24, element.height * 0.92, element.width * 0.24, element.height * 0.98]} stroke="#8f9da5" strokeWidth={4} />
      <Line points={[element.width * 0.76, element.height * 0.92, element.width * 0.76, element.height * 0.98]} stroke="#8f9da5" strokeWidth={4} />
    </>
  );
}

function SeparatorUnit({ element, active, value }: { element: HmiElement; active: boolean; value: number }) {
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={14} fontStyle="bold" ellipsis />
      <Line points={[0, element.height * 0.55, element.width * 0.15, element.height * 0.55]} stroke="#aebbc0" strokeWidth={12} lineCap="round" />
      <Line points={[element.width * 0.85, element.height * 0.55, element.width, element.height * 0.55]} stroke="#aebbc0" strokeWidth={12} lineCap="round" />
      <Rect x={element.width * 0.14} y={element.height * 0.27} width={element.width * 0.72} height={element.height * 0.48} fillLinearGradientStartPoint={{ x: 0, y: 0 }} fillLinearGradientEndPoint={{ x: element.width * 0.72, y: 0 }} fillLinearGradientColorStops={[0, '#3f4d55', 0.22, '#d4dbde', 0.5, '#677780', 0.8, '#d7dee1', 1, '#33414a']} stroke="#aebbc0" strokeWidth={2.4} cornerRadius={40} />
      <Rect x={element.width * 0.18} y={element.height * 0.54} width={element.width * 0.64} height={element.height * 0.16} fill="#5fa7ff" opacity={0.38 + Math.min(0.25, value / 400)} cornerRadius={20} />
      <Circle x={element.width * 0.42} y={element.height * 0.51} radius={5} fill={active ? '#74e4ec' : '#71818a'} />
      <Circle x={element.width * 0.57} y={element.height * 0.47} radius={4} fill={active ? '#74e4ec' : '#71818a'} />
    </>
  );
}


