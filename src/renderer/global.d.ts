import type { OryxApi } from '../shared/types';

declare global {
  interface Window {
    oryx: OryxApi;
  }
}

export {};
