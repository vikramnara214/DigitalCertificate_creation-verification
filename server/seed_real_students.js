const mongoose = require('mongoose');
const Student = require('./models/Student');
const dotenv = require('dotenv');

dotenv.config();

const PROCTOR_ID = '65f1234567890abcdef12345'; // Hardcoded for this demo

mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/certificate-verifier')
    .then(async () => {
        console.log('Clearing old students for proctor...');
        await Student.deleteMany({ assignedProctor: PROCTOR_ID });

        const studentData = [
            { roll: '25B21AI007', name: 'B Viswadh' },
            { roll: '24B11AI048', name: 'B BHARAT KUMAR' },
            { roll: '24B11AI221', name: 'M TEJA' },
            { roll: '24B11AI396', name: 'SK RIZWAN' },
            { roll: '24B11AI368', name: 'R. MAHA LAKSHMI' },
            { roll: '24B11AI308', name: 'P.AMRUTHA' },
            { roll: '25B21AI016', name: 'S.R.A.GIRISH' },
            { roll: '25B21AI021', name: 'S.S.RAMASWAMY' },
            { roll: '24B11AI004', name: 'A.Geetha Naga Prasanna' },
            { roll: '24B11AI028', name: 'B.Pavani' },
            { roll: '24B11AI116', name: 'G.Mohitha Sai Lakshmi' },
            { roll: '24B11AI181', name: 'K.Ankitha' },
            { roll: '24B11AI080', name: 'D.lakshmi Venkata Thriveni' },
            { roll: '24B11AI182', name: 'K.navya sri anjali devika' },
            { roll: '24B11AI236', name: 'M.srilekha' },
            { roll: '24B11AI274', name: 'M.Nageswari' },
            { roll: '24B11AI389', name: 'SN.Akshaya' },
            { roll: '24B11AI279', name: 'M.Sri Vyshnavi' },
            { roll: '24B11AI009', name: 'A.Rupa Surya Tejasri' },
            { roll: '24B11AI130', name: 'G.Prasanna lakshmi' },
            { roll: '24B11AI386', name: 'S.Iswarya' },
            { roll: '24B11AI385', name: 'S.Bhavya Mani' },
            { roll: '24B11AI216', name: 'Lalitha Mahalakshmi Karri' },
            { roll: '24B11AI185', name: 'Kokkirala Kiran Deepthi' },
            { roll: '25B21AI033', name: 'Navya' },
            { roll: '24B11AI057', name: 'Sreeya' },
            { roll: '24B11AI290', name: 'Nara Vikram' },
            { roll: '24B11AI168', name: 'Karnati Charan' },
            { roll: '24B11AI392', name: 'Shaik Burredla Jaheer' },
            { roll: '24B11AI200', name: 'Kotha Hema Sri' },
            { roll: '24B11AI222', name: 'Sahiti' },
            { roll: '24B11AI166', name: 'Kantheti Lakshmi Jayasri' },
            { roll: '24B11AI177', name: 'Katakam Siva Sai Dhanushya' },
            { roll: '25B21AI035', name: 'Yandamuri Vijay Bhaskar' },
            { roll: '24B11AI481', name: 'Bakka Sri Santosh Vihar' },
            { roll: '25B21AI150', name: 'Veesam Bharath' },
            { roll: '24B11AI136', name: 'Gurala Vishendra Sathvik Reddy' },
            { roll: '24B11AI474', name: 'Jahnavi Veedru' },
            { roll: '24B11AI315', name: 'P.Yasaswini Bhavya Sri' },
            { roll: '24B11AI376', name: 'S Dedipya' },
            { roll: '24B11AI025', name: 'B.Lakshmi Thanmayi' },
            { roll: '24B11AI157', name: 'K.S.V.V.Vyshasvi' },
            { roll: '24B11AI323', name: 'P.Tejaswini' },
            { roll: '24B11AI041', name: 'B.Rampavan' },
            { roll: '24B11AI264', name: 'M Jaffer' },
            { roll: '24B11AI314', name: 'P.Vikram kumar' },
            { roll: '24B11AI046', name: 'B.Kavitha' },
            { roll: '24B11AI132', name: 'G.Manogna' },
            { roll: '24B11AI001', name: 'A.Sowjanya priya' },
            { roll: '24B11AI148', name: 'J.Ganga bhavani' },
            { roll: '24B11AI463', name: 'Y.Roopa Swathi' },
            { roll: '24B11AI468', name: 'Y.Jahnavi' },
            { roll: '24B11AI471', name: 'Y.V.S.Kavya' },
            { roll: '24B11AI411', name: 'SHASEENA BHANU' },
            { roll: '24B11AI254', name: 'M AMANITHA' },
            { roll: '24B11AI012', name: 'A SRI MAHA LAKSHMI' },
            { roll: '24B11AI202', name: 'K RIPITHA' },
            { roll: '24B11AI039', name: 'B.Sai Sri Akhil' },
            { roll: '24B11AI366', name: 'R.S.V.N.Sarvan' },
            { roll: '24B11AI450', name: 'Veesam Bharath' }
        ];

        const studentsToInsert = studentData.map(s => ({
            name: s.name,
            rollNumber: s.roll,
            department: 'Artificial Intelligence',
            assignedProctor: PROCTOR_ID
        }));

        console.log(`Seeding ${studentsToInsert.length} students...`);
        await Student.insertMany(studentsToInsert);
        console.log(`Successfully seeded real students.`);
        process.exit(0);
    })
    .catch(err => {
        console.error(err);
        process.exit(1);
    });
