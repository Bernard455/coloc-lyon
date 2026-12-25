/**
 * JSON à placer dans une balise <script>. Sans cela, un titre d'annonce
 * contenant « </script> » pourrait exécuter du code chez les visiteurs.
 */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
