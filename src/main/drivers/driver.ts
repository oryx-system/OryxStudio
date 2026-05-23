import type { DriverConnection, DriverDiagnostic, DriverHealth, DriverReadResult, DriverStatus, StudioTag } from '../../shared/types';

export interface Driver {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  read(tag: StudioTag): Promise<DriverReadResult>;
  write(tag: StudioTag, value: number | string): Promise<DriverReadResult>;
  status(): DriverStatus;
  health(): DriverHealth;
  diagnostics(): DriverDiagnostic[];
}

export abstract class BaseDriver implements Driver {
  protected driverStatus: DriverStatus = 'stopped';
  protected reconnectCount = 0;
  protected lastScanAt?: number;
  protected lastGoodScanAt?: number;
  protected lastError?: string;
  protected latencyMs?: number;
  protected staleTags = new Set<string>();
  protected messages: DriverDiagnostic[] = [];

  constructor(protected readonly connection: DriverConnection) {}

  abstract connect(): Promise<void>;
  abstract disconnect(): Promise<void>;
  abstract read(tag: StudioTag): Promise<DriverReadResult>;
  abstract write(tag: StudioTag, value: number | string): Promise<DriverReadResult>;

  status(): DriverStatus {
    return this.driverStatus;
  }

  health(): DriverHealth {
    return {
      connectionId: this.connection.id,
      status: this.driverStatus,
      lastScanAt: this.lastScanAt,
      lastGoodScanAt: this.lastGoodScanAt,
      lastError: this.lastError,
      reconnectCount: this.reconnectCount,
      staleTags: [...this.staleTags],
      latencyMs: this.latencyMs
    };
  }

  diagnostics(): DriverDiagnostic[] {
    return this.messages.slice(-100);
  }

  protected log(status: DriverStatus, message: string): void {
    this.messages.push({ connectionId: this.connection.id, status, message, timestamp: Date.now() });
  }

  protected markReadSuccess(tagName: string, startedAt: number): void {
    const now = Date.now();
    this.lastScanAt = now;
    this.lastGoodScanAt = now;
    this.latencyMs = now - startedAt;
    this.lastError = undefined;
    this.staleTags.delete(tagName);
    if (this.driverStatus !== 'running') this.driverStatus = 'running';
  }

  protected markReadFailure(tagName: string, startedAt: number, error: unknown): string {
    const now = Date.now();
    const message = error instanceof Error ? error.message : String(error);
    this.lastScanAt = now;
    this.latencyMs = now - startedAt;
    this.lastError = message;
    this.staleTags.add(tagName);
    this.driverStatus = 'error';
    return message;
  }
}
