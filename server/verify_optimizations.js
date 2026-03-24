const mongoose = require('mongoose');
require('dotenv').config();
const Student = require('./models/Student');
const Certificate = require('./models/Certificate');
const connectDB = require('./config/db');

async function verifyIndexes() {
    try {
        await connectDB();
        
        // Ensure indexes are built
        await Student.init();
        await Certificate.init();

        const studentIndexes = await Student.collection.getIndexes();
        console.log('Student Indexes:', Object.keys(studentIndexes));
        
        const certIndexes = await Certificate.collection.getIndexes();
        console.log('Certificate Indexes:', Object.keys(certIndexes));
        
        console.log('Successfully verified Mongoose indexes.');
    } catch (e) {
        console.error('Error verifying indexes:', e);
    } finally {
        process.exit(0);
    }
}

verifyIndexes();
