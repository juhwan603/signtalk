-- Counts provider attempts, including failures. No translated text, prompts or images.
CREATE TABLE IF NOT EXISTS TranslationUsage (
  day TEXT PRIMARY KEY,
  requests INTEGER NOT NULL CHECK (requests >= 0)
);
