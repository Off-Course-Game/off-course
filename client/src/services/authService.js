import { AUTH_ENDPOINTS } from '../config/authConfig.js';
import { ApiError } from '../utils/authErrors.js';
import { normalizeCredentials } from '../utils/authValidation.js';

export function toUserProfile(user) {
  if (
    typeof user?.id !== 'string' || !user.id ||
    typeof user.username !== 'string' || !user.username ||
    typeof user.email !== 'string' || !user.email ||
    typeof user.characterName !== 'string' ||
    typeof user.tutorialCompleted !== 'boolean'
  ) {
    throw new ApiError('INVALID_RESPONSE');
  }

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    characterName: user.characterName,
    tutorialCompleted: user.tutorialCompleted
  };
}

export function createAuthService(api) {

  async function authenticate(mode, values) {
    const data = await api.request(AUTH_ENDPOINTS[mode], {
      method: 'POST', body: normalizeCredentials(values, mode),
    });
    
    return toUserProfile(data.user);
  }

  return {
    register: values => authenticate('register', values),
    login: values => authenticate('login', values),
    me: async () => toUserProfile((await api.request(AUTH_ENDPOINTS.me)).user),
    logout: async () => { await api.request(AUTH_ENDPOINTS.logout, { method: 'POST' }); },
    request: api.request,
  };

}
