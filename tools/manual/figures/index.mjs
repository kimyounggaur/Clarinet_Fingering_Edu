// Collects every figure of the manual: { id: { title, desc, caption, vb:[w,h], body, notes?, cls?, split? } }
import part1 from "./part1.mjs";
import part2 from "./part2.mjs";
import part3 from "./part3.mjs";
import part4 from "./part4.mjs";
import part5 from "./part5.mjs";

export default function allFigures(m) {
  return { ...part1(m), ...part2(m), ...part3(m), ...part4(m), ...part5(m) };
}
