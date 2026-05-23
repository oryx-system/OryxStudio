import type { DriverConnection } from '../../shared/types';
import type { Driver } from './driver';
import { ModbusDriver } from './modbusDriver';
import { SimulatedDriver } from './simulatedDriver';
import { XgtTcpDriver } from './xgtDriver';

export function createDriver(connection: DriverConnection): Driver {
  if (connection.type === 'simulated') return new SimulatedDriver(connection);
  if (connection.type === 'xgt-tcp') return new XgtTcpDriver(connection);
  if (connection.type === 'modbus-tcp' || connection.type === 'modbus-rtu') return new ModbusDriver(connection);
  throw new Error(`Unsupported driver type: ${connection.type}`);
}
