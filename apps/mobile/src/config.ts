import { VigilAgent } from './native/VigilAgent';

/** The API endpoint is injected into Android BuildConfig at build time. */
export async function getApiBaseUrl(): Promise<string> {
  const configured = (await VigilAgent.getApiBaseUrl()).trim().replace(/\/$/, '');
  let parsed: URL;
  try {
    parsed = new URL(configured);
  } catch {
    throw new Error('VIGIL API endpoint has not been configured for this build.');
  }
  if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password) {
    throw new Error('VIGIL API endpoint must be a valid HTTPS URL.');
  }
  return configured;
}
