type Elemento = { id: string | null; name: string };
type Resultado<T> = Promise<{ data: T | null; error: { message: string } | null }>;
type Bucket = {
  list: (ruta: string, opciones: { limit: number }) => Resultado<Elemento[]>;
  remove: (rutas: string[]) => Resultado<unknown[]>;
};

const POR_TANDA = 100;

// Borra todo lo que hay en la carpeta. Se vuelve a listar tras cada tanda porque
// lo borrado deja sitio a lo siguiente. Lanza un error si algo no se pudo borrar.
export async function vaciarCarpeta(bucket: Bucket, carpeta: string): Promise<void> {
  for (;;) {
    const { data, error } = await bucket.list(carpeta, { limit: POR_TANDA });
    if (error) throw new Error(error.message);
    if (!data?.length) return;

    // Storage devuelve las subcarpetas sin id
    for (const sub of data.filter((e) => e.id === null)) await vaciarCarpeta(bucket, `${carpeta}/${sub.name}`);

    const archivos = data.filter((e) => e.id !== null).map((e) => `${carpeta}/${e.name}`);
    if (!archivos.length) {
      if (data.length < POR_TANDA) return;
      continue;
    }
    const borrado = await bucket.remove(archivos);
    if (borrado.error) throw new Error(borrado.error.message);
    // Sin esto, un borrado que no borra nada se repetiría sin fin
    if (!borrado.data?.length) throw new Error('No se pudieron borrar los avatares');
  }
}
