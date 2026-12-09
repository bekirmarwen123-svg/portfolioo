// ======================================================
// CONFIG
// ======================================================
const API_URL = "http://localhost:3000";
const MAX_WIDTH = 1920;         // quasi pleine résolution : garde les artefacts
const MAX_VIDEO_SECONDS = 60;   // limite du modèle vidéo synchrone
const MAX_FRAMES = 30;          // frames max en mode image par image
const THRESHOLD_AI = 65;        // >= 65 : probablement IA
const THRESHOLD_REAL = 35;      // <= 35 : probablement réelle
const AGGREGATION = "average";  // "tophalf", "average" ou "max"

// ======================================================
// ÉLÉMENTS HTML
// ======================================================
const videoInput = document.getElementById("videoInput");
const videoPreview = document.getElementById("videoPreview");
const videoInfo = document.getElementById("videoInfo");
const videoName = document.getElementById("videoName");
const videoSize = document.getElementById("videoSize");
const videoType = document.getElementById("videoType");
const videoDuration = document.getElementById("videoDuration");
const analyzeButton = document.getElementById("analyzeBtn");
const intervalSelect = document.getElementById("frameInterval");

const frameAnalysis = document.getElementById("frameAnalysis");
const frameCanvas = document.getElementById("frameCanvas");
const frameCtx = frameCanvas.getContext("2d");
const currentFrame = document.getElementById("currentFrame");
const frameScore = document.getElementById("frameScore");
const framesResults = document.getElementById("framesResults");
const progressFill = document.getElementById("progressFill");
const progressText = document.getElementById("progressText");
const analysisStatus = document.getElementById("analysisStatus");

const resultSection = document.getElementById("resultSection");
const resultCard = document.getElementById("resultCard");
const finalScore = document.getElementById("finalScore");
const scoreCircle = document.getElementById("scoreCircle");
const statusIcon = document.getElementById("statusIcon");
const statusTitle = document.getElementById("statusTitle");
const statusText = document.getElementById("statusText");
const totalFrames = document.getElementById("totalFrames");

let selectedVideo = null;
let videoURL = null;
let isAnalyzing = false;

// ======================================================
// SÉLECTION DE LA VIDÉO
// ======================================================
videoInput.addEventListener("change", function () {
    const file = videoInput.files[0];
    if (!file) return;

    if (!file.type.startsWith("video/")) {
        alert("Veuillez sélectionner un fichier vidéo.");
        return;
    }

    selectedVideo = file;

    if (videoURL) URL.revokeObjectURL(videoURL);
    videoURL = URL.createObjectURL(file);
    videoPreview.src = videoURL;

    videoName.textContent = file.name;
    videoSize.textContent = formatFileSize(file.size);
    videoType.textContent = file.type;
    videoDuration.textContent = "-";

    videoPreview.addEventListener("loadedmetadata", function () {
        videoDuration.textContent = formatDuration(videoPreview.duration);
    }, { once: true });

    videoInfo.classList.remove("hidden");
    analyzeButton.disabled = false;

    frameAnalysis.classList.add("hidden");
    resultSection.classList.add("hidden");
});

function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + " KB";
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + " MB";
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + " GB";
}

function formatDuration(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}

// ======================================================
// OUTILS VIDÉO
// ======================================================
function loadVideo(url) {
    return new Promise(function (resolve, reject) {
        const video = document.createElement("video");
        video.muted = true;
        video.preload = "auto";
        video.playsInline = true;

        video.addEventListener("loadeddata", function () { resolve(video); }, { once: true });
        video.addEventListener("error", function () {
            reject(new Error("Impossible de lire cette vidéo (format non supporté ?)."));
        }, { once: true });

        video.src = url;
    });
}

function seekTo(video, time) {
    return new Promise(function (resolve, reject) {
        function onSeeked() { cleanup(); resolve(); }
        function onError() { cleanup(); reject(new Error("Erreur de lecture de la vidéo.")); }
        function cleanup() {
            video.removeEventListener("seeked", onSeeked);
            video.removeEventListener("error", onError);
        }
        video.addEventListener("seeked", onSeeked);
        video.addEventListener("error", onError);
        video.currentTime = time;
    });
}

// Dessine la frame courante sur le canvas
function drawFrame(video) {
    const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
    frameCanvas.width = Math.round(video.videoWidth * scale);
    frameCanvas.height = Math.round(video.videoHeight * scale);
    frameCtx.drawImage(video, 0, 0, frameCanvas.width, frameCanvas.height);
}

// Dessine puis convertit en JPEG (haute qualité)
function captureFrame(video) {
    drawFrame(video);
    return new Promise(function (resolve, reject) {
        frameCanvas.toBlob(function (blob) {
            if (blob) resolve(blob);
            else reject(new Error("Impossible de capturer la frame."));
        }, "image/jpeg", 0.95);
    });
}

function setProgress(percent) {
    const p = Math.round(percent);
    progressFill.style.width = p + "%";
    progressText.textContent = p + "%";
}

// ======================================================
// APPELS AU SERVEUR
// ======================================================
async function readJson(response) {
    let data = {};
    try { data = await response.json(); } catch (e) { /* réponse non JSON */ }

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Erreur du serveur.");
    }
    return data;
}

// Mode 1 : toute la vidéo (modèle vidéo)
async function analyzeWholeVideo(file, duration, interval) {
    const formData = new FormData();
    formData.append("interval", interval);
    formData.append("duration", duration);
    formData.append("video", file);

    const response = await fetch(API_URL + "/api/analyze-video", {
        method: "POST",
        body: formData
    });
    return readJson(response);
}

// Mode 2 : une frame (modèle image)
async function scoreFrame(blob, index) {
    const formData = new FormData();
    formData.append("frame", blob, "frame-" + index + ".jpg");

    const response = await fetch(API_URL + "/api/analyze-frame", {
        method: "POST",
        body: formData
    });
    return readJson(response);
}

// ======================================================
// ANALYSE
// ======================================================
analyzeButton.addEventListener("click", function (event) {
    event.preventDefault();
    if (!selectedVideo) {
        alert("Veuillez sélectionner une vidéo.");
        return;
    }
    analyzeVideo();
});

async function analyzeVideo() {
    if (isAnalyzing) return;
    isAnalyzing = true;
    analyzeButton.disabled = true;

    framesResults.innerHTML = "";
    resultSection.classList.add("hidden");
    frameAnalysis.classList.remove("hidden");
    frameAnalysis.scrollIntoView({ behavior: "smooth" });

    setProgress(0);
    analysisStatus.textContent = "Chargement de la vidéo...";
    currentFrame.textContent = "0 / 0";
    frameScore.textContent = "0%";

    try {
        const video = await loadVideo(videoURL);
        const duration = video.duration;

        if (!Number.isFinite(duration) || duration <= 0) {
            throw new Error("Durée de la vidéo invalide.");
        }

        const interval = Number(intervalSelect.value);
        let scores = null;
        let demoMode = false;
        let method = "frames";

        // --- Essai 1 : modèle vidéo (vidéos <= 60 s) ---
        if (duration <= MAX_VIDEO_SECONDS) {
            try {
                analysisStatus.textContent = "Envoi de la vidéo au détecteur IA...";
                setProgress(15);

                const data = await analyzeWholeVideo(selectedVideo, duration, interval);
                setProgress(60);

                demoMode = Boolean(data.demo);
                scores = await replayFrames(video, data.frames);
                method = "video";
            } catch (error) {
                console.warn("Modèle vidéo indisponible :", error.message);
                framesResults.innerHTML = "";
                scores = null;
                analysisStatus.textContent =
                    "Modèle vidéo indisponible, analyse image par image...";
            }
        }

        // --- Essai 2 : image par image ---
        if (!scores) {
            const result = await analyzeFrameByFrame(video, duration, interval);
            scores = result.scores;
            demoMode = result.demo;
        }

        if (scores.length === 0) {
            throw new Error("Aucune frame n'a pu être analysée.");
        }

        displayFinalResult(scores, demoMode, method);
        setProgress(100);
        analysisStatus.textContent = "Analyse terminée.";

    } catch (error) {
        console.error("Erreur :", error);
        analysisStatus.textContent = "Erreur pendant l'analyse.";
        alert("Impossible d'analyser la vidéo : " + error.message);
    } finally {
        isAnalyzing = false;
        analyzeButton.disabled = false;
    }
}

// Affiche une à une les frames reçues du modèle vidéo
async function replayFrames(video, frames) {
    const scores = [];

    for (let i = 0; i < frames.length; i++) {
        const f = frames[i];
        const time = Math.min(f.time, Math.max(0, video.duration - 0.05));

        currentFrame.textContent = (i + 1) + " / " + frames.length;
        analysisStatus.textContent =
            "Résultat de la frame " + (i + 1) + " sur " + frames.length + "...";

        try {
            await seekTo(video, time);
            drawFrame(video);
        } catch (e) {
            // l'image ne s'affiche pas mais le score compte quand même
        }

        frameScore.textContent = f.aiScore + "%";
        addFrameResult(i + 1, f.aiScore, f.time);
        scores.push(f.aiScore);

        setProgress(60 + ((i + 1) / frames.length) * 40);
    }
    return scores;
}

// Analyse image par image (repli / vidéos longues)
async function analyzeFrameByFrame(video, duration, interval) {
    const n = Math.min(MAX_FRAMES, Math.max(1, Math.ceil(duration / interval)));
    const scores = [];
    let demo = false;
    let failedInARow = 0;

    for (let i = 0; i < n; i++) {
        const time = ((i + 0.5) / n) * duration;

        analysisStatus.textContent =
            "Analyse de la frame " + (i + 1) + " sur " + n + "...";
        currentFrame.textContent = (i + 1) + " / " + n;

        try {
            await seekTo(video, time);
            const blob = await captureFrame(video);
            const result = await scoreFrame(blob, i + 1);

            scores.push(result.aiScore);
            if (result.demo) demo = true;
            failedInARow = 0;

            frameScore.textContent = result.aiScore + "%";
            addFrameResult(i + 1, result.aiScore, time);
        } catch (error) {
            console.error("Frame " + (i + 1) + " :", error);
            failedInARow++;
            if (failedInARow >= 3) {
                throw new Error(
                    "Le serveur ne répond pas ou l'API échoue : " + error.message
                );
            }
        }

        setProgress(((i + 1) / n) * 100);
    }
    return { scores: scores, demo: demo };
}

// ======================================================
// AFFICHAGE
// ======================================================
function addFrameResult(frameNumber, aiScore, time) {
    const element = document.createElement("div");
    element.classList.add("frame-result", aiScore > 50 ? "ai" : "real");
    element.title = "À " + formatDuration(time);

    const number = document.createElement("div");
    number.classList.add("frame-result-number");
    number.textContent = "Frame " + frameNumber;

    const score = document.createElement("div");
    score.classList.add("frame-result-score");
    score.textContent = aiScore + "%";

    element.appendChild(number);
    element.appendChild(score);
    framesResults.appendChild(element);
}

const VERDICTS = {
    ai: {
        cssClass: "ai-result",
        icon: "⚠️",
        title: "Probablement générée par IA",
        color: "#dc2626"
    },
    uncertain: {
        cssClass: "uncertain-result",
        icon: "❓",
        title: "Résultat incertain",
        color: "#d97706"
    },
    real: {
        cssClass: "real-result",
        icon: "✅",
        title: "Probablement réelle",
        color: "#15803d"
    }
};

function getVerdict(score) {
    if (score >= THRESHOLD_AI) return "ai";
    if (score <= THRESHOLD_REAL) return "real";
    return "uncertain";
}

// Calcule le score final selon la méthode choisie
function computeFinalScore(scores) {
    const sorted = scores.slice().sort(function (a, b) { return b - a; });
    const sum = function (arr) {
        return arr.reduce(function (a, b) { return a + b; }, 0);
    };

    if (AGGREGATION === "max") {
        return sorted[0];
    }

    if (AGGREGATION === "tophalf") {
        // Moyenne de la moitié des frames les plus suspectes
        const half = sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 2)));
        return Math.round(sum(half) / half.length);
    }

    return Math.round(sum(scores) / scores.length);
}

function displayFinalResult(scores, demoMode, method) {
    console.log("Scores des frames :", scores);

    const plainAverage = Math.round(
        scores.reduce(function (a, b) { return a + b; }, 0) / scores.length
    );
    const final = computeFinalScore(scores);
    const max = Math.max.apply(null, scores);
    const flagged = scores.filter(function (s) { return s > 50; }).length;

    const kind = getVerdict(final);
    const verdict = VERDICTS[kind];

    finalScore.textContent = final + "%";
    totalFrames.textContent = scores.length;

    resultCard.classList.remove("ai-result", "real-result", "uncertain-result");
    resultCard.classList.add(verdict.cssClass);
    resultCard.style.animation = kind === "ai" ? "aiPulse 2s infinite" : "none";

    scoreCircle.style.setProperty("--score-angle", (final * 3.6) + "deg");

    statusIcon.textContent = verdict.icon;
    statusTitle.textContent = verdict.title;
    statusTitle.style.color = verdict.color;

    let text =
        "Score final : " + final + "% (moyenne simple : " + plainAverage + "%). " +
        flagged + " frame(s) sur " + scores.length + " dépassent 50% " +
        "(maximum : " + max + "%). " +
        "Méthode : " + (method === "video" ? "modèle vidéo" : "analyse image par image") + ".";

    if (kind === "uncertain") {
        text += " Le score est entre " + THRESHOLD_REAL + "% et " + THRESHOLD_AI +
                "% : le détecteur n'est pas assez sûr pour conclure.";
    }
    if (demoMode) {
        text += " ⚠️ MODE DÉMO : scores aléatoires, pas une vraie analyse.";
    }

    statusText.textContent = text;

    resultSection.classList.remove("hidden");
    resultSection.scrollIntoView({ behavior: "smooth" });
}