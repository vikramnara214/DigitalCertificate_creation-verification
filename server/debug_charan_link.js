const mongoose = require('mongoose');

async function debugCharan() {
    try {
        await mongoose.connect('mongodb://127.0.0.1:27017/certificate-verifier');
        const db = mongoose.connection.db;

        console.log('--- Students matching Charan ---');
        const students = await db.collection('students').find({ name: /charan/i }).toArray();
        console.log(JSON.stringify(students.map(s => ({ name: s.name, roll: s.rollNumber, id: s._id })), null, 2));

        console.log('\n--- Certificates matching Charan ---');
        const certs = await db.collection('certificates').find({
            $or: [
                { name: /charan/i },
                { originalFile: /charan/i }
            ]
        }).toArray();

        console.log(`Found ${certs.length} certificates :`);
        certs.forEach(c => {
            console.log(`- File: ${c.originalFile}`);
            console.log(`  Name in Cert: ${c.name}`);
            console.log(`  Linked Student ID: ${c.student}`);
            if (c.verificationData && c.verificationData.rawVcJson) {
                const vc = c.verificationData.rawVcJson;
                const subj = vc.credentialSubject || {};
                console.log(`  VC Name: ${subj[0]?.name || subj.name || 'N/A'}`);
                console.log(`  VC IssuedTo: ${subj[0]?.issuedTo || subj.issuedTo || 'N/A'}`);
            }
        });

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

debugCharan();
