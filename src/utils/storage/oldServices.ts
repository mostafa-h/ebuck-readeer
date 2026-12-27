import { ConfigService } from "../core/configService";

// Settings that pointed at online services which the app no longer has. Stored
// choices of them are cleared and the app falls back to its free defaults.
const OLD_SERVICE_ENGINE_KEYS = [
  "transService",
  "dictService",
  "aiService",
  "voiceEngine",
  "textOcrEngine",
  "scannedOcrEngine",
];
const OLD_SERVICE_ITEM_KEYS = [
  "defaultSyncOption",
  "dataSourceList",
  // KOReader progress sync was dropped too.
  "koreaderBooks",
];

export function clearOldServiceConfig(): void {
  for (const key of OLD_SERVICE_ENGINE_KEYS) {
    const value = ConfigService.getReaderConfig(key);
    const isRemoved =
      typeof value === "string" &&
      (value.startsWith("official-ai-") ||
        // Paddle OCR's models came from a server that is gone.
        (key.endsWith("OcrEngine") && value === "paddle"));
    if (isRemoved) {
      ConfigService.setReaderConfig(key, "", false);
      // Its language codes mean nothing to the other OCR engines.
      if (value === "official-ai-ocr" || value === "paddle") {
        ConfigService.setReaderConfig(key.replace("OcrEngine", "OcrLang"), "", false);
      }
    }
  }
  for (const key of OLD_SERVICE_ITEM_KEYS) {
    if (ConfigService.getItem(key) !== null) {
      ConfigService.removeItem(key);
    }
  }
  const tokens = ConfigService.getAllObjectConfig("thirdpartyToken");
  if (tokens.koReaderSyncConfig) {
    delete tokens.koReaderSyncConfig;
    ConfigService.setAllObjectConfig(tokens, "thirdpartyToken");
  }
  for (const key of ["fullTranslationMode", "isEnableKoReaderSync"]) {
    if (ConfigService.getReaderConfig(key) === "yes") {
      ConfigService.setReaderConfig(key, "", false);
    }
  }
  for (const name of ["fullTranslationBooks", "wordDefinitionBooks"]) {
    if (ConfigService.getAllListConfig(name).length > 0) {
      ConfigService.setAllListConfig([], name, false);
    }
  }
}
