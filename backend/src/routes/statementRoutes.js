const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const router = express.Router();
const { uploadStatement, getStatements, getStatement, importStatement } = require('../controllers/statementController');
const { protect } = require('../middleware/auth');

// Use /tmp on Vercel (read-only FS), local uploads/ elsewhere
const uploadDir = process.env.NODE_ENV === 'production'
  ? '/tmp'
  : path.join(__dirname, '../../uploads');
if (uploadDir !== '/tmp' && !fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['.csv', '.pdf'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error('Only CSV and PDF files are allowed'));
  },
});

router.use(protect);
router.get('/', getStatements);
router.get('/:id', getStatement);
router.post('/upload', upload.single('statement'), uploadStatement);
router.post('/:id/import', importStatement);

module.exports = router;
