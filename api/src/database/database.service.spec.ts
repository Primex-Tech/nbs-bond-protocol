import { DatabaseService } from './database.service';

describe('DatabaseService', () => {
  const originalUrl = process.env.DATABASE_URL;

  afterEach(() => {
    if (originalUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalUrl;
    }
  });

  it('disables itself cleanly when DATABASE_URL is unset', async () => {
    delete process.env.DATABASE_URL;
    const svc = new DatabaseService();
    expect(svc.isEnabled()).toBe(false);
    expect(await svc.healthCheck()).toBe(false);
    await expect(svc.query('SELECT 1')).rejects.toThrow('DatabaseService is disabled');
    await svc.onModuleDestroy();
  });
});
