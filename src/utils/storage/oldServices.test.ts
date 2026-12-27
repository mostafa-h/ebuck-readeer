// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { clearOldServiceConfig } from "./oldServices";

const readerConfig = () => JSON.parse(localStorage.getItem("readerConfig") || "{}");

describe("clearOldServiceConfig", () => {
  beforeEach(() => localStorage.clear());

  it("clears stored choices of services that are gone and keeps the rest", () => {
    localStorage.setItem(
      "readerConfig",
      JSON.stringify({
        transService: "official-ai-trans-plugin",
        dictService: "my-dict",
        voiceEngine: "official-ai-voice-plugin",
        textOcrEngine: "official-ai-ocr",
        scannedOcrEngine: "paddle",
        scannedOcrLang: "standard_v5_mobile",
        fullTranslationMode: "yes",
        fontSize: "18",
      })
    );
    localStorage.setItem("defaultSyncOption", "dropbox");
    localStorage.setItem("dataSourceList", JSON.stringify(["dropbox"]));
    localStorage.setItem("fullTranslationBooks", JSON.stringify(["book1"]));
    localStorage.setItem("koreaderBooks", JSON.stringify({ b: { document: "d" } }));
    localStorage.setItem(
      "thirdpartyToken",
      JSON.stringify({ koReaderSyncConfig: { username: "a" }, notionSyncConfig: { token: "n" } })
    );

    clearOldServiceConfig();

    expect(readerConfig()).toEqual({
      transService: "",
      dictService: "my-dict",
      voiceEngine: "",
      textOcrEngine: "",
      textOcrLang: "",
      scannedOcrEngine: "",
      scannedOcrLang: "",
      fullTranslationMode: "",
      fontSize: "18",
    });
    expect(localStorage.getItem("defaultSyncOption")).toBeNull();
    expect(localStorage.getItem("dataSourceList")).toBeNull();
    expect(localStorage.getItem("fullTranslationBooks")).toBe("[]");
    expect(localStorage.getItem("koreaderBooks")).toBeNull();
    expect(JSON.parse(localStorage.getItem("thirdpartyToken")!)).toEqual({
      notionSyncConfig: { token: "n" },
    });
    // Nothing is queued for sync by the cleanup.
    expect(localStorage.getItem("syncRecord")).toBeNull();
  });

  it("adds nothing to a fresh install", () => {
    clearOldServiceConfig();
    expect(localStorage.length).toBe(0);
  });
});
