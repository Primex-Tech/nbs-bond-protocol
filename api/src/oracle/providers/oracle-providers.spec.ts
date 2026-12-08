import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { VerraProvider } from './verra.provider';
import { SatelliteProvider } from './satellite.provider';
import { BlueCarbonProvider } from './blue-carbon.provider';

describe('HTTP Oracle Providers', () => {
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };

  afterEach(() => {
    global.fetch = originalFetch;
    process.env = { ...originalEnv };
    jest.restoreAllMocks();
  });

  it('VerraProvider throws ServiceUnavailableException when VERRA_REGISTRY_URL is unset', async () => {
    delete process.env.VERRA_REGISTRY_URL;
    const provider = new VerraProvider();
    await expect(provider.fetchMeasurement('proj-1')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('SatelliteProvider fetches and normalizes measurement JSON', async () => {
    process.env.SATELLITE_API_URL = 'https://sat.example.com/v1';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        projectId: 'proj-1',
        periodStart: '2026-01-01T00:00:00Z',
        periodEnd: '2026-03-31T00:00:00Z',
        carbonSequesteredKg: 42500,
        confidence: 0.91,
        evidenceHashes: ['QmRealHash1'],
      }),
    }) as any;

    const provider = new SatelliteProvider();
    const res = await provider.fetchMeasurement('proj-1');
    expect(res.carbonSequesteredKg).toBe(42500);
    expect(res.confidence).toBe(0.91);
    expect(res.evidenceHashes).toEqual(['QmRealHash1']);
    expect(global.fetch).toHaveBeenCalledWith(
      'https://sat.example.com/v1/projects/proj-1/ndvi/latest',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('BlueCarbonProvider throws BadGatewayException on upstream HTTP error', async () => {
    process.env.BLUE_CARBON_API_URL = 'https://bc.example.com/v1';
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
      statusText: 'Service Unavailable',
    }) as any;

    const provider = new BlueCarbonProvider();
    await expect(provider.fetchMeasurement('proj-1')).rejects.toThrow(
      BadGatewayException,
    );
  });
});
