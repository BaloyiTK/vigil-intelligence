export const API_BASE_URL = (process.env.VIGIL_API_BASE_URL ?? '').replace(/\/$/, '');

export function assertApiConfigured(): string {
  if (!API_BASE_URL || !API_BASE_URL.startsWith('https://')) {
    throw new Error('Configure VIGIL_API_BASE_URL with your HTTPS API endpoint.');
  }
  return API_BASE_URL;
}
