// Permisos de la base en un Postgres en memoria (PGlite). No se conecta a Supabase.
import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');
const MIGRACIONES = '../../supabase/migrations/';
// Necesita PostGIS y pg_cron, que PGlite no trae
const SIN_PROBAR = '20261223140000_extensiones_y_gimnasios.sql';
const ANA = '00000000-0000-0000-0000-00000000000a';
const BETO = '00000000-0000-0000-0000-00000000000b';
const SIN_PERMISO = { code: '42501' };
const REGLA = { code: '23514' };

let db;

before(async () => {
  db = new PGlite();
  await db.exec(leer('./base.sql'));
  const archivos = readdirSync(new URL(MIGRACIONES, import.meta.url)).filter((f) => f.endsWith('.sql') && f !== SIN_PROBAR).sort();
  for (const archivo of archivos) await db.exec(leer(MIGRACIONES + archivo));
});
after(() => db.close());

beforeEach(() => db.exec(`
  TRUNCATE public.registro_progreso, public.rutinas, public.usuarios, auth.users, storage.objects CASCADE;
  INSERT INTO auth.users VALUES ('${ANA}', 'ana@x.mx'), ('${BETO}', 'beto@x.mx');
  INSERT INTO public.registro_progreso (usuario_id, nombre_ejercicio, peso_kg, repeticiones, series)
    VALUES ('${ANA}', 'squat', 50, 10, 3), ('${BETO}', 'squat', 50, 10, 3);
`));

// Ejecuta como lo haría la API; devuelve las filas afectadas
const como = (rol, uid, sql) => db.transaction(async (tx) => {
  await tx.query("SELECT set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: uid, role: rol })]);
  await tx.exec(`SET LOCAL ROLE ${rol}`);
  return (await tx.query(sql)).rows;
});
const ana = (sql) => como('authenticated', ANA, sql);
const suspenderAna = () => como('service_role', null, `UPDATE public.usuarios SET activo = false WHERE usuario_id = '${ANA}' RETURNING id`);

test('al crear una cuenta se crea su perfil', async () => {
  const { rows } = await db.query(`SELECT email, nivel_experiencia AS nivel, rol, activo FROM public.usuarios WHERE usuario_id = '${ANA}'`);
  assert.deepEqual(rows, [{ email: 'ana@x.mx', nivel: 'Principiante', rol: 'user', activo: true }]);
});

test('nadie puede cambiar su rol ni su estado', async () => {
  await assert.rejects(ana("UPDATE public.usuarios SET rol = 'admin'"), SIN_PERMISO);
  await assert.rejects(ana('UPDATE public.usuarios SET activo = true'), SIN_PERMISO);
  await assert.rejects(ana('DELETE FROM public.usuarios'), SIN_PERMISO);
  await assert.rejects(ana(`INSERT INTO public.usuarios (usuario_id, rol) VALUES ('${ANA}', 'admin')`), SIN_PERMISO);
});

test('sin sesión no se accede a los perfiles', async () => {
  await assert.rejects(como('anon', null, 'SELECT * FROM public.usuarios'), SIN_PERMISO);
});

test('el panel (service_role) sí cambia rol y estado', async () => {
  const filas = await como('service_role', null, `UPDATE public.usuarios SET rol = 'tester', activo = false WHERE usuario_id = '${ANA}' RETURNING rol`);
  assert.deepEqual(filas, [{ rol: 'tester' }]);
});

test('cada usuario edita solo su perfil', async () => {
  const filas = await ana("UPDATE public.usuarios SET nombre = 'X', foto_url = 'f', push_token = 't' RETURNING usuario_id");
  assert.deepEqual(filas, [{ usuario_id: ANA }]);
});

test('la base acepta todos los objetivos y niveles que ofrece la app', async () => {
  const pantalla = leer('../../app/tabs/account/ScreenEditProfile.js');
  const opciones = (prefijo) => [...pantalla.matchAll(new RegExp(`id: "([^"]+)", labelKey: "${prefijo}`, 'g'))].map((m) => m[1]);
  const objetivos = opciones('obj_');
  const niveles = opciones('level_');
  assert.equal(objetivos.length, 4);
  assert.equal(niveles.length, 3);
  for (const o of objetivos) assert.equal((await ana(`UPDATE public.usuarios SET objetivo = '${o}' RETURNING id`)).length, 1, o);
  for (const n of niveles) assert.equal((await ana(`UPDATE public.usuarios SET nivel_experiencia = '${n}' RETURNING id`)).length, 1, n);
});

test('peso 0 permitido, negativo no', async () => {
  const insertar = (peso) => ana(`INSERT INTO public.registro_progreso (usuario_id, nombre_ejercicio, peso_kg, repeticiones) VALUES ('${ANA}', 'pull-up', ${peso}, 5) RETURNING id`);
  assert.equal((await insertar(0)).length, 1);
  await assert.rejects(insertar(-1), REGLA);
});

test('editar y borrar entrenamientos afecta solo a los propios', async () => {
  const editadas = await ana('UPDATE public.registro_progreso SET peso_kg = 60, repeticiones = 5, series = 2, pr_calculado_1rm = 70 RETURNING usuario_id, volumen_total::int AS volumen');
  assert.deepEqual(editadas, [{ usuario_id: ANA, volumen: 600 }]);
  await assert.rejects(ana(`UPDATE public.registro_progreso SET usuario_id = '${BETO}'`), SIN_PERMISO);
  assert.equal((await ana('DELETE FROM public.registro_progreso RETURNING id')).length, 1);
  const quedan = await como('service_role', null, 'SELECT usuario_id FROM public.registro_progreso');
  assert.deepEqual(quedan, [{ usuario_id: BETO }]);
});

test('una cuenta suspendida solo puede leer su perfil', async () => {
  assert.equal((await suspenderAna()).length, 1);
  assert.deepEqual(await ana('SELECT activo FROM public.usuarios'), [{ activo: false }]);
  assert.equal((await ana("UPDATE public.usuarios SET nombre = 'X' RETURNING id")).length, 0);
  assert.equal((await ana('SELECT id FROM public.registro_progreso')).length, 0);
  assert.equal((await ana('DELETE FROM public.registro_progreso RETURNING id')).length, 0);
  await assert.rejects(ana(`INSERT INTO public.registro_progreso (usuario_id, peso_kg, repeticiones) VALUES ('${ANA}', 1, 1)`), SIN_PERMISO);
});

const subir = (carpeta, bucket = 'avatars') => `INSERT INTO storage.objects (bucket_id, name) VALUES ('${bucket}', '${carpeta}/foto.jpg')`;

test('una cuenta activa gestiona los avatares de su carpeta, y solo esos', async () => {
  await ana(subir(ANA));
  await assert.rejects(ana(subir(BETO)), SIN_PERMISO);
  await assert.rejects(como('anon', null, subir(ANA)), SIN_PERMISO);
  assert.equal((await ana('SELECT id FROM storage.objects')).length, 1);
  assert.equal((await ana(`UPDATE storage.objects SET name = '${ANA}/b.jpg' RETURNING id`)).length, 1);
  assert.equal((await ana('DELETE FROM storage.objects RETURNING id')).length, 1);
});

test('una cuenta suspendida no puede tocar los avatares', async () => {
  await ana(subir(ANA));
  await suspenderAna();
  await assert.rejects(ana(subir(ANA)), SIN_PERMISO);
  assert.equal((await ana(`UPDATE storage.objects SET name = '${ANA}/b.jpg' RETURNING id`)).length, 0);
  assert.equal((await ana('DELETE FROM storage.objects RETURNING id')).length, 0);
  await ana(subir(ANA, 'otro'));
  // El resto de cuentas y el panel siguen igual
  await como('authenticated', BETO, subir(BETO));
  assert.equal((await como('service_role', null, "DELETE FROM storage.objects WHERE bucket_id = 'avatars' RETURNING id")).length, 2);
});

test('eliminar una cuenta borra su perfil y sus entrenamientos, y nada más', async () => {
  await db.exec(`DELETE FROM auth.users WHERE id = '${ANA}'`);
  for (const tabla of ['usuarios', 'registro_progreso']) {
    assert.deepEqual((await db.query(`SELECT usuario_id FROM public.${tabla}`)).rows, [{ usuario_id: BETO }], tabla);
  }
});

test('no se pueden guardar entrenamientos de una cuenta que no existe', async () => {
  await assert.rejects(
    db.exec("INSERT INTO public.registro_progreso (usuario_id, peso_kg, repeticiones) VALUES ('00000000-0000-0000-0000-00000000000c', 1, 1)"),
    { code: '23503' },
  );
});

test('ligar los entrenamientos a las cuentas no borra los huérfanos que ya había', async () => {
  const nombre = 'registro_progreso_usuario_id_fkey';
  const migracion = readdirSync(new URL(MIGRACIONES, import.meta.url)).find((f) => f.endsWith('_borrar_progreso_con_la_cuenta.sql'));
  await db.exec(`ALTER TABLE public.registro_progreso DROP CONSTRAINT ${nombre}; DELETE FROM auth.users WHERE id = '${ANA}'`);
  await db.exec(leer(MIGRACIONES + migracion));
  const { rows } = await db.query('SELECT count(*)::int AS n FROM public.registro_progreso');
  assert.deepEqual(rows, [{ n: 2 }]);
});

const PRESS = '[{"ejercicio_api_id":"x","nombre_ejercicio":"press"}]';
const crearRutina = (nombre = 'Pecho', ejercicios = PRESS) => `INSERT INTO public.rutinas (nombre, ejercicios) VALUES ('${nombre}', '${ejercicios}') RETURNING usuario_id`;

test('cada usuario crea, cambia y borra solo sus rutinas', async () => {
  const beto = (sql) => como('authenticated', BETO, sql);
  assert.deepEqual(await ana(crearRutina()), [{ usuario_id: ANA }]);
  assert.equal((await beto('SELECT id FROM public.rutinas')).length, 0);
  assert.equal((await beto("UPDATE public.rutinas SET nombre = 'X' RETURNING id")).length, 0);
  assert.equal((await beto('DELETE FROM public.rutinas RETURNING id')).length, 0);
  assert.equal((await ana("UPDATE public.rutinas SET nombre = 'Empuje' RETURNING id")).length, 1);
  await assert.rejects(ana(`INSERT INTO public.rutinas (usuario_id, nombre, ejercicios) VALUES ('${BETO}', 'X', '${PRESS}')`), SIN_PERMISO);
  await assert.rejects(ana(`UPDATE public.rutinas SET usuario_id = '${BETO}'`), SIN_PERMISO);
  await assert.rejects(como('anon', null, 'SELECT id FROM public.rutinas'), SIN_PERMISO);
  assert.equal((await ana('DELETE FROM public.rutinas RETURNING id')).length, 1);
});

test('una rutina necesita nombre y entre 1 y 30 ejercicios', async () => {
  const lista = (n) => JSON.stringify(Array(n).fill({ nombre_ejercicio: 'press' }));
  await ana(crearRutina('Larga', lista(30)));
  for (const [nombre, ejercicios] of [[' ', PRESS], ['x'.repeat(61), PRESS], ['X', '[]'], ['X', '{}'], ['X', '"a"'], ['X', lista(31)], ['X', JSON.stringify(['x'.repeat(10001)])]]) {
    await assert.rejects(ana(crearRutina(nombre, ejercicios)), REGLA, ejercicios.slice(0, 20));
  }
});

test('una cuenta suspendida no usa sus rutinas, y al eliminarla se borran', async () => {
  await ana(crearRutina());
  await suspenderAna();
  assert.equal((await ana('SELECT id FROM public.rutinas')).length, 0);
  assert.equal((await ana('DELETE FROM public.rutinas RETURNING id')).length, 0);
  await assert.rejects(ana(crearRutina()), SIN_PERMISO);
  await db.exec(`DELETE FROM auth.users WHERE id = '${ANA}'`);
  assert.equal((await db.query('SELECT id FROM public.rutinas')).rows.length, 0);
});

test('quedan activos un recordatorio diario y el resumen semanal', async () => {
  const { rows } = await db.query('SELECT jobname FROM cron.job WHERE active ORDER BY jobname');
  assert.deepEqual(rows, [{ jobname: 'notificaciones-diarias-kinetic' }, { jobname: 'resumen-semanal-kinetic' }]);
});

test('las tareas de cron no llevan claves escritas', async () => {
  const { rows } = await db.query('SELECT command FROM cron.job');
  assert.equal(rows.length, 3);
  for (const { command } of rows) {
    assert.doesNotMatch(command, /Bearer|sb_secret_/);
    assert.match(command, /vault\.decrypted_secrets/);
  }
});

const resumen = async () => (await como('service_role', null, "SELECT * FROM public.fn_resumen_semanal('2026-12-27')"));
const conAvisos = () => db.exec(`
  DELETE FROM public.registro_progreso;
  UPDATE public.usuarios SET push_token = 'ana' WHERE usuario_id = '${ANA}';
  UPDATE public.usuarios SET push_token = 'beto' WHERE usuario_id = '${BETO}';
  INSERT INTO public.registro_progreso (usuario_id, ejercicio_api_id, nombre_ejercicio, peso_kg, repeticiones, pr_calculado_1rm, fecha) VALUES
    ('${ANA}', '1', 'squat', 50, 10, 60, '2026-12-20'), -- semana anterior
    ('${ANA}', '1', 'squat', 60, 10, 70, '2026-12-21'), -- récord
    ('${ANA}', '1', 'squat', 70, 10, 80, '2026-12-27'), -- el mismo ejercicio cuenta una vez
    ('${ANA}', '2', 'bench', 40, 10, 50, '2026-12-27'), -- primera vez: no es récord
    ('${ANA}', '3', 'row', 40, 10, 50, '2026-12-28'), -- fuera de la semana
    ('${BETO}', '1', 'squat', 50, 10, 60, '2026-12-20');
`);

test('el resumen semanal cuenta días y récords, solo de quien entrenó', async () => {
  await conAvisos();
  assert.deepEqual(await resumen(), [{ push_token: 'ana', dias: 2, records: 1 }]);
});

test('quien apaga los avisos o está suspendido no recibe el resumen', async () => {
  await conAvisos();
  await ana(`UPDATE public.usuarios SET notificaciones = false WHERE usuario_id = '${ANA}'`);
  assert.deepEqual(await resumen(), []);
  await ana(`UPDATE public.usuarios SET notificaciones = true WHERE usuario_id = '${ANA}'`);
  assert.equal((await resumen()).length, 1);
  await suspenderAna();
  assert.deepEqual(await resumen(), []);
});

test('nadie más puede leer los resúmenes ni apagar los avisos de otro', async () => {
  await assert.rejects(ana('SELECT * FROM public.fn_resumen_semanal()'), SIN_PERMISO);
  await assert.rejects(como('anon', null, 'SELECT * FROM public.fn_resumen_semanal()'), SIN_PERMISO);
  assert.deepEqual(await ana(`UPDATE public.usuarios SET notificaciones = false WHERE usuario_id = '${BETO}' RETURNING id`), []);
});

test('un teléfono solo recibe los avisos de la última cuenta que entró', async () => {
  await conAvisos();
  await ana(`UPDATE public.usuarios SET push_token = 'beto' WHERE usuario_id = '${ANA}'`);
  const { rows } = await db.query('SELECT usuario_id FROM public.usuarios WHERE push_token IS NOT NULL');
  assert.deepEqual(rows, [{ usuario_id: ANA }]);
});

test('el bucket de avatares tiene los mismos límites que la app', async () => {
  const codigo = leer('../../app/utils/avatar.js');
  const megas = Number(codigo.match(/MAX_BYTES = (\d+) \* 1024 \* 1024/)[1]);
  const tipos = [...new Set(codigo.match(/image\/[a-z]+/g))].sort();
  const { rows: [bucket] } = await db.query("SELECT file_size_limit::int AS limite, allowed_mime_types AS tipos FROM storage.buckets WHERE id = 'avatars'");
  assert.deepEqual({ limite: bucket.limite, tipos: bucket.tipos.sort() }, { limite: megas * 1024 * 1024, tipos });
});
