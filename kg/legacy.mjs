// Read only the constant data in the archived first-party JS. Never execute the old application.
import ts from "typescript";
import { readFileSync as read } from "node:fs";
function data(node) {
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(data);
  if (ts.isObjectLiteralExpression(node))
    return Object.fromEntries(
      node.properties.map((p) => [p.name.text, data(p.initializer)]),
    );
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isNumericLiteral(node)) return +node.text;
  throw Error("Only literal values allowed");
}
export function extract(src) {
  const out = {};
  function walk(n) {
    if (
      ts.isVariableDeclaration(n) &&
      ["modules", "theoryNotes"].includes(n.name.text)
    )
      out[n.name.text] = data(n.initializer);
    ts.forEachChild(n, walk);
  }
  walk(ts.createSourceFile("legacy.js", src, ts.ScriptTarget.Latest));
  return out;
}
export const { modules: old, theoryNotes: notes } = extract(
  read("js/app.js", "utf8"),
);
export const sims = JSON.parse(read("data/simulators.json")).scenarios;
export const plain = (s) =>
  s
    .replace(/<\/(p|div|h3|li)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/ +/g, " ")
    .trim();
