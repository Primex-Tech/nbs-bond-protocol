import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { MeasurementData } from './provider.interface';

const DEFAULT_TIMEOUT_MS = 8_000;

export interface OracleHttpConfig {
  providerName: string;
  baseUrlEnv: string;
  apiKeyEnv?: string;
  path: string;
}

export async function fetchOracleMeasurement(
  projectId: string,
  config: OracleHttpConfig,
): Promise<MeasurementData> {
  const baseUrl = (process.env[config.baseUrlEnv] || '').replace(/\/$/, '');
  if (!baseUrl) {
    throw new ServiceUnavailableException(
      `${config.providerName} provider is not configured (${config.baseUrlEnv} is unset)`,
    );
  }

  const timeoutMs = Number(process.env.ORACLE_HTTP_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;
  const url = `${baseUrl}${config.path.replace(':projectId', encodeURIComponent(projectId))}`;
  const headers: Record<string, string> = { Accept: 'application/json' };
  const apiKey = config.apiKeyEnv ? process.env[config.apiKeyEnv] : undefined;
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new BadGatewayException(
      `${config.providerName} request failed: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (!response.ok) {
    throw new BadGatewayException(
      `${config.providerName} returned HTTP ${response.status} ${response.statusText}`,
    );
  }

  const payload = (await response.json()) as Record<string, unknown>;
  const carbon = Number(payload.carbonSequesteredKg ?? payload.carbon_sequestered_kg);
  const confidence = Number(payload.confidence ?? 0.9);
  const periodStartRaw = payload.periodStart ?? payload.period_start;
  const periodEndRaw = payload.periodEnd ?? payload.period_end;
  const hashesRaw = payload.evidenceHashes ?? payload.evidence_hashes;

  if (!Number.isFinite(carbon) || carbon < 0 || !periodStartRaw || !periodEndRaw) {
    throw new BadGatewayException(
      `${config.providerName} returned an invalid measurement payload for project ${projectId}`,
    );
  }

  return {
    projectId: String(payload.projectId ?? projectId),
    periodStart: new Date(String(periodStartRaw)),
    periodEnd: new Date(String(periodEndRaw)),
    carbonSequesteredKg: carbon,
    confidence: Number.isFinite(confidence) ? confidence : 0.9,
    evidenceHashes: Array.isArray(hashesRaw) ? hashesRaw.map(String) : [],
  };
}
