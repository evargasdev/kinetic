/* eslint-env jest */
// Con la librería real de Supabase y sin red: comprueba la configuración de los clientes
process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://prueba.supabase.co';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'publica';

let pedidos;
let clientes;
beforeEach(() => {
  pedidos = [];
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  global.fetch = jest.fn(async (url, { body }) => {
    pedidos.push({ url: String(url), body: JSON.parse(body ?? '{}') });
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  });
  jest.isolateModules(() => { clientes = jest.requireActual('../../app/supabaseClient'); });
});
afterEach(() => { clientes.supabase.auth.stopAutoRefresh(); jest.restoreAllMocks(); });

test('un código que este teléfono no pidió se rechaza sin llegar al servidor', async () => {
  const { error } = await clientes.supabase.auth.exchangeCodeForSession('ajeno');
  expect(error.name).toBe('AuthPKCECodeVerifierMissingError');
  expect(pedidos).toEqual([]);
});

test('crear la cuenta y reenviar el correo ligan el enlace a este teléfono', async () => {
  await clientes.supabase.auth.signUp({ email: 'a@b.c', password: 'secreta1' });
  await clientes.supabase.auth.resend({ type: 'signup', email: 'a@b.c' });
  expect(pedidos).toHaveLength(2);
  for (const { body } of pedidos) expect(body.code_challenge).toBeTruthy();
});

test('el enlace de contraseña olvidada sirve en otro teléfono (lo usa el panel)', async () => {
  await clientes.recuperacion.auth.resetPasswordForEmail('a@b.c');
  expect(pedidos[0].url).toContain('/recover');
  expect(pedidos[0].body.code_challenge ?? null).toBeNull();
});
