import { readFileSync, writeFileSync } from 'node:fs';
const signs = JSON.parse(readFileSync(new URL('../src/data/signs.json', import.meta.url), 'utf8'));
const q = (x) => `'${String(x).replaceAll("'", "''")}'`;
let sql =
  '-- Generated from the original SignTalk catalog. Run node scripts/seed.mjs after editing content.\n';
for (const s of signs) {
  sql += `INSERT OR REPLACE INTO Signs VALUES (${[s.id, s.text, s.category, s.level, s.image, JSON.stringify(s)].map(q).join(',')});\n`;
  for (const language of ['ko', 'en'])
    sql += `INSERT OR REPLACE INTO SignTranslations VALUES (${[s.id, language, s.meaning[language], s.culture[language]].map(q).join(',')});\n`;
  for (const v of s.vocabulary)
    sql += `INSERT OR REPLACE INTO Vocabulary VALUES (${[s.id, v.word, v.meaning.ko, v.meaning.en].map(q).join(',')});\n`;
}
writeFileSync(new URL('../server/migrations/0002_catalog.sql', import.meta.url), sql);
