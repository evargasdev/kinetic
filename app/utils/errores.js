import i18n from '../i18n';

// Código de Supabase (Auth o PostgREST) -> texto de i18n.
// Se usa el código y no el mensaje: los mensajes vienen en inglés y pueden cambiar.
const POR_CODIGO = {
  invalid_credentials: 'err_credentials',
  email_not_confirmed: 'err_email_not_confirmed',
  user_banned: 'account_suspended_msg',
  email_exists: 'email_taken_msg',
  user_already_exists: 'email_taken_msg',
  email_address_invalid: 'invalid_email_msg',
  signup_disabled: 'err_signup_disabled',
  weak_password: 'err_weak_password',
  same_password: 'err_same_password',
  over_request_rate_limit: 'err_rate_limit',
  over_email_send_rate_limit: 'err_email_rate_limit',
  otp_expired: 'err_link_expired',
  flow_state_expired: 'err_link_expired',
  flow_state_not_found: 'err_link_expired',
  bad_jwt: 'err_session',
  invalid_jwt: 'err_session',
  session_expired: 'err_session',
  session_not_found: 'err_session',
  refresh_token_not_found: 'err_session',
  refresh_token_already_used: 'err_session',
  request_timeout: 'err_network',
  PGRST301: 'err_session', // JWT caducado o no válido
  42501: 'err_forbidden', // sin permiso (RLS)
  23514: 'err_invalid_data', // no cumple una regla de la tabla
};
// Storage
const POR_ESTADO_ARCHIVO = { 413: 'photo_size_error', 415: 'photo_type_error' };
const POR_ESTADO = { 401: 'err_session', 403: 'err_forbidden', 429: 'err_rate_limit' };

const SIN_RED = /network request failed|failed to fetch|fetch failed|timed out/i;

// Error propio de la app, con un texto ya traducible
export const errorApp = (clave) => Object.assign(new Error(clave), { clave });

const claveDe = (error) => {
  if (error?.clave) return error.clave;
  if (POR_CODIGO[error?.code]) return POR_CODIGO[error.code];
  if (error?.name === 'AuthSessionMissingError') return 'err_session';
  if (POR_ESTADO_ARCHIVO[error?.statusCode]) return POR_ESTADO_ARCHIVO[error.statusCode];
  const sinRespuesta = error?.name === 'FunctionsFetchError' || (error?.name === 'AuthRetryableFetchError' && !error.status);
  if (sinRespuesta || SIN_RED.test(error?.message)) return 'err_network';
  return POR_ESTADO[error?.status ?? error?.statusCode];
};

// Texto para mostrar al usuario, en el idioma de la app
export const mensajeDeError = (error) => {
  const clave = claveDe(error);
  if (clave) return i18n.t(clave);

  // Desconocido: se registra completo y se muestra solo su código, para poder diagnosticarlo
  console.error("Error sin traducir:", error);
  const referencia = error?.code || error?.status || error?.statusCode;
  return i18n.t('err_unknown') + (referencia ? ` (${referencia})` : '');
};
