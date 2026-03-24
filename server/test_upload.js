const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

async function testUpload() {
    try {
        // We need a real student ID from the previous step. 
        // Since I don't have it saved, I'll fetch it first.
        const studentRes = await axios.get('http://localhost:5000/api/proctor/students/65f1234567890abcdef12345');
        if (studentRes.data.length === 0) {
            console.log('No student found to test upload.');
            return;
        }
        const student = studentRes.data[0];
        console.log(`Using student: ${student.name} (${student.rollNumber}) ID: ${student._id}`);

        const form = new FormData();
        const filePath = path.join(__dirname, 'input/ReactJs.pdf');

        form.append('studentId', student._id);
        form.append('studentRoll', student.rollNumber);
        form.append('certificates', fs.createReadStream(filePath));

        console.log('Uploading certificate...');
        const res = await axios.post('http://localhost:5000/api/proctor/upload', form, {
            headers: {
                ...form.getHeaders()
            }
        });

        console.log('Upload response:', res.data);

        // 3. Verify in database
        console.log('Verifying certificate in database...');
        const certsRes = await axios.get('http://localhost:5000/api/admin/certificates');
        console.log('Total certificates in DB:', certsRes.data.length);
        const lastCert = certsRes.data[certsRes.data.length - 1];
        console.log('Last certificate extracted:', lastCert.name, '-', lastCert.courseName);
        console.log('Linked to student:', lastCert.student ? lastCert.student.name : 'NO LINK');

    } catch (err) {
        console.error('Upload test failed:', err.response ? err.response.data : err.message);
    }
}

testUpload();
