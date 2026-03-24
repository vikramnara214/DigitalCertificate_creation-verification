const express = require('express');
const router = express.Router();
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const Student = require('../models/Student');
const Certificate = require('../models/Certificate');

const OUTPUT_DIR = path.join(__dirname, '../output');
const SCRIPTS_DIR = path.join(__dirname, '../scripts');

// @route   POST /api/generate/check
// @desc    Check which courses have DB records AND generated PDFs for a student
router.post('/check', async (req, res) => {
    const { studentId, courses } = req.body;
    if (!studentId || !Array.isArray(courses)) {
        return res.status(400).json({ message: 'studentId and courses[] are required' });
    }
    try {
        const student = await Student.findById(studentId).lean();
        if (!student) return res.status(404).json({ message: 'Student not found' });

        const safeName = student.name.replace(/[^a-zA-Z0-9 \-_]/g, '').trim();

        const result = {};
        for (const course of courses) {
            const safeCourse = course.replace(/[^a-zA-Z0-9 \-_]/g, '').trim();
            const filePath = path.join(OUTPUT_DIR, safeCourse, `${safeName}.pdf`);

            // Check if file already generated on disk
            const fileExists = fs.existsSync(filePath);

            // Check if cert record exists in DB for this student+course (case-insensitive)
            const dbCert = await Certificate.findOne({
                student: studentId,
                courseName: { $regex: new RegExp(course.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }
            }).lean();

            result[course] = {
                fileReady: fileExists,
                inDatabase: !!dbCert,
                // File is ready OR can be generated from DB data
                canGenerate: !!dbCert,
                studentName: student.name,
                courseName: dbCert?.courseName || course,
                date: dbCert?.date || null,
            };
        }

        res.json({ student: { name: student.name, rollNumber: student.rollNumber }, courses: result });
    } catch (err) {
        console.error('Check error:', err);
        res.status(500).json({ message: 'Server Error', error: err.message });
    }
});

// @route   GET /api/generate/subjects
// @desc    Get all subjects available for generating certs
router.get('/subjects', (req, res) => {
    const ALL_SUBJECTS = [
        'ReactJs', 'Javascript', 'HTML', 'CSS', 'NodeJS', 'Express', 'TypeScript', 'Python',
        'Machine Learning', 'Deep Learning', 'Artificial Intelligence', 'Data Mining',
        'Data Science', 'Data Analytics', 'Data Structures', 'ADSA', 'Algorithms',
        'Cloud Computing', 'Cybersecurity', 'DevOps', 'Database Management',
    ];
    res.json(ALL_SUBJECTS);
});

// @route   POST /api/generate/cert
// @desc    Generate a sample Infosys cert for a specific student+course
router.post('/cert', async (req, res) => {
    const { studentId, courseName } = req.body;

    if (!studentId || !courseName) {
        return res.status(400).json({ message: 'studentId and courseName are required' });
    }

    try {
        const student = await Student.findById(studentId).lean();
        if (!student) return res.status(404).json({ message: 'Student not found' });

        // Run python generator for this specific student+course
        const args = [
            path.join(SCRIPTS_DIR, 'generate_certificate.py'),
            '--student', student.name,
            '--course', courseName
        ];

        const proc = spawn('python', args);
        let errOutput = '';
        proc.stderr.on('data', d => { errOutput += d.toString(); });

        proc.on('close', (code) => {
            if (code !== 0) {
                console.error('Generate script error:', errOutput);
                return res.status(500).json({ message: 'Certificate generation failed', error: errOutput });
            }

            // Build expected file path
            const safeCourse = courseName.replace(/[^a-zA-Z0-9 \-_]/g, '').trim();
            const safeName = student.name.replace(/[^a-zA-Z0-9 \-_]/g, '').trim();
            const filePath = path.join(OUTPUT_DIR, safeCourse, `${safeName}.pdf`);

            if (!fs.existsSync(filePath)) {
                return res.status(404).json({ message: 'Generated file not found on server' });
            }

            res.download(filePath, `${safeName}_${safeCourse}.pdf`, (err) => {
                if (err) console.error('Download error:', err);
            });
        });
    } catch (err) {
        console.error('Generate cert error:', err);
        res.status(500).json({ message: 'Server Error', error: err.message });
    }
});

// @route   GET /api/generate/download
// @desc    Download an already-generated PDF file by course+student name
// @query   course, student
router.get('/download', (req, res) => {
    const { course, student } = req.query;
    if (!course || !student) return res.status(400).json({ message: 'course and student are required' });

    const safeCourse = course.replace(/[^a-zA-Z0-9 \-_]/g, '').trim();
    const safeName = student.replace(/[^a-zA-Z0-9 \-_]/g, '').trim();
    const filePath = path.join(OUTPUT_DIR, safeCourse, `${safeName}.pdf`);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ message: 'Certificate not found. Please generate it first.' });
    }

    res.download(filePath, `${safeName}_${safeCourse}.pdf`);
});

// @route   GET /api/generate/download-all
// @desc    Download ALL generated certs for a subject as JSON list
router.get('/download-all', (req, res) => {
    const { course } = req.query;
    if (!course) return res.status(400).json({ message: 'course is required' });

    const safeCourse = course.replace(/[^a-zA-Z0-9 \-_]/g, '').trim();
    const courseDir = path.join(OUTPUT_DIR, safeCourse);

    if (!fs.existsSync(courseDir)) {
        return res.status(404).json({ message: `No certificates found for course: ${course}` });
    }

    const files = fs.readdirSync(courseDir).filter(f => f.endsWith('.pdf'));
    if (files.length === 0) return res.status(404).json({ message: 'No PDFs found in this course directory' });

    // Zip them up and serve (using archiver)
    const archiver = require('archiver');
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeCourse}_certificates.zip"`);

    const archive = archiver('zip', { zlib: { level: 9 } });
    archive.on('error', err => res.status(500).json({ message: err.message }));
    archive.pipe(res);

    files.forEach(file => {
        archive.file(path.join(courseDir, file), { name: file });
    });

    archive.finalize();
});

module.exports = router;
