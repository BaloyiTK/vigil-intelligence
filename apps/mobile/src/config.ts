// Set this value through the native build's environment/configuration before release.
// Device credentials are provisioned separately by the authenticated enrollment API.
export const API_BASE_URL = '';

export function assertApiConfigured(): string {
  if (!API_BASE_URL || !API_BASE_URL.startsWith('https://')) {
    throw new Error('VIGIL API endpoint has not been configured for this build.');
  }
  return API_BASE_URL;
}
