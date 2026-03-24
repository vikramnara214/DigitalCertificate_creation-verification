const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const Student = require('./models/Student');
const dotenv = require('dotenv');

dotenv.config();

const PROCTOR_ID = '65f1234567890abcdef12345';
const CSV_PATH = "C:\\Users\\Nara Vikram\\Downloads\\my_imporant\\pdfs\\sec7Details.csv";

async function seedStudents() {
    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/certificate-verifier');
        console.log('Connected to MongoDB');

        // Note: Collections were already dropped by the previous command,
        // but just in case, we ensure clean state for this proctor
        await Student.deleteMany({ assignedProctor: PROCTOR_ID });

        const content = fs.readFileSync(CSV_PATH, 'utf-8');
        const lines = content.split('\n');

        const students = [];
        for (let line of lines) {
            line = line.trim();
            if (!line) continue;

            const parts = line.split(',');
            if (parts.length < 2) continue;

            const name = parts[0].trim();
            const rollNumber = parts[1].trim();

            if (!name || !rollNumber) continue;

            students.push({
                name: name,
                rollNumber: rollNumber,
                department: 'AIML',
                assignedProctor: PROCTOR_ID
            });
        }

        if (students.length > 0) {
            await Student.insertMany(students);
            console.log(`Successfully seeded ${students.length} AIML students.`);
        } else {
            console.log('No valid student records found in CSV.');
        }

        process.exit(0);
    } catch (err) {
        console.error('Import failed:', err);
        process.exit(1);
    }
}

seedStudents();
