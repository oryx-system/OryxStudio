import { Circle, Ellipse, Group, Line, Rect, Text } from 'react-konva';
import type { HmiElement } from '../../../shared/types';
import { CaptionText } from './caption';

export function renderRotatingElement(element: HmiElement, active: boolean) {
  if (element.kind === 'centrifugalPump') return <CentrifugalPump element={element} active={active} />;
  if (element.kind === 'verticalPump') return <VerticalPump element={element} active={active} />;
  if (element.kind === 'compressor' || element.kind === 'blower') return <Compressor element={element} active={active} blower={element.kind === 'blower'} />;
  if (element.kind === 'fan') return <FanUnit element={element} active={active} />;
  return undefined;
}
function CentrifugalPump({ element, active }: { element: HmiElement; active: boolean }) {
  const accent = active ? '#5fe3bd' : '#7d8b92';
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={14} fontStyle="bold" ellipsis />
      <Line points={[0, element.height * 0.55, element.width * 0.18, element.height * 0.55]} stroke="#aebbc0" strokeWidth={Math.max(10, element.height * 0.07)} lineCap="round" />
      <Line points={[element.width * 0.83, element.height * 0.55, element.width, element.height * 0.55]} stroke="#aebbc0" strokeWidth={Math.max(10, element.height * 0.07)} lineCap="round" />
      <Ellipse x={element.width * 0.37} y={element.height * 0.55} radiusX={element.width * 0.23} radiusY={element.height * 0.28} fill="#596871" stroke="#d0d7da" strokeWidth={2.2} shadowColor="#000" shadowOpacity={0.35} shadowBlur={12} />
      <Ellipse x={element.width * 0.37} y={element.height * 0.55} radiusX={element.width * 0.17} radiusY={element.height * 0.21} fillLinearGradientStartPoint={{ x: -50, y: -40 }} fillLinearGradientEndPoint={{ x: 65, y: 50 }} fillLinearGradientColorStops={[0, '#dfe6e8', 0.25, '#73838b', 0.58, '#2d3941', 1, '#aab6bc']} opacity={0.95} />
      <Circle x={element.width * 0.37} y={element.height * 0.55} radius={element.height * 0.055} fill={accent} shadowColor={accent} shadowBlur={active ? 14 : 0} />
      <Rect x={element.width * 0.54} y={element.height * 0.34} width={element.width * 0.3} height={element.height * 0.36} fill="#52616a" stroke="#c3cbd0" strokeWidth={2} cornerRadius={8} />
      {Array.from({ length: 6 }).map((_, index) => (
        <Line key={index} points={[element.width * (0.58 + index * 0.04), element.height * 0.38, element.width * (0.58 + index * 0.04), element.height * 0.66]} stroke={active ? '#8bead4' : '#7a8991'} strokeWidth={2.5} />
      ))}
      <Rect x={element.width * 0.25} y={element.height * 0.78} width={element.width * 0.55} height={element.height * 0.08} fill="#65727b" stroke="#aebbc0" cornerRadius={2} />
    </>
  );
}

function VerticalPump({ element, active }: { element: HmiElement; active: boolean }) {
  const accent = active ? '#69d391' : '#6e7d86';
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={14} fontStyle="bold" ellipsis />
      <Rect x={element.width * 0.36} y={element.height * 0.12} width={element.width * 0.28} height={element.height * 0.54} fillLinearGradientStartPoint={{ x: 0, y: 0 }} fillLinearGradientEndPoint={{ x: element.width * 0.28, y: 0 }} fillLinearGradientColorStops={[0, '#3c4a52', 0.25, '#ccd4d7', 0.55, '#697981', 1, '#2e3b43']} stroke="#aab6bc" strokeWidth={2} cornerRadius={9} />
      {Array.from({ length: 5 }).map((_, index) => (
        <Line key={index} points={[element.width * 0.38, element.height * (0.19 + index * 0.08), element.width * 0.62, element.height * (0.19 + index * 0.08)]} stroke={accent} strokeWidth={2} opacity={0.75} />
      ))}
      <Ellipse x={element.width / 2} y={element.height * 0.69} radiusX={element.width * 0.32} radiusY={element.height * 0.11} fill="#6d7b83" stroke="#d0d7da" strokeWidth={2} />
      <Line points={[element.width * 0.5, element.height * 0.7, element.width * 0.5, element.height * 0.9]} stroke="#8f9da5" strokeWidth={element.width * 0.09} lineCap="round" />
      <Rect x={element.width * 0.22} y={element.height * 0.88} width={element.width * 0.56} height={element.height * 0.07} fill="#596871" stroke="#aebbc0" cornerRadius={2} />
    </>
  );
}

function Compressor({ element, active, blower }: { element: HmiElement; active: boolean; blower: boolean }) {
  const accent = active ? '#69d391' : '#7d8b92';
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={14} fontStyle="bold" ellipsis />
      <Rect x={element.width * 0.1} y={element.height * 0.52} width={element.width * 0.8} height={element.height * 0.1} fill="#707d84" stroke="#aebbc0" cornerRadius={4} />
      <Ellipse x={element.width * 0.28} y={element.height * 0.5} radiusX={element.width * 0.2} radiusY={element.height * 0.25} fillLinearGradientStartPoint={{ x: -40, y: -30 }} fillLinearGradientEndPoint={{ x: 55, y: 42 }} fillLinearGradientColorStops={[0, '#d6dde0', 0.32, '#687780', 0.72, '#2d3941', 1, '#9eabb2']} stroke="#d0d7da" strokeWidth={2.2} />
      <Ellipse x={element.width * 0.58} y={element.height * 0.5} radiusX={blower ? element.width * 0.19 : element.width * 0.24} radiusY={element.height * 0.22} fill="#4e5d65" stroke="#cbd3d7" strokeWidth={2.2} />
      <Circle x={element.width * 0.28} y={element.height * 0.5} radius={element.height * 0.08} fill={accent} shadowColor={accent} shadowBlur={active ? 16 : 0} />
      <Rect x={element.width * 0.64} y={element.height * 0.34} width={element.width * 0.24} height={element.height * 0.22} fill="#596871" stroke="#b9c6ca" cornerRadius={7} />
      <Line points={[element.width * 0.04, element.height * 0.5, element.width * 0.1, element.height * 0.5]} stroke="#aebbc0" strokeWidth={12} lineCap="round" />
      <Line points={[element.width * 0.88, element.height * 0.5, element.width * 0.98, element.height * 0.5]} stroke="#aebbc0" strokeWidth={12} lineCap="round" />
    </>
  );
}

function FanUnit({ element, active }: { element: HmiElement; active: boolean }) {
  const center = { x: element.width / 2, y: element.height / 2 + 5 };
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={14} fontStyle="bold" ellipsis />
      <Circle x={center.x} y={center.y} radius={Math.min(element.width, element.height) * 0.34} fill="#25323b" stroke="#b9c6ca" strokeWidth={3} shadowColor="#000" shadowOpacity={0.35} shadowBlur={14} />
      {[0, 120, 240].map((angle) => (
        <Group key={angle} x={center.x} y={center.y} rotation={angle + (active ? 18 : 0)}>
          <Line points={[0, 0, element.width * 0.23, -element.height * 0.06, element.width * 0.29, element.height * 0.08, 0, 0]} closed fill={active ? '#89e4cf' : '#8a98a0'} opacity={0.92} />
        </Group>
      ))}
      <Circle x={center.x} y={center.y} radius={element.height * 0.06} fill={active ? '#69d391' : '#5e6d75'} />
    </>
  );
}


