// Set this value through the native build's environment/configuration before release.
// Device credentials are provisioned separately by the authenticated enrollment API.
export const API_BASE_URL: string = '';

export function assertApiConfigured(): string {
  const endpoint = String(API_BASE_URL);
  if (endpoint.length === 0 || !endpoint.startsWith('https://')) {
    throw new Error('VIGIL API endpoint has not been configured for this build.');
  }
  return endpoint;
}
