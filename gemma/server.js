const express = require("express");
const axios = require("axios");
const cors = require("cors");
const path = require("path");
const { constants } = require("buffer");
const child_process = require("child_process")

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

process.on("uncaughtException", (err) => {
    console.warn("Ignored uncaught exception:", err);
});

process.on("unhandledRejection", (reason, promise) => {
    console.warn("Ignored unhandled rejection:", reason);
});


const OLLAMA_API = "http://127.0.0.1:11434/api/generate";

app.get("/api/status", (req, res) => {
    const child = child_process.spawn("ps aux | grep ollama/models | grep -v grep", {
        shell: true,
        cwd: process.cwd(),
        env: process.env,
        stdio: ["pipe", "pipe", "pipe"]
    });

    let output = "offline";

    child.stdout.on("data", (data) => {
        if(data.toString().includes("ollama/models")) {
            output = "standby";
        }
    });

    child.stderr.on("data", (data) => {
        console.error("stderr:", data.toString());
    });

    child.on("close", (code) => {
        res.send({ code, output: output.trim() });
    });
});

app.get("/api/chat", async (req, res) => {
    try {
        const prompt = req.query.prompt || "";
        const temp = Number(req.query.temp) || 0.7;
        const tp_k = Number(req.query.top_k) || 50;
        const tp_p = Number(req.query.top_p) || 0.95;

        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");
        console.log(tp_k)
        console.log(tp_p)
        const response = await axios.post(OLLAMA_API, {
            model: "gemma3:4b_mod",
            prompt: prompt,
            stream: true,
            options: {
                temperature: temp,
                top_k: tp_k,
                top_p: tp_p
            }
        }, { responseType: "stream" });
        
        req.on("close", () => {
            response.data.destroy();
        })

        response.data.on("data", (chunk) => {
            const parsed = JSON.parse(chunk.toString());
            console.log(parsed)
            res.write(`data: ${parsed.response}\n\n`);
        });


        response.data.on("end", () => {
            res.write("event: done\ndata: \n\n");
            res.end();
        });

        response.data.on("error", (err) => {
            console.error(err);
            res.write("event: error\ndata: Failed to stream from Ollama\n\n");
            res.end();
        });

    } catch (err) {
        console.error(err.message);
        res.write("event: error\ndata: Failed to reach Ollama\n\n");
        res.end();
    }
});


app.listen(PORT, "0.0.0.0", () => {
    console.log(`Backend running at http://localhost:${PORT}`);
});
