import { Group, Layer, Rect, Stage } from 'react-konva';
import type { ElementKind, HmiElement, VectorSymbolDefinition } from '../../../shared/types';
import { useStudioStore } from '../../store';
import { themeDefinitions } from '../../theme';
import { renderElement } from './renderElement';

interface Props {
  symbol?: VectorSymbolDefinition;
  kind?: ElementKind;
  label?: string;
  width?: number;
  height?: number;
}

export function VectorSymbolThumbnail({ symbol, kind, label, width = 96, height = 64 }: Props) {
  const theme = useStudioStore((state) => state.theme);
  const tokens = themeDefinitions[theme].tokens;
  const element = thumbnailElement(symbol, kind, label);
  const scale = Math.min((width - 14) / element.width, (height - 14) / element.height);
  const offsetX = (width - element.width * scale) / 2;
  const offsetY = (height - element.height * scale) / 2;

  return (
    <div className="vector-symbol-thumb" title={symbol?.preview.notes ?? '내장 벡터 심볼'}>
      <Stage width={width} height={height}>
        <Layer listening={false}>
          <Rect width={width} height={height} fill={tokens.thumbnailBg} stroke={tokens.border} cornerRadius={6} />
          <Group x={offsetX} y={offsetY} scaleX={scale} scaleY={scale}>
            {renderElement(element, true, 62, undefined, undefined, [])}
          </Group>
        </Layer>
      </Stage>
    </div>
  );
}

function thumbnailElement(symbol?: VectorSymbolDefinition, kind?: ElementKind, label?: string): HmiElement {
  const elementKind = symbol?.elementKind ?? kind ?? 'shape';
  return {
    id: `thumb-${symbol?.id ?? elementKind}`,
    kind: elementKind,
    x: 0,
    y: 0,
    width: symbol?.defaultWidth ?? 180,
    height: symbol?.defaultHeight ?? 120,
    label: label ?? symbol?.label ?? String(elementKind),
    color: symbol?.preview.accentColor,
    tagName: 'THUMBNAIL',
    bindings: { valueTag: 'THUMBNAIL', stateTag: 'THUMBNAIL' },
    rules: []
  };
}
