import React from 'react';
import { Text } from 'react-konva';
import type { HmiElement } from '../../../shared/types';
import { elementCaptionText, shouldShowElementCaption } from '../../../shared/hmiDisplay';

type CaptionTextProps = Omit<React.ComponentProps<typeof Text>, 'text'> & {
  element: HmiElement;
};

export function CaptionText({ element, ...props }: CaptionTextProps) {
  if (!shouldShowElementCaption(element)) return null;
  return <Text {...props} text={elementCaptionText(element)} />;
}
