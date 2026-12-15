export function isUncertainOutcome(error) {
  return [
    'NETWORK_ERROR',
    'REQUEST_TIMEOUT',
    'INVALID_RESPONSE'
  ].includes(error?.code) || error?.status >= 500;
}