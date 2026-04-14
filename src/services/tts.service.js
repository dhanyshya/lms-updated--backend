const fs = require('fs');
const path = require('path');

let KokoroTTS;

class TTSService {
    constructor() {
        this.tts = null;
        this.modelId = "onnx-community/Kokoro-82M-v1.0-ONNX";
        this.cacheDir = path.join(__dirname, '../../public/audio');
        this.generatingSet = new Set();
    }

    async init() {
        if (this.tts) return;
        try {
            // Dynamic import for ESM package in CommonJS
            if (!KokoroTTS) {
                const module = await import('kokoro-js');
                KokoroTTS = module.KokoroTTS;
            }
            
            console.log("Loading Kokoro TTS model (this may take a minute on first run)...");
            this.tts = await KokoroTTS.from_pretrained(this.modelId, {
                dtype: "q8",
                device: "cpu",
                cache_dir: path.join(__dirname, '../../models/kokoro_cache')
            });
            console.log("Kokoro TTS model loaded \u2713");
        } catch (err) {
            console.error("Failed to load Kokoro TTS:", err);
            throw err;
        }
    }

    /**
     * Generates or retrieves cached audio for a given text.
     * @param {string} text - The text to synthesize
     * @param {string} voice - Voice ID (e.g., 'af_heart', 'am_adam')
     * @param {string} subtopicId - Unique ID for caching
     * @returns {string} - Public URL to the audio file
     */
    async generate(text, voice, subtopicId) {
        await this.init();

        if (!fs.existsSync(this.cacheDir)) {
            fs.mkdirSync(this.cacheDir, { recursive: true });
        }

        const safeId = subtopicId.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        const fileName = `${safeId}.wav`;
        const filePath = path.join(this.cacheDir, fileName);

        // 1. Return cached file if it exists
        if (fs.existsSync(filePath)) {
            return `/audio/${fileName}`;
        }

        // 2. Prevent duplicate simultaneous generation
        if (this.generatingSet.has(fileName)) {
            // Poll for completion (simple await loop)
            while (this.generatingSet.has(fileName)) {
                await new Promise(resolve => setTimeout(resolve, 500));
            }
            return `/audio/${fileName}`;
        }

        this.generatingSet.add(fileName);

        // 3. Generate new audio
        try {
            console.log(`[TTS] Generating with voice: ${voice || 'default (af_heart)'} for ${subtopicId}`);
            const audio = await this.tts.generate(text, { voice: voice || 'af_heart' });
            await audio.save(filePath);
            return `/audio/${fileName}`;
        } catch (err) {
            console.error("TTS Generation Error:", err);
            throw err;
        } finally {
            this.generatingSet.delete(fileName);
        }
    }
}

module.exports = new TTSService();
