// description: Tests de stripTempoMarks (B-037): quita las direcciones con metronomo para la pasada de dibujo, conserva el resto (notas, dinamicas, compases) y no toca XML sin metronomos.
// context: B-037, 2026-12-27; funcion pura, sin Verovio ni red.

import { describe, expect, it } from "vitest";

import { stripTempoMarks } from "./verovio-loader";

const XML = [
  "<measure number='1'>",
  "<direction placement='above'><direction-type><metronome parentheses='no'><beat-unit>quarter</beat-unit><per-minute>60</per-minute></metronome></direction-type><sound tempo='60'/></direction>",
  "<direction placement='below'><direction-type><dynamics><p/></dynamics></direction-type></direction>",
  "<note id='P1-s0p60'><pitch><step>C</step><octave>4</octave></pitch><duration>10080</duration><type>quarter</type></note>",
  "</measure>",
].join("\n");

describe("stripTempoMarks", () => {
  it("quita las direcciones con metronomo y conserva el resto", () => {
    const clean = stripTempoMarks(XML);
    expect(clean).not.toContain("<metronome");
    expect(clean).not.toContain("<sound tempo");
    expect(clean).toContain("<dynamics>");
    expect(clean).toContain("id='P1-s0p60'");
    expect(clean).toContain("<measure number='1'>");
  });

  it("sin metronomos devuelve el XML tal cual", () => {
    const plain = "<score-partwise><part id='P1'><measure number='1'/></part></score-partwise>";
    expect(stripTempoMarks(plain)).toBe(plain);
  });
});
