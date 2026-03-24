const fs = require('fs');
const path = require('path');
const Jimp = require('jimp');
const jsQR = require('jsqr');
const mongoose = require('mongoose');
const Certificate = require('../models/Certificate');
const connectDB = require('../config/db');
const dotenv = require('dotenv');

// Load env vars
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const processCertificates = async () => {
    await connectDB();

    const inputDir = path.resolve(__dirname, '../input');

    if (!fs.existsSync(inputDir)) {
        console.error(`Input directory not found: ${inputDir}`);
        process.exit(1);
    }

    const files = fs.readdirSync(inputDir);
    let processedCount = 0;

    for (const file of files) {
        if (['.png', '.jpg', '.jpeg'].includes(path.extname(file).toLowerCase())) {
            console.log(`Processing ${file}...`);
            try {
                const image = await Jimp.read(path.join(inputDir, file));
                const { data, width, height } = image.bitmap;
                const code = jsQR(data, width, height);

                if (code) {
                    console.log(`QR Code found in ${file}`);

                    // Parse QR Data
                    // Expected format: Check if it's JSON or string
                    let parsedData;
                    try {
                        parsedData = JSON.parse(code.data);
                    } catch (e) {
                        console.log(`QR data is not JSON, using raw string: ${code.data}`);
                        parsedData = { raw: code.data };
                    }

                    // Map to Schema fields (ADJUST THIS BASED ON ACTUAL DATA FORMAT)
                    // For now, assuming the user will provide a sample or we store what we find
                    // The user said: "get name , date , cert type and jws key"

                    const certData = {
                        name: parsedData.name || "Unknown", // Placeholder logic
                        date: parsedData.date || "Unknown",
                        courseName: parsedData.certType || "Unknown",
                        jws: parsedData.jws || code.data, // Using full data as JWS logic if missing
                        qrData: parsedData
                    };

                    // Check for duplicate
                    const existing = await Certificate.findOne({ jws: certData.jws });
                    if (existing) {
                        console.log(`Certificate already exists for JWS: ${certData.jws}`);
                    } else {
                        await Certificate.create(certData);
                        console.log(`Certificate saved: ${certData.name}`);
                        processedCount++;
                    }

                } else {
                    console.log(`No QR code found in ${file}`);
                }
            } catch (err) {
                console.error(`Error processing ${file}:`, err);
            }
        }
    }

    console.log(`Finished processing. New certificates saved: ${processedCount}`);
    process.exit();
};

processCertificates();
