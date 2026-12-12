import { z } from 'zod';

const DEFAULT_BASE_URL = 'https://euw1-omada-northbound.tplinkcloud.com';

function baseUrl(): string {
  return process.env['OMADA_BASE_URL'] ?? DEFAULT_BASE_URL;
}

function credentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env['OMADA_CLIENT_ID'];
  const clientSecret = process.env['OMADA_CLIENT_SECRET'];
  if (!clientId || !clientSecret) throw new Error('Omada controller access is not configured');
  return { clientId, clientSecret };
}

export function isOmadaConfigured(): boolean {
  return Boolean(process.env['OMADA_CLIENT_ID'] && process.env['OMADA_CLIENT_SECRET']);
}

const envelopeSchema = z.object({
  errorCode: z.number(),
  msg: z.string().optional(),
  result: z.unknown().optional(),
});

export function unwrapOmadaResult(value: unknown, context: string): unknown {
  const envelope = envelopeSchema.parse(value);
  if (envelope.errorCode !== 0) {
    throw new Error(`Omada rejected ${context}: ${envelope.msg ?? `code ${envelope.errorCode}`}`);
  }
  return envelope.result;
}

async function requestJson(url: string, init: RequestInit, context: string): Promise<unknown> {
  const response = await fetch(url, init);
  if (!response.ok) {
    const text = await response.text();
    console.error(`Omada ${context} failed [${response.status}]: ${text}`);
    throw new Error(`Omada ${context} failed [${response.status}]: ${text}`);
  }
  return response.json();
}

const tokenSchema = z.object({
  accessToken: z.string(),
  tokenType: z.string(),
  expiresIn: z.number(),
  refreshToken: z.string().optional(),
});

type CachedToken = { accessToken: string; expiresAt: number };
let cachedToken: CachedToken | null = null;

export function clearOmadaTokenCache(): void {
  cachedToken = null;
}

export async function accountAccessToken(now: number = Date.now()): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > now + 60_000) return cachedToken.accessToken;
  const { clientId, clientSecret } = credentials();
  const payload = await requestJson(
    `${baseUrl()}/authorize/account/token?type=get_tokens`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: clientId, client_secret: clientSecret }),
    },
    'access token',
  );
  const token = tokenSchema.parse(unwrapOmadaResult(payload, 'access token'));
  cachedToken = { accessToken: token.accessToken, expiresAt: now + token.expiresIn * 1000 };
  return token.accessToken;
}

const organizationSchema = z.object({
  orgName: z.string(),
  online: z.boolean(),
  deviceId: z.string(),
  omadacId: z.string(),
  orgVersion: z.string().optional(),
  deviceType: z.string().optional(),
  serverHost: z.string(),
});
const organizationListSchema = z.object({ data: z.array(organizationSchema).optional() });

export type OmadaOrganization = z.infer<typeof organizationSchema>;

export async function listOrganizations(): Promise<OmadaOrganization[]> {
  const accessToken = await accountAccessToken();
  const payload = await requestJson(
    `${baseUrl()}/v1/organizations?page=1&pageSize=100`,
    { method: 'GET', headers: { 'Content-Type': 'application/json', Authorization: `AccessToken=${accessToken}` } },
    'organization list',
  );
  const result = organizationListSchema.parse(unwrapOmadaResult(payload, 'organization list'));
  return result.data ?? [];
}

export function onlineOrganization(organizations: OmadaOrganization[]): OmadaOrganization {
  for (const organization of organizations) {
    if (organization.online) return organization;
  }
  throw new Error('No online Omada organization is available');
}

export function organizationApiUrl(organization: OmadaOrganization, path: string): string {
  return `${organization.serverHost}/v1/cloudaccess/${organization.deviceId}${path}`;
}

function organizationHeaders(accessToken: string): Record<string, string> {
  return { 'Content-Type': 'application/json', Authorization: `AccessToken=${accessToken}` };
}

async function organizationRequest(
  organization: OmadaOrganization,
  path: string,
  context: string,
  init: RequestInit,
): Promise<unknown> {
  const accessToken = await accountAccessToken();
  const payload = await requestJson(organizationApiUrl(organization, path), init, context);
  return unwrapOmadaResult(payload, context);
}

const siteSchema = z.object({ siteId: z.string(), name: z.string() });
const siteListSchema = z.object({ data: z.array(siteSchema).optional() });
export type OmadaSite = z.infer<typeof siteSchema>;

export async function listSites(organization: OmadaOrganization): Promise<OmadaSite[]> {
  const path = `/openapi/v1/${organization.omadacId}/sites?pageSize=100&page=1`;
  const result = siteListSchema.parse(
    await organizationRequest(organization, path, 'site list', { method: 'GET', headers: organizationHeaders(await accountAccessToken()) }),
  );
  return result.data ?? [];
}

const voucherGroupSchema = z.object({
  id: z.string(),
  name: z.string(),
  limitType: z.number().optional(),
  limitNum: z.number().optional(),
  durationType: z.number().optional(),
  duration: z.number().optional(),
  timingType: z.number().optional(),
  trafficLimitEnable: z.boolean().optional(),
  trafficLimit: z.number().optional(),
  trafficLimitFrequency: z.number().optional(),
  validityType: z.number().optional(),
  expirationTime: z.number().optional(),
  effectiveTime: z.number().optional(),
});
const voucherGroupListSchema = z.object({ data: z.array(voucherGroupSchema).optional() });
export type OmadaVoucherGroup = z.infer<typeof voucherGroupSchema>;

export async function listVoucherGroups(organization: OmadaOrganization, siteId: string): Promise<OmadaVoucherGroup[]> {
  const path = `/openapi/v1/${organization.omadacId}/sites/${siteId}/hotspot/voucher-groups?pageSize=100&page=1`;
  const result = voucherGroupListSchema.parse(
    await organizationRequest(organization, path, 'voucher group list', { method: 'GET', headers: organizationHeaders(await accountAccessToken()) }),
  );
  return result.data ?? [];
}

const rateLimitSchema = z.object({
  mode: z.union([z.literal(0), z.literal(1)]),
  rateLimitProfileId: z.string().optional(),
  customRateLimit: z
    .object({
      downLimitEnable: z.boolean(),
      downLimit: z.number().int().min(0).max(10485760).optional(),
      upLimitEnable: z.boolean(),
      upLimit: z.number().int().min(0).max(10485760).optional(),
    })
    .optional(),
});

export const voucherGroupInputSchema = z
  .object({
    name: z.string().min(1).max(32),
    amount: z.number().int().min(1).max(5000),
    codeLength: z.number().int().min(6).max(10),
    codeForm: z.array(z.union([z.literal(0), z.literal(1)])).min(1).max(2).refine(
      (values) => new Set(values).size === values.length,
      'codeForm must not repeat a character type',
    ),
    limitType: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    limitNum: z.number().int().min(1).max(999).optional(),
    durationType: z.union([z.literal(0), z.literal(1)]),
    duration: z.number().int().min(1).max(14400000),
    timingType: z.union([z.literal(0), z.literal(1)]),
    rateLimit: rateLimitSchema,
    trafficLimitEnable: z.boolean(),
    trafficLimit: z.number().int().min(1).max(10485760).optional(),
    trafficLimitFrequency: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]).optional(),
    unitPrice: z.number().int().min(1).max(999999999).optional(),
    currency: z.string().optional(),
    applyToAllPortals: z.boolean(),
    portals: z.array(z.string()).optional(),
    validityType: z.union([z.literal(0), z.literal(1), z.literal(2)]).optional(),
    expirationTime: z.number().int().optional(),
    effectiveTime: z.number().int().optional(),
    logout: z.boolean().optional(),
    description: z.string().optional(),
    printComments: z.string().optional(),
  })
  .superRefine((input, context) => {
    if ((input.limitType === 0 || input.limitType === 1) && input.limitNum === undefined) {
      context.addIssue({ code: 'custom', message: 'limitNum is required when the voucher usage is limited' });
    }
    if (input.trafficLimitEnable && input.trafficLimit === undefined) {
      context.addIssue({ code: 'custom', message: 'trafficLimit is required when the traffic limit is enabled' });
    }
    if (input.rateLimit.mode === 0 && input.rateLimit.customRateLimit === undefined) {
      context.addIssue({ code: 'custom', message: 'customRateLimit is required when the rate limit mode is custom' });
    }
    if (input.rateLimit.mode === 1 && input.rateLimit.rateLimitProfileId === undefined) {
      context.addIssue({ code: 'custom', message: 'rateLimitProfileId is required when the rate limit mode is profile' });
    }
    if (input.validityType === 1 && (input.effectiveTime === undefined || input.expirationTime === undefined)) {
      context.addIssue({ code: 'custom', message: 'effectiveTime and expirationTime are required for a fixed validity window' });
    }
  });

export type VoucherGroupInput = z.infer<typeof voucherGroupInputSchema>;

function withoutUndefined(input: object): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) body[key] = value;
  }
  return body;
}

const createdIdSchema = z.object({ id: z.string() });

export async function createVoucherGroup(
  organization: OmadaOrganization,
  siteId: string,
  input: VoucherGroupInput,
): Promise<string> {
  const group = voucherGroupInputSchema.parse(input);
  const path = `/openapi/v1/${organization.omadacId}/sites/${siteId}/hotspot/voucher-groups`;
  const result = createdIdSchema.parse(
    await organizationRequest(organization, path, 'voucher group creation', {
      method: 'POST',
      headers: organizationHeaders(await accountAccessToken()),
      body: JSON.stringify(withoutUndefined(group)),
    }),
  );
  return result.id;
}

const voucherBriefSchema = z.object({
  id: z.string(),
  code: z.string(),
  limitType: z.number().optional(),
  limitNum: z.number().optional(),
  durationType: z.number().optional(),
  duration: z.number().optional(),
});
const voucherBriefListSchema = z.array(voucherBriefSchema);
export type OmadaVoucherBrief = z.infer<typeof voucherBriefSchema>;

export async function unusedVouchers(
  organization: OmadaOrganization,
  siteId: string,
  groupId: string,
): Promise<OmadaVoucherBrief[]> {
  const path = `/openapi/v1/${organization.omadacId}/sites/${siteId}/hotspot/voucher-groups/${groupId}/print-unused`;
  return voucherBriefListSchema.parse(
    await organizationRequest(organization, path, 'unused vouchers', {
      method: 'GET',
      headers: organizationHeaders(await accountAccessToken()),
    }),
  );
}

const voucherDetailSchema = z.object({
  id: z.string(),
  code: z.string(),
  limitType: z.number().optional(),
  limitNum: z.number().optional(),
  used: z.number().optional(),
  durationType: z.number().optional(),
  duration: z.number().optional(),
  timingType: z.number().optional(),
  expirationTime: z.number().optional(),
  effectiveTime: z.number().optional(),
  trafficLimitEnable: z.boolean().optional(),
  trafficLimit: z.number().optional(),
  trafficLimitFrequency: z.number().optional(),
  trafficLeft: z.boolean().optional(),
  startTime: z.number().optional(),
  endTime: z.number().optional(),
  valid: z.boolean().optional(),
  trafficUsed: z.number().optional(),
  validity: z.string().optional(),
});
export type OmadaVoucherDetail = z.infer<typeof voucherDetailSchema>;

export async function voucherDetail(
  organization: OmadaOrganization,
  siteId: string,
  voucherId: string,
): Promise<OmadaVoucherDetail> {
  const path = `/openapi/v1/${organization.omadacId}/sites/${siteId}/hotspot/vouchers/${voucherId}`;
  return voucherDetailSchema.parse(
    await organizationRequest(organization, path, 'voucher detail', {
      method: 'GET',
      headers: organizationHeaders(await accountAccessToken()),
    }),
  );
}

export function voucherUsagePercent(voucher: OmadaVoucherDetail): number | null {
  if (!voucher.trafficLimitEnable) return null;
  const limit = voucher.trafficLimit ?? 0;
  if (limit <= 0) return null;
  const used = voucher.trafficUsed ?? 0;
  return Math.min(100, (used / limit) * 100);
}
