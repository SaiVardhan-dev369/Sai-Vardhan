// basic backend for code analysis using Judge0 API
require('dotenv').config();
const express = require("express");
const axios = require("axios");
const cors = require("cors");
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

// optionally serve frontend assets
const frontendDir = path.join(__dirname, '../frontend');
app.use(express.static(frontendDir));

// simple hardcoded language list restricted to requested languages
const languages = [
    { id: 50, name: 'C (gcc)' },
    { id: 54, name: 'C++ (g++17)' },
    { id: 62, name: 'Java (OpenJDK 17)' },
    { id: 71, name: 'Python (3.x)' }
];

app.get('/languages', (req, res) => {
    res.json(languages);
});

app.post("/analyze", async (req, res) => {
    const { code, language_id } = req.body;
    if (typeof code !== 'string' || !language_id) {
        return res.status(400).json({ error: 'code and language_id are required' });
    }

    try {
        const response = await axios.post(
            "https://judge0-ce.p.rapidapi.com/submissions?base64_encoded=false&wait=true",
            { source_code: code, language_id },
            {
                headers: {
                    "Content-Type": "application/json",
                    "X-RapidAPI-Key": process.env.JUDGE0_KEY || "YOUR_API_KEY",
                    "X-RapidAPI-Host": "judge0-ce.p.rapidapi.com"
                }
            }
        );
        res.json(response.data);
    } catch (error) {
        console.error('analysis error', error.message);
        res.status(500).json({ error: 'Execution failed', details: error.message });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});