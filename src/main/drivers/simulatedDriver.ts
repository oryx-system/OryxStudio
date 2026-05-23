import { simulateTagValue } from '../../shared/domain';
import type { DriverReadResult, StudioTag } from '../../shared/types';
import { BaseDriver } from './driver';

export class SimulatedDriver extends BaseDriver {
  private phase = 0;
  private values = new Map<string, number | string>();

  async connect(): Promise<void> {
    this.driverStatus = 'running';
    this.log('running', 'Simulated driver connected.');
  }

  async disconnect(): Promise<void> {
    this.driverStatus = 'stopped';
    this.log('stopped', 'Simulated driver disconnected.');
  }

  async read(tag: StudioTag): Promise<DriverReadResult> {
    const startedAt = Date.now();
    this.phase += 0.1;
    const pump = Boolean(this.values.get('PUMP_RUNNING') ?? 1);
    const valve = Boolean(this.values.get('VALVE_OPEN') ?? 1);
    const currentTag = { ...tag, value: this.values.get(tag.name) ?? tag.value };
    const value = simulateTagValue(currentTag, pump, valve, this.phase);
    this.values.set(tag.name, value);
    this.markReadSuccess(tag.name, startedAt);
    return { tagName: tag.name, value, quality: 'good', timestamp: this.lastScanAt! };
  }

  async write(tag: StudioTag, value: number | string): Promise<DriverReadResult> {
    const startedAt = Date.now();
    this.values.set(tag.name, value);
    this.markReadSuccess(tag.name, startedAt);
    return { tagName: tag.name, value, quality: 'good', timestamp: this.lastScanAt! };
  }
}
