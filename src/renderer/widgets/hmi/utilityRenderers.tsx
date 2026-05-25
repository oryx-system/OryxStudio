import { Circle, Ellipse, Line, Rect, Text } from 'react-konva';
import type { HmiElement } from '../../../shared/types';
import { CaptionText } from './caption';

export function renderUtilityElement(element: HmiElement, active: boolean) {
  if (element.kind === 'heatExchanger') return <HeatExchanger element={element} active={active} />;
  if (element.kind === 'boiler' || element.kind === 'chiller' || element.kind === 'coolingTower') return <UtilityUnit element={element} active={active} variant={element.kind} />;
  return undefined;
}
function HeatExchanger({ element, active }: { element: HmiElement; active: boolean }) {
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={14} fontStyle="bold" ellipsis />
      <Rect x={element.width * 0.1} y={element.height * 0.34} width={element.width * 0.8} height={element.height * 0.42} fillLinearGradientStartPoint={{ x: 0, y: 0 }} fillLinearGradientEndPoint={{ x: element.width * 0.8, y: 0 }} fillLinearGradientColorStops={[0, '#37454e', 0.16, '#d9e0e3', 0.5, '#687780', 0.84, '#d9e0e3', 1, '#34424a']} stroke="#aebbc0" strokeWidth={2.4} cornerRadius={28} />
      {[0.22, 0.36, 0.5, 0.64, 0.78].map((x) => (
        <Line key={x} points={[element.width * x, element.height * 0.39, element.width * x, element.height * 0.71]} stroke={active ? '#7bdcff' : '#7f8d95'} strokeWidth={3} opacity={0.8} />
      ))}
      <Line points={[0, element.height * 0.48, element.width * 0.1, element.height * 0.48]} stroke="#aebbc0" strokeWidth={10} lineCap="round" />
      <Line points={[element.width * 0.9, element.height * 0.62, element.width, element.height * 0.62]} stroke="#aebbc0" strokeWidth={10} lineCap="round" />
      <Text text={active ? 'HEAT TRANSFER' : 'STANDBY'} y={element.height * 0.79} width={element.width} align="center" fill={active ? '#74e4ec' : '#91a6b5'} fontSize={12} />
    </>
  );
}

function UtilityUnit({ element, active, variant }: { element: HmiElement; active: boolean; variant: 'boiler' | 'chiller' | 'coolingTower' }) {
  const hot = variant === 'boiler';
  const tower = variant === 'coolingTower';
  const accent = hot ? '#ffb86b' : '#68d8ff';
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={14} fontStyle="bold" ellipsis />
      {tower ? (
        <>
          <Line points={[element.width * 0.25, element.height * 0.88, element.width * 0.38, element.height * 0.18, element.width * 0.62, element.height * 0.18, element.width * 0.75, element.height * 0.88]} closed fill="#46555e" stroke="#b9c6ca" strokeWidth={2.3} />
          <Ellipse x={element.width / 2} y={element.height * 0.18} radiusX={element.width * 0.2} radiusY={element.height * 0.045} fill="#d5dcdf" stroke="#9eabb2" />
          {[0.34, 0.44, 0.54, 0.64].map((x) => <Line key={x} points={[element.width * x, element.height * 0.28, element.width * x, element.height * 0.76]} stroke={active ? '#8fe8ff' : '#71818a'} strokeWidth={2} />)}
        </>
      ) : (
        <>
          <Rect x={element.width * 0.12} y={element.height * 0.2} width={element.width * 0.76} height={element.height * 0.62} fill="#3e4d55" stroke="#b9c6ca" strokeWidth={2.4} cornerRadius={18} />
          <Rect x={element.width * 0.17} y={element.height * 0.28} width={element.width * 0.66} height={element.height * 0.2} fillLinearGradientStartPoint={{ x: 0, y: 0 }} fillLinearGradientEndPoint={{ x: element.width * 0.66, y: 0 }} fillLinearGradientColorStops={[0, '#26333b', 0.28, '#d9e0e3', 0.62, '#687780', 1, '#303d45']} cornerRadius={9} />
          <Circle x={element.width * 0.72} y={element.height * 0.62} radius={element.height * 0.08} fill={active ? accent : '#65737b'} shadowColor={accent} shadowBlur={active ? 14 : 0} />
          <Text text={hot ? 'STEAM' : 'CHILL'} y={element.height * 0.56} width={element.width * 0.5} x={element.width * 0.18} fill={active ? accent : '#91a6b5'} fontSize={15} fontStyle="bold" />
        </>
      )}
    </>
  );
}


