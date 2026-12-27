import { describe, expect, it } from "vitest";
import { cleanDescription, fetchDescription, hasDescription } from "./description";

const answer = (body: object, status = 200) => async () =>
  new Response(JSON.stringify(body), { status });

describe("cleanDescription", () => {
  it("leaves the words of Markdown", () => {
    expect(
      cleanDescription(
        "***The Name***, by **[Pat](https://a.b/c)** of *New York Times* and [Kote][2].\r\n\r\n\r\n\r\n## Praise\r\n> _Great_ 2 * 3 * 4, snake_case_name\r\n\r\n([source][1])\r\n\r\n  [1]: https://a.b\r\n  [2]: https://c.d"
      )
    ).toBe("The Name, by Pat of New York Times and Kote.\n\nPraise\nGreat 2 * 3 * 4, snake_case_name");
  });

  it("knows marks inside marks, footnotes and escaped signs", () => {
    expect(cleanDescription("**By the *Times* author**, IPA: \\[a\\], true.\\[2\\]")).toBe(
      "By the Times author, IPA: [a], true."
    );
  });

  it("leaves out where it is from and other editions", () => {
    expect(
      cleanDescription(
        "From [wikipedia](https://en.wikipedia.org/wiki/X):\n\nA student kills.\n\n---\n\nSee also:\n\n- [Part 1](https://a.b)"
      )
    ).toBe("A student kills.");
  });

  it("has no tags, and an end", () => {
    expect(cleanDescription('<b onclick="x()">Bold</b> text')).toBe("Bold text");
    const long = cleanDescription("word ".repeat(2000));
    expect(long.length).toBeLessThanOrEqual(3001);
    expect(long.endsWith("word…")).toBe(true);
  });
});

describe("fetchDescription", () => {
  it("reads both forms, and none", async () => {
    expect(await fetchDescription("/works/OL1W", answer({ description: "A" }))).toBe("A");
    expect(await fetchDescription("/works/OL1W", answer({ description: { value: "B" } }))).toBe("B");
    expect(await fetchDescription("/works/OL1W", answer({}))).toBe("");
  });

  it("asks only for works, and says when it failed", async () => {
    const never = async () => { throw new Error("asked"); };
    for (const id of [undefined, "", "found", "/works/../x", "/books/OL1M"])
      expect(await fetchDescription(id, never)).toBe("");
    await expect(fetchDescription("/works/OL1W", answer({}, 503))).rejects.toThrow("503");
  });
});

it("knows an empty description", () => {
  expect([undefined, "", " ", "<p>&nbsp;</p>", "<p>a</p>", "a"].map(hasDescription)).toEqual([false, false, false, false, true, true]);
});
