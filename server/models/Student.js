const mongoose = require('mongoose');

const StudentSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
    },
    rollNumber: {
        type: String,
        required: true,
        unique: true,
    },
    department: {
        type: String,
        required: true,
        index: true,
    },
    assignedProctor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User', // User model to be implemented later for Auth
        required: false,
        index: true,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

module.exports = mongoose.model('Student', StudentSchema);
