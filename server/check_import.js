const mongoose = require('mongoose');

async function checkImport() {
    try {
        await mongoose.connect('mongodb://127.0.0.1:27017/certificate-verifier');
        const db = mongoose.connection.db;

        const certs = await db.collection('certificates').find({}).toArray();
        const linkedCerts = certs.filter(c => c.student !== null);

        console.log(`--- Import Results ---`);
        console.log(`Total Certificates: ${certs.length}`);
        console.log(`Linked Certificates: ${linkedCerts.length}`);

        if (linkedCerts.length > 0) {
            const studentIds = [...new Set(linkedCerts.map(c => c.student.toString()))];
            const students = await db.collection('students').find({
                _id: { $in: studentIds.map(id => new mongoose.Types.ObjectId(id)) }
            }).toArray();

            console.log(`Students with certificates (${students.length}):`);
            students.forEach(s => {
                console.log(`- ${s.name} (${s.rollNumber})`);
            });
        }

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkImport();
