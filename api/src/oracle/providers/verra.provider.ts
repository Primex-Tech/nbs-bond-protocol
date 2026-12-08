import { Injectable } from '@nestjs/common';
import { OracleProviderAdapter, MeasurementData } from './provider.interface';
import { fetchOracleMeasurement } from './http-oracle.util';

@Injectable()
export class VerraProvider implements OracleProviderAdapter {
  readonly name = 'Verra';
  readonly methodology = 'VERRA-VCS';

  async fetchMeasurement(projectId: string): Promise<MeasurementData> {
    return fetchOracleMeasurement(projectId, {
      providerName: this.name,
      baseUrlEnv: 'VERRA_REGISTRY_URL',
      apiKeyEnv: 'VERRA_API_KEY',
      path: '/projects/:projectId/measurements/latest',
    });
  }
}
