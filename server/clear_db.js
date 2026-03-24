const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/certificate-verifier";

async function clearDB() {
    try {
        console.log("Connecting to Database...");
        await mongoose.connect(MONGO_URI);
        console.log("Connected.");
        
        console.log("Clearing students and certificates collections...");
        if (mongoose.models.Student) {
            await mongoose.connection.collection('students').deleteMany({});
        } else {
             await mongoose.connection.collection('students').deleteMany({});
        }

        if (mongoose.models.Certificate) {
            await mongoose.connection.collection('certificates').deleteMany({});
        } else {
             await mongoose.connection.collection('certificates').deleteMany({});
        }
        
        console.log("Database cleared successfully!");
    } catch (err) {
        console.error("Error clearing DB:", err);
    } finally {
        await mongoose.disconnect();
        console.log("Disconnected from Database.");
        process.exit(0);
    }
}

clearDB();
