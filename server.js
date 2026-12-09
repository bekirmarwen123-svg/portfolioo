require("dotenv").config();
console.log("DOSSIER :", process.cwd());
console.log("USER :", !!process.env.SIGHTENGINE_USER);
console.log("SECRET :", !!process.env.SIGHTENGINE_SECRET);
const express = require("express");
const multer = require("multer");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.get("/projet.html", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "projet.html"));
});
console.log("DOSSIER SERVER :", __dirname);
console.log("DOSSIER SITE :", path.join(__dirname, ".."));
console.log("FICHIER HTML :", require("fs").existsSync(path.join(__dirname, "..", "projet.html")));
app.use(express.static(path.join(__dirname, "..")));

const hasKeys = Boolean(
    process.env.SIGHTENGINE_USER && process.env.SIGHTENGINE_SECRET
);

const IMAGE_URL = "https://api.sightengine.com/1.0/check.json";
const VIDEO_URL = "https://api.sightengine.com/1.0/video/check-sync.json";

// Tout reste en mémoire : aucun fichier écrit sur le disque
const uploadImage = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith("image/")) cb(null, true);
        else cb(new Error("Le fichier doit être une image."));
    }
});

const uploadVideo = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 100 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith("video/")) cb(null, true);
        else cb(new Error("Le fichier doit être une vidéo."));
    }
});

// Appel générique à Sightengine (modèle genai)
async function callSightengine(url, buffer, mimetype, filename, extra = {}) {
    const form = new FormData();
    form.append("media", new Blob([buffer], { type: mimetype }), filename);
    form.append("models", "genai");

    for (const [key, value] of Object.entries(extra)) {
        form.append(key, String(value));
    }

    form.append("api_user", process.env.SIGHTENGINE_USER);
    form.append("api_secret", process.env.SIGHTENGINE_SECRET);

    const response = await fetch(url, { method: "POST", body: form });
    const data = await response.json();

    if (data.status !== "success") {
        throw new Error(data.error?.message || "Erreur de l'API de détection.");
    }

    if (data.request?.operations) {
        console.log("Opérations consommées :", data.request.operations);
    }
    return data;
}

// ===============================
// TEST
// ===============================
app.get("/api/status", (req, res) => {
    res.json({ success: true, demo: !hasKeys });
});

// ===============================
// ANALYSE D'UNE FRAME (image)
// ===============================
app.post("/api/analyze-frame", uploadImage.single("frame"), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: "Aucune image reçue." });
        }

        if (!hasKeys) {
            return res.json({
                success: true,
                demo: true,
                aiScore: Math.floor(Math.random() * 101)
            });
        }

        const data = await callSightengine(
            IMAGE_URL, req.file.buffer, req.file.mimetype, "frame.jpg"
        );

        const raw = data.type?.ai_generated;

        if (typeof raw !== "number") {
            throw new Error("Le détecteur n'a renvoyé aucun score pour cette image.");
        }

        res.json({
            success: true,
            demo: false,
            aiScore: Math.round(raw * 100)
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// ===============================
// ANALYSE D'UNE VIDÉO COMPLÈTE (modèle vidéo, < 60 s)
// ===============================
app.post("/api/analyze-video", uploadVideo.single("video"), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: "Aucune vidéo reçue." });
        }

        let interval = Number(req.body.interval);
        if (![0.5, 1, 2].includes(interval)) interval = 2;

        // Mode démo : scores aléatoires
        if (!hasKeys) {
            const duration = Number(req.body.duration) || 10;
            const n = Math.min(30, Math.max(1, Math.ceil(duration / interval)));
            const frames = [];
            for (let i = 0; i < n; i++) {
                frames.push({
                    frame: i + 1,
                    time: i * interval,
                    aiScore: Math.floor(Math.random() * 101)
                });
            }
            return res.json({ success: true, demo: true, frames });
        }

        const data = await callSightengine(
            VIDEO_URL,
            req.file.buffer,
            req.file.mimetype,
            req.file.originalname || "video.mp4",
            { interval }
        );

        const rawFrames = data.data?.frames || [];

        if (rawFrames.length === 0) {
            throw new Error("Aucune frame analysée par le détecteur.");
        }

        // On ignore les frames sans score (au lieu de les compter 0)
        const frames = rawFrames
    .map((f, i) => ({
        time: typeof f.info?.position === "number"
            ? f.info.position
            : i * interval,
        raw: f.type?.ai_generated
    }))
    .filter(f => typeof f.raw === "number")
    .map((f, i) => ({
        frame: i + 1,
        time: f.time,
        aiScore: Math.round(f.raw * 100)
    }));

        if (frames.length === 0) {
            throw new Error("Le détecteur n'a renvoyé aucun score exploitable.");
        }

        console.log("Scores des frames :", frames.map((f) => f.aiScore).join(", "));

        res.json({ success: true, demo: false, frames });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// ===============================
// ERREURS (multer, etc.)
// ===============================
app.use((error, req, res, next) => {
    console.error(error);
    res.status(400).json({ success: false, message: error.message });
});

app.listen(PORT, () => {
    console.log("");
    console.log(`Serveur : http://localhost:${PORT}/projet.html`);
    console.log(hasKeys ? "Détecteur : Sightengine" : "MODE DÉMO (pas de clés API)");
    console.log("");
});