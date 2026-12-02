export const ENV = {
  API_BASE_URL:
    import.meta.env?.VITE_API_BASE_URL?.trim() || 'http://localhost:5000/api/v1',
  REQUEST_TIMEOUT_MS: 15000,
};
