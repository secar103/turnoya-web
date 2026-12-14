// Ejecuta las pruebas del motor con Node:  node tests/ejecutar.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const raiz = path.join(__dirname, "..");
const contexto = { console };
contexto.window = contexto;
vm.createContext(contexto);
["js/config.js", "js/i18n.js", "js/seguridad.js", "js/apis.js", "js/queue.js", "js/agenda.js", "js/comandos.js", "tests/pruebas.js"].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(raiz, f), "utf8"), contexto, { filename: f });
});
let fallos = 0;
contexto.TY.resultadosPruebas.forEach(function (r) {
  console.log((r.ok ? "  ok   " : "  FALLA ") + r.nombre + (r.ok ? "" : "\n         " + r.error));
  if (!r.ok) fallos++;
});
console.log("\n" + (contexto.TY.resultadosPruebas.length - fallos) + " de " + contexto.TY.resultadosPruebas.length + " pruebas correctas");
process.exit(fallos ? 1 : 0);
