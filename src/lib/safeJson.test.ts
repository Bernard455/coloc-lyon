import { describe, it, expect } from "vitest";
import { jsonForScript } from "./safeJson";

describe("jsonForScript", () => {
  it("empêche de fermer la balise, sans changer les données", () => {
    const data = { title: "T3 </script><script>alert(1)</script> & <!-- \u2028" };
    const text = jsonForScript(data);
    expect(text).not.toMatch(/[<>&\u2028]/);
    expect(JSON.parse(text)).toEqual(data);
  });
});
