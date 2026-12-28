/* Comprobaciones: cortan la prueba con un mensaje claro */
export class Falla extends Error {}
export const igual = (a, b, que) => {
  if (JSON.stringify(a) !== JSON.stringify(b))
    throw new Falla(`${que}: ${JSON.stringify(a)}, se esperaba ${JSON.stringify(b)}`);
};
export const entre = (v, min, max, que) => {
  if (!(v >= min && v <= max)) throw new Falla(`${que}: ${v}, se esperaba entre ${min} y ${max}`);
};
export const cierto = (v, que) => {
  if (!v) throw new Falla(que);
};
