import { REQUEST_TIMEOUT_MS } from '../config/authConfig.js';
import { ApiError } from '../utils/authErrors.js';


export function createApiClient({
  baseUrl = '/api',
  fetchImpl = (...args) => fetch(...args),
  csrfHeaders = () => ({
    'X-CSRF-Protection': '1'
  }),
  timeoutMs = REQUEST_TIMEOUT_MS,
} = {}) {

  const root = baseUrl.replace(/\/+$/, '');

  async function request(path, {
    method = 'GET',
    body,
    cache = 'no-store'
  } = {}) {

    const verb = method.toUpperCase();

    if (!path.startsWith('/') || path.startsWith('//')) throw new ApiError('INVALID_RESPONSE');

    const headers = { Accept: 'application/json' };

    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const controller = new AbortController();
    let timedOut = false;
    let timer;

    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
        reject(new ApiError('REQUEST_TIMEOUT'));
      }, timeoutMs);
    });

    const task = async () => {

      if (!['GET', 'HEAD', 'OPTIONS'].includes(verb)) {

        if (typeof csrfHeaders !== 'function') throw new ApiError('CSRF_NOT_CONFIGURED');

        Object.assign(headers, await csrfHeaders({ 
          method: verb, path, signal: controller.signal 
        }));

        if (controller.signal.aborted) throw new ApiError('REQUEST_TIMEOUT');
      }

      const response = await fetchImpl(`${root}${path}`, {
        method: verb,
        credentials: 'same-origin',
        headers,
        signal: controller.signal,
        cache,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });

      let payload;

      try { payload = await response.json(); }
      catch { throw new ApiError(response.status === 401 ? 'UNAUTHORIZED' : 'INVALID_RESPONSE', response.status); }

      if (!response.ok) {
        const error = payload?.error;
        throw new ApiError(
          typeof error?.code === 'string' ? error.code :
          (response.status === 401 ? 'UNAUTHORIZED' : 'INVALID_RESPONSE'), response.status, error?.details);
      }

      if (payload?.success !== true || !payload.data || typeof payload.data !== 'object' || Array.isArray(payload.data)) {
        throw new ApiError('INVALID_RESPONSE', response.status);
      }

      return payload.data;
    };
    
    try { return await Promise.race([task(), deadline]); }
    catch (error) {
      if (timedOut) throw new ApiError('REQUEST_TIMEOUT');
      if (error instanceof ApiError) throw error;
      throw new ApiError('NETWORK_ERROR');
    } 
    finally { clearTimeout(timer); }
  }

  return { request };
}
