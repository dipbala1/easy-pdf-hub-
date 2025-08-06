// server.js
import express from 'express';
import multer   from 'multer';
import puppeteer from 'puppeteer';
import path     from 'path';
import fs       from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app  = express();
const port = 3000;

// RAM disk storage: file lives only in memory
const upload = multer({ storage: multer.memoryStorage() });

// --- ROUTES ---------------------------------------------------

// Serve the front-end
app.use(express.static('public'));

// Upload + convert
app.post('/convert', upload.single('htmlFile'), async (req, res) => {
  if (!req.file) return res.status(400).send('No file');

  const token = Date.now().toString();
  const pdfPath = path.join(__dirname, 'tmp', `${token}.pdf`);
  await fs.promises.mkdir(path.dirname(pdfPath), { recursive: true });

  const browser = await puppeteer.launch({ headless: 'new' });
  const page    = await browser.newPage();
  await page.setContent(req.file.buffer.toString(), { waitUntil: 'networkidle0' });
  await page.pdf({ path: pdfPath, format: 'A4', printBackground: true });
  await browser.close();

  res.json({ token });   // → tells front-end where to go
});

// Download page /download/:token
app.get('/download/:token', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'download.html'));
});

// Actual file download
app.get('/file/:token', (req, res) => {
  const pdfPath = path.join(__dirname, 'tmp', `${req.params.token}.pdf`);
  if (!fs.existsSync(pdfPath)) return res.status(404).send('Expired');
  res.download(pdfPath, 'converted.pdf', err => {
    if (!err) fs.unlinkSync(pdfPath);   // one-time download
  });
});

app.listen(port, () => console.log(`Listening on http://localhost:${port}`));
