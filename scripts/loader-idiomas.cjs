// Loader de Turbopack para los intlStrings de React Aria: deja solo es-ES (el que elige es-AR) y en-US (al que cae
// si no encuentra el idioma). Los otros 32 son ~33 KB gzip que nadie lee. Si cambia la forma del archivo, falla el build.
const OTRO = /^(?:import \S+ from "[^"]*\/|\s*")(?!es-ES|en-US)[a-z]{2}-[A-Z]{2}(?:\.mjs";|": \S+?,?)$/

module.exports = function (src) {
  const lineas = src.split('\n')
  const quedan = lineas.filter((l) => !OTRO.test(l))
  if (lineas.length - quedan.length !== 64) throw new Error(`loader-idiomas: esperaba sacar 64 líneas de ${this.resourcePath} y saqué ${lineas.length - quedan.length}`)
  return quedan.join('\n')
}
