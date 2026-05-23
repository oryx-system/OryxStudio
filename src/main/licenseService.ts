import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { app, dialog } from 'electron';
import { canonicalize } from '../shared/part11';
import type { LicenseInfo, LicenseVerificationResult } from '../shared/types';

export class LicenseService {
  private currentLicense?: LicenseInfo;

  current(): LicenseInfo | undefined {
    return this.currentLicense;
  }

  verifyCurrent(): LicenseVerificationResult {
    return this.verify(this.currentLicense);
  }

  async loadFromDialog(): Promise<LicenseInfo | undefined> {
    const result = await dialog.showOpenDialog({ filters: [{ name: 'Oryx License', extensions: ['oryxlic', 'json'] }], properties: ['openFile'] });
    if (result.canceled || !result.filePaths[0]) return undefined;
    const license = JSON.parse(await fs.readFile(result.filePaths[0], 'utf8')) as LicenseInfo;
    this.validate(license);
    await fs.copyFile(result.filePaths[0], path.join(app.getPath('userData'), 'license.oryxlic'));
    this.currentLicense = license;
    return license;
  }

  async loadInstalled(): Promise<LicenseInfo | undefined> {
    try {
      const license = JSON.parse(await fs.readFile(path.join(app.getPath('userData'), 'license.oryxlic'), 'utf8')) as LicenseInfo;
      this.validate(license);
      this.currentLicense = license;
      return license;
    } catch {
      return undefined;
    }
  }

  validate(license: LicenseInfo): void {
    if (!license.customer || !license.product || !Array.isArray(license.features)) throw new Error('Invalid Oryx license file.');
    if (license.expiresAt && license.expiresAt < Date.now()) throw new Error('Oryx license has expired.');
    const verification = this.verify(license);
    if (!verification.valid) throw new Error(verification.message);
    if (process.env.ORYX_REQUIRE_SIGNED_LICENSE === '1' && !verification.signed) throw new Error('Signed Oryx license is required.');
  }

  private verify(license?: LicenseInfo): LicenseVerificationResult {
    const machineId = currentMachineId();
    if (!license) {
      return {
        valid: false,
        machineMatched: true,
        features: [],
        machineId,
        signed: false,
        message: 'No Oryx license is installed.'
      };
    }
    const machineMatched = !license.machineId || license.machineId === machineId;
    const expired = Boolean(license.expiresAt && license.expiresAt < Date.now());
    const signed = Boolean(license.signature);
    const signatureValid = !signed || verifySignature(license);
    const valid = Boolean(license.customer && license.product && Array.isArray(license.features) && machineMatched && !expired && signatureValid);
    return {
      valid,
      customer: license.customer,
      product: license.product,
      edition: license.edition,
      expiresAt: license.expiresAt,
      machineMatched,
      features: license.features ?? [],
      machineId,
      signed,
      message: valid
        ? signed
          ? 'Signed Oryx license verified.'
          : 'Unsigned pilot license accepted. Require a signed license before general release.'
        : expired
          ? 'Oryx license has expired.'
          : !machineMatched
            ? 'Oryx license is bound to a different machine.'
            : !signatureValid
              ? 'Oryx license signature verification failed.'
              : 'Invalid Oryx license file.'
    };
  }
}

function currentMachineId(): string {
  const fingerprint = [os.hostname(), process.env.COMPUTERNAME, process.env.PROCESSOR_IDENTIFIER, process.env.USERDOMAIN].filter(Boolean).join('|');
  return crypto.createHash('sha256').update(fingerprint || os.hostname()).digest('hex');
}

function verifySignature(license: LicenseInfo): boolean {
  if (!license.signature) return true;
  const publicKey = loadPublicKey();
  if (!publicKey) return false;
  const { signature, signatureAlgorithm, ...payload } = license;
  if (signatureAlgorithm && signatureAlgorithm !== 'rsa-sha256') return false;
  return crypto.verify('sha256', Buffer.from(canonicalize(payload)), publicKey, Buffer.from(signature, 'base64'));
}

function loadPublicKey(): string | undefined {
  if (process.env.ORYX_LICENSE_PUBLIC_KEY) return process.env.ORYX_LICENSE_PUBLIC_KEY.replace(/\\n/g, '\n');
  try {
    return require('node:fs').readFileSync(path.join(process.cwd(), 'config', 'license-public.pem'), 'utf8') as string;
  } catch {
    return undefined;
  }
}
