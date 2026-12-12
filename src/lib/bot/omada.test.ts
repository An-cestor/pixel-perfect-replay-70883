import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  accountAccessToken,
  clearOmadaTokenCache,
  createVoucherGroup,
  isOmadaConfigured,
  listOrganizations,
  onlineOrganization,
  organizationApiUrl,
  unwrapOmadaResult,
  voucherGroupInputSchema,
  voucherUsagePercent,
  type OmadaOrganization,
} from './omada.server';

const organization: OmadaOrganization = {
  orgName: 'Dot Connector',
  online: true,
  deviceId: 'DEVICE-1',
  omadacId: 'OMADA-1',
  orgVersion: '6.4.0.x',
  deviceType: 'SMB.OMADA.HARDWARECONTROLLER',
  serverHost: 'https://euw1-omada-northbound.tplinkcloud.com',
};

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

const tokenBody = { errorCode: 0, msg: 'OK', result: { accessToken: 'a1-AT-TEST', tokenType: 'bearer', expiresIn: 7200 } };

describe('Omada credential guard', () => {
  const original = { id: process.env['OMADA_CLIENT_ID'], secret: process.env['OMADA_CLIENT_SECRET'] };

  afterEach(() => {
    if (original.id === undefined) delete process.env['OMADA_CLIENT_ID'];
    else process.env['OMADA_CLIENT_ID'] = original.id;
    if (original.secret === undefined) delete process.env['OMADA_CLIENT_SECRET'];
    else process.env['OMADA_CLIENT_SECRET'] = original.secret;
    clearOmadaTokenCache();
    vi.unstubAllGlobals();
  });

  it('reports the controller as unavailable without credentials and never calls it', async () => {
    delete process.env['OMADA_CLIENT_ID'];
    delete process.env['OMADA_CLIENT_SECRET'];
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(isOmadaConfigured()).toBe(false);
    await expect(accountAccessToken()).rejects.toThrow('Omada controller access is not configured');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requests an account access token once and reuses it until it nearly expires', async () => {
    process.env['OMADA_CLIENT_ID'] = 'client-1';
    process.env['OMADA_CLIENT_SECRET'] = 'secret-1';
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(tokenBody));
    vi.stubGlobal('fetch', fetchMock);

    expect(await accountAccessToken(1_000)).toBe('a1-AT-TEST');
    expect(await accountAccessToken(2_000)).toBe('a1-AT-TEST');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const call = fetchMock.mock.calls[0];
    expect(call?.[0]).toBe('https://euw1-omada-northbound.tplinkcloud.com/authorize/account/token?type=get_tokens');
    const init = call?.[1] as RequestInit;
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ client_id: 'client-1', client_secret: 'secret-1' }));
  });

  it('asks for a new token once the cached one is close to expiring', async () => {
    process.env['OMADA_CLIENT_ID'] = 'client-1';
    process.env['OMADA_CLIENT_SECRET'] = 'secret-1';
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(tokenBody));
    vi.stubGlobal('fetch', fetchMock);

    await accountAccessToken(1_000);
    await accountAccessToken(1_000 + 7200 * 1000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('Omada response envelope', () => {
  it('returns the result of a successful response', () => {
    expect(unwrapOmadaResult({ errorCode: 0, msg: 'OK', result: { id: 'x' } }, 'test')).toEqual({ id: 'x' });
  });

  it('rejects a controller error before any data is used', () => {
    expect(() => unwrapOmadaResult({ errorCode: -7131, msg: 'Controller ID not exist.' }, 'access token'))
      .toThrow('Omada rejected access token: Controller ID not exist.');
  });

  it('rejects a response that is not the documented envelope', () => {
    expect(() => unwrapOmadaResult({ status: 'success' }, 'test')).toThrow();
  });
});

describe('Omada organization selection', () => {
  it('reads organizations with the documented token header', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(tokenBody))
      .mockResolvedValueOnce(jsonResponse({ errorCode: 0, msg: 'OK', result: { data: [organization] } }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await listOrganizations()).toEqual([organization]);
    const orgCall = fetchMock.mock.calls[1];
    expect(orgCall?.[0]).toBe('https://euw1-omada-northbound.tplinkcloud.com/v1/organizations?page=1&pageSize=100');
    const headers = (orgCall?.[1] as RequestInit).headers as Record<string, string>;
    expect(headers['Authorization']).toBe('AccessToken=a1-AT-TEST');
  });

  it('picks the first online organization', () => {
    expect(onlineOrganization([{ ...organization, online: false }, organization]).orgName).toBe('Dot Connector');
  });

  it('refuses to continue when no organization is online', () => {
    expect(() => onlineOrganization([{ ...organization, online: false }])).toThrow('No online Omada organization is available');
  });

  it('builds the documented cloud access URL', () => {
    expect(organizationApiUrl(organization, '/openapi/v1/OMADA-1/sites'))
      .toBe('https://euw1-omada-northbound.tplinkcloud.com/v1/cloudaccess/DEVICE-1/openapi/v1/OMADA-1/sites');
  });
});

describe('Omada voucher group request rules', () => {
  const valid = {
    name: '25GB',
    amount: 1,
    codeLength: 8,
    codeForm: [0, 1] as const,
    limitType: 2 as const,
    durationType: 0 as const,
    duration: 43200,
    timingType: 0 as const,
    rateLimit: { mode: 0 as const, customRateLimit: { downLimitEnable: false, upLimitEnable: false } },
    trafficLimitEnable: true,
    trafficLimit: 25600,
    trafficLimitFrequency: 0 as const,
    unitPrice: 3000,
    currency: 'NGN',
    applyToAllPortals: true,
  };

  it('accepts the documented package shape', () => {
    expect(voucherGroupInputSchema.parse(valid).name).toBe('25GB');
  });

  it('requires a limit count when usage or online users are limited', () => {
    expect(() => voucherGroupInputSchema.parse({ ...valid, limitType: 1 })).toThrow('limitNum is required');
    expect(voucherGroupInputSchema.parse({ ...valid, limitType: 1, limitNum: 2 }).limitNum).toBe(2);
  });

  it('requires a traffic amount when the traffic limit is enabled', () => {
    const { trafficLimit: _trafficLimit, ...withoutTrafficLimit } = valid;
    expect(() => voucherGroupInputSchema.parse(withoutTrafficLimit)).toThrow('trafficLimit is required');
  });

  it('requires the rate limit settings that match the chosen mode', () => {
    expect(() => voucherGroupInputSchema.parse({ ...valid, rateLimit: { mode: 0 } })).toThrow('customRateLimit is required');
    expect(() => voucherGroupInputSchema.parse({ ...valid, rateLimit: { mode: 1 } })).toThrow('rateLimitProfileId is required');
  });

  it('rejects voucher codes outside the documented length', () => {
    expect(() => voucherGroupInputSchema.parse({ ...valid, codeLength: 5 })).toThrow();
    expect(() => voucherGroupInputSchema.parse({ ...valid, codeLength: 11 })).toThrow();
  });

  it('creates the group through the cloud access path and returns its id', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(tokenBody))
      .mockResolvedValueOnce(jsonResponse({ errorCode: 0, msg: 'OK', result: { id: 'GROUP-1' } }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await createVoucherGroup(organization, 'SITE-1', valid)).toBe('GROUP-1');
    const call = fetchMock.mock.calls[1];
    expect(call?.[0]).toBe('https://euw1-omada-northbound.tplinkcloud.com/v1/cloudaccess/DEVICE-1/openapi/v1/OMADA-1/sites/SITE-1/hotspot/voucher-groups');
    const init = call?.[1] as RequestInit;
    expect(init.method).toBe('POST');
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body['name']).toBe('25GB');
    expect(body['trafficLimit']).toBe(25600);
    expect('limitNum' in body).toBe(false);
  });
});

describe('Omada voucher usage', () => {
  it('computes usage from the controller traffic figures', () => {
    expect(voucherUsagePercent({ id: 'v', code: 'c', trafficLimitEnable: true, trafficLimit: 100, trafficUsed: 80 })).toBe(80);
  });

  it('reports no data when the voucher has no traffic limit', () => {
    expect(voucherUsagePercent({ id: 'v', code: 'c', trafficLimitEnable: false })).toBeNull();
    expect(voucherUsagePercent({ id: 'v', code: 'c', trafficLimitEnable: true, trafficLimit: 0 })).toBeNull();
  });

  it('never reports more than the whole allowance', () => {
    expect(voucherUsagePercent({ id: 'v', code: 'c', trafficLimitEnable: true, trafficLimit: 100, trafficUsed: 250 })).toBe(100);
  });
});
