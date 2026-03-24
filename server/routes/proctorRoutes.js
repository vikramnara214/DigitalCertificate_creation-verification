const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const Student = require('../models/Student');
const Certificate = require('../models/Certificate');

// Multer Config
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = 'uploads/';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir);
        }
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        cb(null, `${Date.now()}-${file.originalname}`);
    }
});

const upload = multer({ storage: storage });

// @route   GET /api/proctor/students/:proctorId
// @desc    Get students assigned to a proctor
router.get('/students/:proctorId', async (req, res) => {
    try {
        const students = await Student.find({ assignedProctor: req.params.proctorId }).lean();
        res.json(students);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST /api/proctor/upload
// @desc    Batch upload certificates (Automated Linkage)
router.post('/upload', upload.array('certificates', 50), async (req, res) => {
    try {
        const files = req.files;

        if (!files || files.length === 0) {
            return res.status(400).json({ message: 'No files uploaded' });
        }

        // Move files to input directory for processing
        const inputDir = path.join(__dirname, '../input');
        if (!fs.existsSync(inputDir)) {
            fs.mkdirSync(inputDir);
        }

        files.forEach(file => {
            const targetPath = path.join(inputDir, file.filename);
            fs.renameSync(file.path, targetPath);
        });

        // Call Python script to process specific files
        const scriptPath = path.join(__dirname, '../scripts/process_certificates.py');
        const pythonArgs = [
            scriptPath,
            '--files', ...files.map(f => f.filename)
        ];

        console.log('Running python with args:', pythonArgs);
        // Use 'python' or 'python3' as needed - environmental dependent
        const pythonProcess = spawn('python', pythonArgs);

        let pythonOutput = '';
        let pythonError = '';
        pythonProcess.stdout.on('data', (data) => {
            pythonOutput += data.toString();
        });

        pythonProcess.stderr.on('data', (data) => {
            pythonError += data.toString();
            console.error(`stderr: ${data}`);
        });

        pythonProcess.on('close', async (code) => {
            console.log(`child process exited with code ${code}`);

            // Always cleanup processed files from input directory to prevent orphans
            const filenames = files.map(f => f.filename);
            filenames.forEach(filename => {
                const filePath = path.join(inputDir, filename);
                if (fs.existsSync(filePath)) {
                    try {
                        fs.unlinkSync(filePath);
                    } catch (err) {
                        console.error(`Failed to delete file ${filePath}:`, err);
                    }
                }
            });

            if (code !== 0) {
                return res.status(500).json({
                    message: 'Processing script failed',
                    error: pythonError,
                    code: code
                });
            }

            // Check results
            const processedCerts = await Certificate.find({ originalFile: { $in: filenames } }).lean();

            res.json({
                message: 'Files processed successfully',
                count: files.length,
                linked: processedCerts.filter(c => c.student).length,
                pythonOutput: pythonOutput
            });
        });

    } catch (err) {
        console.error('Upload Error:', err);
        res.status(500).json({ message: 'Server Error during upload', error: err.message });
    }
});

module.exports = router;
