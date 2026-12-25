import { Injectable } from '@nestjs/common';
import { OracleProviderAdapter, MeasurementData } from './provider.interface';
import { fetchOracleMeasurement } from './http-oracle.util';

@Injectable()
export class SatelliteProvider implements OracleProviderAdapter {
  readonly name = 'SatelliteProcessor';
  readonly methodology = 'REMOTE-SENSING';

  async fetchMeasurement(projectId: string): Promise<MeasurementData> {
    return fetchOracleMeasurement(projectId, {
      providerName: this.name,
      baseUrlEnv: 'SATELLITE_API_URL',
      apiKeyEnv: 'SATELLITE_API_KEY',
      path: '/projects/:projectId/ndvi/latest',
    });
  }
}
