import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import path from 'node:path';
import { getDb } from './db/database.js';
import { seedIfEmpty } from './db/seed.js';
import { createLLMClient } from './llm/client.js';
import { createCasesRouter } from './routes/cases.js';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config();

const PORT = Number(process.env.PORT || 3001);
const db = getDb();
seedIfEmpty(db);

const llmClient = createLLMClient();
const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, llmMode: llmClient.mode });
});

app.use('/api/cases', createCasesRouter(db, llmClient));

app.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT} (LLM mode: ${llmClient.mode})`);
});
