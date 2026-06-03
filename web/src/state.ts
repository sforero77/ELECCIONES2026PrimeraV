// Estado de visualización compartido entre main y renderers.
// `ganadores` se llena tras cargar la capa (codcanes que ganan al menos un
// territorio) para que Bivariado solo liste a quienes realmente pintan polígonos.
export const VIS = {
  // Default a los ganadores conocidos (c1 Cepeda, c4 De la Espriella) para que la
  // leyenda del bivariado sea robusta (6 entradas) aun si la query de ganadores falla.
  ganadores: ["1", "4"] as string[],
};
