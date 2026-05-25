import { Arc, Circle, Ellipse, Line, Rect, Text } from 'react-konva';
import type { HmiElement } from '../../../shared/types';
import { CaptionText } from './caption';

export function renderLogisticsElectricalElement(element: HmiElement, active: boolean, numeric: number) {
  if (element.kind === 'conveyor') return <Conveyor element={element} active={active} />;
  if (element.kind === 'robotArm') return <RobotArm element={element} active={active} />;
  if (element.kind === 'plcRack' || element.kind === 'controlPanel') return <ElectricalCabinet element={element} active={active} rack={element.kind === 'plcRack'} />;
  if (element.kind === 'sensor') return <SensorUnit element={element} active={active} />;
  if (element.kind === 'actuator') return <ActuatorUnit element={element} active={active} />;
  if (element.kind === 'flowMeter') return <FlowMeter element={element} active={active} numeric={numeric} />;
  return undefined;
}
function Conveyor({ element, active }: { element: HmiElement; active: boolean }) {
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={14} fontStyle="bold" ellipsis />
      <Line points={[element.width * 0.06, element.height * 0.54, element.width * 0.94, element.height * 0.54]} stroke="#8f9da5" strokeWidth={element.height * 0.22} lineCap="round" />
      <Line points={[element.width * 0.08, element.height * 0.48, element.width * 0.92, element.height * 0.48]} stroke="#d4dbde" strokeWidth={3} opacity={0.62} />
      {Array.from({ length: 8 }).map((_, index) => (
        <Circle key={index} x={element.width * (0.12 + index * 0.11)} y={element.height * 0.54} radius={element.height * 0.075} fill={active ? '#74e4ec' : '#46555e'} stroke="#c0cbd0" strokeWidth={1.5} />
      ))}
      <Line points={[element.width * 0.16, element.height * 0.68, element.width * 0.1, element.height * 0.92]} stroke="#6f7e86" strokeWidth={4} />
      <Line points={[element.width * 0.84, element.height * 0.68, element.width * 0.9, element.height * 0.92]} stroke="#6f7e86" strokeWidth={4} />
    </>
  );
}

function RobotArm({ element, active }: { element: HmiElement; active: boolean }) {
  const accent = active ? '#74e4ec' : '#8a98a0';
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={14} fontStyle="bold" ellipsis />
      <Ellipse x={element.width * 0.35} y={element.height * 0.82} radiusX={element.width * 0.24} radiusY={element.height * 0.06} fill="#65737b" stroke="#c0cbd0" strokeWidth={2} />
      <Circle x={element.width * 0.35} y={element.height * 0.68} radius={element.height * 0.095} fill="#4f5e66" stroke="#c0cbd0" strokeWidth={2} />
      <Line points={[element.width * 0.35, element.height * 0.65, element.width * 0.48, element.height * 0.42]} stroke="#8f9da5" strokeWidth={element.height * 0.12} lineCap="round" />
      <Circle x={element.width * 0.5} y={element.height * 0.39} radius={element.height * 0.075} fill={accent} stroke="#d0d7da" strokeWidth={2} />
      <Line points={[element.width * 0.53, element.height * 0.38, element.width * 0.75, element.height * 0.32]} stroke="#8f9da5" strokeWidth={element.height * 0.09} lineCap="round" />
      <Line points={[element.width * 0.76, element.height * 0.32, element.width * 0.88, element.height * 0.43]} stroke="#b9c6ca" strokeWidth={5} lineCap="round" />
      <Line points={[element.width * 0.88, element.height * 0.43, element.width * 0.93, element.height * 0.37]} stroke="#b9c6ca" strokeWidth={3} />
      <Line points={[element.width * 0.88, element.height * 0.43, element.width * 0.94, element.height * 0.49]} stroke="#b9c6ca" strokeWidth={3} />
    </>
  );
}

function ElectricalCabinet({ element, active, rack }: { element: HmiElement; active: boolean; rack: boolean }) {
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={14} fontStyle="bold" ellipsis />
      <Rect x={element.width * 0.14} y={element.height * 0.14} width={element.width * 0.72} height={element.height * 0.74} fill="#1d2c36" stroke="#536673" strokeWidth={2.2} cornerRadius={8} shadowColor="#000" shadowOpacity={0.35} shadowBlur={12} />
      <Rect x={element.width * 0.19} y={element.height * 0.2} width={element.width * 0.62} height={element.height * 0.62} fillLinearGradientStartPoint={{ x: 0, y: 0 }} fillLinearGradientEndPoint={{ x: element.width * 0.62, y: 0 }} fillLinearGradientColorStops={[0, '#2b3a43', 0.55, '#3f4f58', 1, '#1c2932']} stroke="#6b7c86" cornerRadius={4} />
      {Array.from({ length: rack ? 5 : 3 }).map((_, index) => (
        <Rect key={index} x={element.width * 0.24} y={element.height * (0.25 + index * 0.11)} width={element.width * 0.52} height={element.height * 0.065} fill="#2f4350" stroke="#71818a" cornerRadius={3} />
      ))}
      {[0, 1, 2].map((index) => <Circle key={index} x={element.width * (0.3 + index * 0.12)} y={element.height * 0.74} radius={5} fill={active && index === 0 ? '#69d391' : '#63737c'} />)}
    </>
  );
}

function SensorUnit({ element, active }: { element: HmiElement; active: boolean }) {
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={13} fontStyle="bold" ellipsis />
      <Line points={[element.width / 2, element.height * 0.16, element.width / 2, element.height * 0.52]} stroke="#aebbc0" strokeWidth={5} />
      <Circle x={element.width / 2} y={element.height * 0.62} radius={element.height * 0.18} fill={active ? '#69d391' : '#3f4f58'} stroke="#d0d7da" strokeWidth={2.2} shadowColor={active ? '#69d391' : '#000'} shadowBlur={active ? 14 : 6} />
      <Text text="PV" fill="#f5f8fb" y={element.height * 0.57} width={element.width} align="center" fontSize={14} fontStyle="bold" />
    </>
  );
}

function ActuatorUnit({ element, active }: { element: HmiElement; active: boolean }) {
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={13} fontStyle="bold" ellipsis />
      <Rect x={element.width * 0.08} y={element.height * 0.42} width={element.width * 0.64} height={element.height * 0.25} fillLinearGradientStartPoint={{ x: 0, y: 0 }} fillLinearGradientEndPoint={{ x: element.width * 0.64, y: 0 }} fillLinearGradientColorStops={[0, '#35434b', 0.22, '#d4dbde', 0.56, '#6c7b83', 1, '#303d45']} stroke="#b9c6ca" strokeWidth={2} cornerRadius={12} />
      <Line points={[element.width * 0.7, element.height * 0.545, element.width * 0.96, element.height * 0.545]} stroke={active ? '#69d391' : '#8f9da5'} strokeWidth={8} lineCap="round" />
      <Circle x={element.width * 0.2} y={element.height * 0.545} radius={element.height * 0.08} fill={active ? '#69d391' : '#586872'} />
    </>
  );
}

function FlowMeter({ element, active, numeric }: { element: HmiElement; active: boolean; numeric: number }) {
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={13} fontStyle="bold" ellipsis />
      <Line points={[0, element.height * 0.58, element.width, element.height * 0.58]} stroke="#aebbc0" strokeWidth={10} lineCap="round" />
      <Circle x={element.width / 2} y={element.height * 0.58} radius={element.height * 0.22} fill="#1d2c36" stroke="#d0d7da" strokeWidth={2.2} />
      <Arc x={element.width / 2} y={element.height * 0.58} innerRadius={element.height * 0.14} outerRadius={element.height * 0.17} angle={Math.min(270, Math.max(20, numeric * 2))} rotation={135} fill={active ? '#74e4ec' : '#71818a'} />
      <Text text={active ? 'FLOW' : 'METER'} y={element.height * 0.51} width={element.width} align="center" fill="#f5f8fb" fontSize={12} fontStyle="bold" />
    </>
  );
}



