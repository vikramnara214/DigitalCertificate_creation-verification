const mongoose = require('mongoose');
const Student = require('./models/Student');
const dotenv = require('dotenv');

dotenv.config();

const PROCTOR_ID = '65f1234567890abcdef12345';

mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/certificate-verifier')
    .then(async () => {
        console.log('Seeding 60 students for proctor...');
        await Student.deleteMany({ assignedProctor: PROCTOR_ID });

        const students = [];
        for (let i = 1; i <= 60; i++) {
            students.push({
                name: `Student ${i}`,
                rollNumber: `24B11AI${i.toString().padStart(3, '0')}`,
                department: 'Information Technology',
                assignedProctor: PROCTOR_ID
            });
        }

        await Student.insertMany(students);
        console.log('Successfully seeded 60 students.');
        process.exit(0);
    })
    .catch(err => {
        console.error(err);
        process.exit(1);
    });
