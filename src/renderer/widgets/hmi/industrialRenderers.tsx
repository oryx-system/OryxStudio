import type { HmiElement } from '../../../shared/types';
import { renderLogisticsElectricalElement } from './logisticsElectricalRenderers';
import { renderRotatingElement } from './rotatingRenderers';
import { renderUtilityElement } from './utilityRenderers';
import { renderVesselElement } from './vesselRenderers';

export function renderIndustrialElement(element: HmiElement, active: boolean, numeric: number) {
  return (
    renderRotatingElement(element, active) ??
    renderVesselElement(element, active, numeric) ??
    renderUtilityElement(element, active) ??
    renderLogisticsElectricalElement(element, active, numeric)
  );
}
