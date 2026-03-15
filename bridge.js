import express from 'express';
import cors from 'cors';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = 3001;

app.use(cors());
app.use(express.json());

let currentJob = {
  running: false,
  script: null,
  output: [],
  startTime: null
};

function runScript(scriptPath, args = []) {
  if (currentJob.running) {
    return { error: 'A job is already running' };
  }

  const fullPath = path.resolve(__dirname, scriptPath);
  console.log(`Starting script: ${fullPath} ${args.join(' ')}`);

  // Use the virtual environment's python binary
  const pythonBin = path.resolve(__dirname, '../ig app/venv/bin/python3');
  const pythonProcess = spawn(pythonBin, [fullPath, ...args]);

  currentJob = {
    running: true,
    script: scriptPath,
    output: [],
    startTime: new Date().toISOString()
  };

  pythonProcess.stdout.on('data', (data) => {
    const text = data.toString();
    console.log(text);
    currentJob.output.push({ type: 'stdout', text, time: new Date().toISOString() });
  });

  pythonProcess.stderr.on('data', (data) => {
    const text = data.toString();
    console.warn(text);
    currentJob.output.push({ type: 'stderr', text, time: new Date().toISOString() });
  });

  pythonProcess.on('close', (code) => {
    console.log(`Script finished with code ${code}`);
    currentJob.running = false;
    currentJob.output.push({ type: 'system', text: `Process exited with code ${code}`, time: new Date().toISOString() });
  });

  return { success: true };
}

// Endpoints to run scripts
app.post('/api/run/follow', (req, res) => {
  runScript('../ig app/ig_follower_bot.py');
  res.json({ message: 'Follower bot started' });
});

app.post('/api/run/check-follows', (req, res) => {
  runScript('../ig app/check_follow_backs.py');
  res.json({ message: 'Follow-back checker started' });
});

app.post('/api/run/scrape', (req, res) => {
  runScript('../ig app/ig_scraper.py');
  res.json({ message: 'Scraper started' });
});

app.post('/api/run/sync', (req, res) => {
  const result = runScript('sync_dashboard_data.py');
  res.json(result);
});

app.get('/api/status', (req, res) => {
  res.json(currentJob);
});

app.listen(port, () => {
  console.log(`🚀 Bridge server running on http://localhost:${port}`);
});
