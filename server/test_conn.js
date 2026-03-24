const mongoose = require('mongoose');
require('dotenv').config();

console.log('Using MONGO_URI:', process.env.MONGO_URI);

mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/certificate-verifier')
    .then(conn => {
        console.log('SUCCESS: Connected to', conn.connection.host);
        process.exit(0);
    })
    .catch(err => {
        console.error('FAILURE:', err.message);
        process.exit(1);
    });
