import { Injectable } from '@nestjs/common';
import { OracleProviderAdapter, MeasurementData } from './provider.interface';
import { fetchOracleMeasurement } from './http-oracle.util';

@Injectable()
export class BlueCarbonProvider implements OracleProviderAdapter {
  readonly name = 'BlueCarbonObservatory';
  readonly methodology = 'BLUE-CARBON';

  async fetchMeasurement(projectId: string): Promise<MeasurementData> {
    return fetchOracleMeasurement(projectId, {
      providerName: this.name,
      baseUrlEnv: 'BLUE_CARBON_API_URL',
      apiKeyEnv: 'BLUE_CARBON_API_KEY',
      path: '/projects/:projectId/surveys/latest',
    });
  }
}
