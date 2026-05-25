import React from 'react';
import { Arc, Circle, Ellipse, Image as KonvaImage, Line, Rect, Text } from 'react-konva';
import type { HmiElement, StudioResource, StudioTag } from '../../../shared/types';
import { elementCaptionText, shouldShowElementCaption } from '../../../shared/hmiDisplay';
import { resolveElementState } from '../../../shared/objectRules';
import { renderIndustrialElement } from './industrialRenderers';
import { CaptionText } from './caption';
export function renderElement(element: HmiElement, active: boolean, numeric: number, tag?: StudioTag, state?: ReturnType<typeof resolveElementState>, resources: StudioResource[] = []) {
  if (element.kind === 'text' || element.kind === 'string') return <Text text={element.kind === 'string' && tag ? String(tag.value) : elementCaptionText(element)} fill={state?.textColor ?? '#f5f8fb'} fontSize={28} fontStyle="bold" width={element.width} height={element.height} />;
  if (element.kind === 'number' || element.kind === 'input') return <NumberBox element={element} tag={tag} numeric={numeric} state={state} />;
  if (element.kind === 'button' || element.kind === 'switch' || element.kind === 'pageLink') return <ButtonBox element={element} active={active} />;
  if (element.kind === 'image') return <ImageBox element={element} resource={findImageResource(element, resources)} />;
  if (element.kind === 'lamp') return <Lamp element={element} active={active} />;
  if (element.kind === 'tank') return <Tank element={element} value={numeric} />;
  if (element.kind === 'pump' || element.kind === 'motor') return <Pump element={element} active={active} />;
  const industrialElement = renderIndustrialElement(element, active, numeric);
  if (industrialElement) return industrialElement;
  if (element.kind === 'valve') return <Valve element={element} active={active} />;
  if (element.kind === 'gauge') return <Gauge element={element} value={numeric} max={tag?.max ?? 100} />;
  if (element.kind === 'trend') return <MiniPanel element={element} title={elementCaptionText(element)} body="Trend chart" />;
  if (element.kind === 'alarmView') return <MiniPanel element={element} title={elementCaptionText(element)} body="Alarm view" />;
  if (element.kind === 'historyTable') return <MiniPanel element={element} title={elementCaptionText(element)} body="History table" />;
  if (element.kind === 'tagWatch') return <MiniPanel element={element} title={elementCaptionText(element)} body="Tag watch" />;
  if (element.kind === 'slide') return <MiniPanel element={element} title={elementCaptionText(element)} body={`Slide ${state?.slideFrame ?? 0}`} />;
  if (element.kind === 'rotatingIndicator') return <Pump element={element} active />;
  if (element.kind === 'popupWindow') return <MiniPanel element={element} title={elementCaptionText(element)} body="Popup window" />;
  if (element.kind === 'pipe') return (
    <>
      <Line points={[0, element.height / 2, element.width, element.height / 2]} stroke="#9ba8ad" strokeWidth={Math.max(16, element.height / 1.8)} lineCap="round" />
      <Line points={[0, element.height / 2 - 5, element.width, element.height / 2 - 5]} stroke="#d3d7d9" strokeWidth={3} lineCap="round" opacity={0.55} />
      <Line points={[0, element.height / 2 + 7, element.width, element.height / 2 + 7]} stroke="#4a5960" strokeWidth={4} lineCap="round" opacity={0.65} />
    </>
  );
  return <Rect width={element.width} height={element.height} fill={element.color ?? '#263644'} stroke="#587082" cornerRadius={8} />;
}

function ImageBox({ element, resource }: { element: HmiElement; resource?: StudioResource }) {
  const source = resource?.dataUrl ?? element.resourcePath;
  const { image, error } = useImageSource(source);

  if (image) {
    return (
      <>
        <KonvaImage image={image} width={element.width} height={element.height} listening={false} />
        <Rect width={element.width} height={element.height} stroke="#31495a" strokeWidth={1} />
      </>
    );
  }

  return (
    <>
      <Rect width={element.width} height={element.height} fill="#111e28" stroke={error ? '#d85b5b' : '#31495a'} cornerRadius={6} dash={[6, 4]} />
      <Text
        text={error ? '이미지 로드 실패' : resource ? '이미지 로드 중' : '이미지 미지정'}
        fill={error ? '#ff9b9b' : '#8ea2b4'}
        fontSize={Math.min(18, Math.max(12, element.height / 7))}
        align="center"
        verticalAlign="middle"
        width={element.width}
        height={element.height}
      />
    </>
  );
}

function useImageSource(source?: string) {
  const [image, setImage] = React.useState<HTMLImageElement>();
  const [error, setError] = React.useState(false);

  React.useEffect(() => {
    if (!source) {
      setImage(undefined);
      setError(false);
      return;
    }
    const nextImage = new window.Image();
    nextImage.onload = () => {
      setImage(nextImage);
      setError(false);
    };
    nextImage.onerror = () => {
      setImage(undefined);
      setError(true);
    };
    nextImage.src = source;
    return () => {
      nextImage.onload = null;
      nextImage.onerror = null;
    };
  }, [source]);

  return { image, error };
}

function findImageResource(element: HmiElement, resources: StudioResource[]) {
  const imageResources = resources.filter((resource) => resource.type === 'image' || resource.type === 'svg');
  return (
    imageResources.find((resource) => resource.id === element.resourceId) ??
    imageResources.find((resource) => resource.path === element.resourcePath) ??
    imageResources.find((resource) => resource.name === element.label)
  );
}

function NumberBox({ element, tag, numeric, state }: { element: HmiElement; tag?: StudioTag; numeric: number; state?: ReturnType<typeof resolveElementState> }) {
  return (
    <>
      <Rect width={element.width} height={element.height} fill={state?.fillColor ?? '#111e28'} stroke={state?.strokeColor ?? '#31495a'} cornerRadius={5} shadowColor="#000" shadowOpacity={0.25} shadowBlur={8} />
      {shouldShowElementCaption(element) && <Text text={elementCaptionText(element)} fill="#91a6b5" fontSize={13} x={14} y={10} width={element.width - 28} ellipsis />}
      <Text text={`${numeric.toFixed(2)}`} fill={state?.textColor ?? '#74e4ec'} fontSize={Math.min(31, element.height * 0.36)} fontStyle="bold" x={14} y={shouldShowElementCaption(element) ? element.height * 0.38 : element.height * 0.25} width={element.width - 54} />
      <Text text={tag?.unit ?? ''} fill="#b7c7d4" fontSize={12} x={element.width - 48} y={element.height * 0.55} width={36} align="right" />
    </>
  );
}

function ButtonBox({ element, active }: { element: HmiElement; active: boolean }) {
  const base = element.color ?? (active ? '#2f8a56' : '#253646');
  const fontSize = Math.min(17, Math.max(12, element.height * 0.34));
  return (
    <>
      <Rect width={element.width} height={element.height} fill={base} stroke={active ? '#8be07d' : '#4d6677'} cornerRadius={4} shadowColor="#000" shadowOpacity={0.35} shadowBlur={8} />
      <Rect x={3} y={3} width={element.width - 6} height={element.height / 2 - 3} fill="rgba(255,255,255,0.10)" cornerRadius={3} />
      <Text text={shouldShowElementCaption(element) ? elementCaptionText(element) : ''} fill="#f5f8fb" fontSize={fontSize} fontStyle="bold" align="center" verticalAlign="middle" width={element.width} height={element.height} lineHeight={1} />
    </>
  );
}

function Lamp({ element, active }: { element: HmiElement; active: boolean }) {
  return (
    <>
      <Circle x={25} y={element.height / 2} radius={16} fill={active ? '#4ade80' : '#33424d'} shadowColor={active ? '#4ade80' : 'transparent'} shadowBlur={12} />
      <CaptionText element={element} fill="#e8eef4" x={54} y={element.height / 2 - 9} fontSize={16} width={Math.max(0, element.width - 60)} ellipsis />
    </>
  );
}

function Tank({ element, value }: { element: HmiElement; value: number }) {
  const fillHeight = Math.max(0, Math.min(element.height - 46, ((element.height - 46) * value) / 100));
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontStyle="bold" fontSize={16} ellipsis />
      <Rect x={30} y={42} width={element.width - 60} height={element.height - 82} fill="#1b2730" stroke="#a7b5bc" strokeWidth={2.5} cornerRadius={20} shadowColor="#000" shadowOpacity={0.35} shadowBlur={14} />
      <Rect
        x={33}
        y={45}
        width={element.width - 66}
        height={element.height - 88}
        fillLinearGradientStartPoint={{ x: 0, y: 0 }}
        fillLinearGradientEndPoint={{ x: element.width - 66, y: 0 }}
        fillLinearGradientColorStops={[0, '#515b61', 0.18, '#d5dadd', 0.48, '#717c82', 0.75, '#e3e6e7', 1, '#495158']}
        opacity={0.84}
        cornerRadius={18}
      />
      <Rect x={35} y={element.height - 43 - fillHeight} width={element.width - 70} height={fillHeight} fill="#5fa7ff" opacity={0.7} cornerRadius={14} />
      <Ellipse x={element.width / 2} y={45} radiusX={(element.width - 68) / 2} radiusY={17} fill="#d7dcdf" opacity={0.9} stroke="#9aa8af" />
      <Ellipse x={element.width / 2} y={element.height - 43} radiusX={(element.width - 68) / 2} radiusY={17} fill="#58728a" opacity={0.75} stroke="#9aa8af" />
      <Text text={`${value.toFixed(1)} %`} fill="#dcefff" y={element.height / 2 - 5} width={element.width} align="center" fontStyle="bold" fontSize={25} />
    </>
  );
}

function Pump({ element, active }: { element: HmiElement; active: boolean }) {
  return (
    <>
      <CaptionText element={element} fill="#f5f8fb" y={0} width={element.width} align="center" fontSize={14} fontStyle="bold" ellipsis />
      <Rect x={32} y={44} width={element.width - 64} height={element.height - 72} fill={active ? '#3b8677' : '#4b5e66'} stroke="#a7b8be" strokeWidth={2} cornerRadius={12} />
      {Array.from({ length: 7 }).map((_, index) => (
        <Line key={index} points={[48 + index * 12, 49, 48 + index * 12, element.height - 35]} stroke={active ? '#82d8c8' : '#6c8089'} strokeWidth={3} />
      ))}
      <Circle x={31} y={element.height / 2 + 4} radius={25} fill="#91a2a9" stroke="#d0d7da" strokeWidth={2} />
      <Circle x={element.width - 31} y={element.height / 2 + 4} radius={25} fill="#8c999f" stroke="#d0d7da" strokeWidth={2} />
      <Line points={[16, element.height / 2 + 4, 0, element.height / 2 + 4]} stroke="#a7b8be" strokeWidth={12} lineCap="round" />
      <Line points={[element.width, element.height / 2 + 4, element.width - 16, element.height / 2 + 4]} stroke="#a7b8be" strokeWidth={12} lineCap="round" />
      <Rect x={50} y={element.height - 24} width={element.width - 100} height={16} fill="#65727b" stroke="#9ba9b1" cornerRadius={2} />
      <Line points={[element.width / 2 - 22, element.height / 2 + 22, element.width / 2, element.height / 2 - 18, element.width / 2 + 24, element.height / 2 + 18]} closed fill={active ? '#dcfff9' : '#cfd8dc'} opacity={active ? 1 : 0.6} />
    </>
  );
}

function Valve({ element, active }: { element: HmiElement; active: boolean }) {
  return (
    <>
      <Line points={[element.width / 2, 10, element.width / 2, 33]} stroke="#93a3aa" strokeWidth={6} />
      <Ellipse x={element.width / 2} y={26} radiusX={42} radiusY={9} fill={active ? '#69cf63' : '#66737a'} stroke="#b9c6ca" strokeWidth={2} />
      <Line points={[18, 44, element.width - 18, element.height - 24, 18, element.height - 24, element.width - 18, 44]} closed fill={active ? '#5bbf56' : '#424d55'} stroke="#b9c6ca" strokeWidth={3} />
      <Text text={active ? '열림' : '닫힘'} fill="#f5f8fb" y={element.height / 2 - 6} width={element.width} align="center" fontSize={14} fontStyle="bold" />
      <CaptionText element={element} fill="#f5f8fb" y={element.height - 18} width={element.width} align="center" fontSize={13} ellipsis />
    </>
  );
}

function Gauge({ element, value, max }: { element: HmiElement; value: number; max: number }) {
  const angle = Math.max(0, Math.min(180, (value / max) * 180));
  return (
    <>
      <Rect width={element.width} height={element.height} fill="#142532" stroke="#2b4253" cornerRadius={8} />
      <Arc x={element.width / 2} y={element.height - 28} innerRadius={48} outerRadius={58} angle={180} rotation={180} fill="#33424d" />
      <Arc x={element.width / 2} y={element.height - 28} innerRadius={48} outerRadius={58} angle={angle} rotation={180} fill="#35d0ba" />
      <CaptionText element={element} y={12} width={element.width} fill="#f5f8fb" align="center" fontStyle="bold" ellipsis />
      <Text text={value.toFixed(2)} y={element.height - 52} width={element.width} fill="#f5f8fb" align="center" fontSize={22} fontStyle="bold" />
    </>
  );
}

function MiniPanel({ element, title, body }: { element: HmiElement; title: string; body: string }) {
  return (
    <>
      <Rect width={element.width} height={element.height} fill="#142532" stroke="#2b4253" cornerRadius={8} />
      <Text text={title} x={12} y={10} width={element.width - 24} fill="#f5f8fb" fontStyle="bold" />
      <Text text={body} x={12} y={42} width={element.width - 24} fill="#8ea2b4" />
    </>
  );
}



