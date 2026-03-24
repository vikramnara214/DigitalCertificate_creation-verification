const express = require('express');
const router = express.Router();
const Student = require('../models/Student');
const Certificate = require('../models/Certificate');

// @route   POST /api/admin/students
// @desc    Register a new student
router.post('/students', async (req, res) => {
    try {
        const { name, rollNumber, department, assignedProctor } = req.body;

        let student = await Student.findOne({ rollNumber });
        if (student) {
            return res.status(400).json({ message: 'Student with this roll number already exists' });
        }

        student = new Student({
            name,
            rollNumber,
            department,
            assignedProctor
        });

        await student.save();
        res.status(201).json(student);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET /api/admin/certificates
// @desc    Get all certificates
router.get('/certificates', async (req, res) => {
    try {
        const certificates = await Certificate.find().populate('student', ['name', 'rollNumber']).lean();
        res.json(certificates);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PATCH /api/admin/certificates/:id/read
// @desc    Mark certificate as read
router.patch('/certificates/:id/read', async (req, res) => {
    try {
        const cert = await Certificate.findByIdAndUpdate(
            req.params.id,
            { status: 'READ' },
            { new: true }
        );
        res.json(cert);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   DELETE /api/admin/certificates
// @desc    Remove all certificates
router.delete('/certificates', async (req, res) => {
    try {
        await Certificate.deleteMany({});
        res.json({ message: 'All certificates removed' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   DELETE /api/admin/certificates/:id
// @desc    Remove a certificate
router.delete('/certificates/:id', async (req, res) => {
    try {
        const cert = await Certificate.findByIdAndDelete(req.params.id);
        if (!cert) {
            return res.status(404).json({ message: 'Certificate not found' });
        }
        res.json({ message: 'Certificate removed', cert });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   DELETE /api/admin/students/:id
// @desc    Remove a student from the registry
router.delete('/students/:id', async (req, res) => {
    try {
        const student = await Student.findByIdAndDelete(req.params.id);
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }
        res.json({ message: 'Student removed', student });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;
