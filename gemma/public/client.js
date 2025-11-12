function getCookie(name) {
    const cookies = document.cookie.split("; ");
    for (const cookie of cookies) {
        const [key, value] = cookie.split("=");
        if (key == name) {
            return value;
        }
    }
    return null;
}

function setCookie(name, value, days = 7) {
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = `${name}=${value}; expires=${expires}; path=/`;
}

function openMenu() {
    const menu_overlay = document.querySelector(".menu-overlay");
    menu_overlay.classList.add("active");
}

function closeMenu() {
    const menu_overlay = document.querySelector(".menu-overlay");
    menu_overlay.classList.remove("active");
}

async function* slowType(text, cb) {
    for (const char of text) {
        yield char;
        await new Promise(r => setTimeout(r, 30));
    }
}

async function* slowErase(text) {
    while (text.length > 0) {
        text = text.slice(0, -1);
        yield text;
        await new Promise(r => setTimeout(r, 30));
    }
}

async function cyclePlaceHolder() {
    const promptEl = document.getElementById("prompt");
    if (promptEl.getAttribute("placeholder")?.length > 0) {
        for await (const t of slowErase(promptEl.getAttribute("placeholder"))) {
            promptEl.setAttribute("placeholder", t);
        }
    }
    let texts = [
        "Hello! Can you introduce yourself?",
        "What is parallel programming?",
        "What happened in 1956?",
        "Can you write me a 500 word essay?",
        "Explain quantum physics in simple terms",
        "Tell me a short joke",
        "Summarize the plot of Inception",
        "Give me a fun fact about space",
        "How do I make a perfect cup of coffee?",
        "Translate 'hello' into 5 languages",
        "What's the meaning of life?",
        "Write a poem about autumn",
        "Suggest a random programming project",
        "Explain recursion like I'm 5",
        "Give me tips to improve focus",
        "Tell a short story with a twist ending",
        "Generate a random username",
        "Teach me a new word today"
    ];

    const choice = texts[Math.floor(Math.random() * texts.length)];
    for await (const c of slowType(choice)) {
        promptEl.setAttribute("placeholder", promptEl.getAttribute("placeholder")?.length>0?promptEl.getAttribute("placeholder")+c:""+c);
    }
}
let evtSource = null;
let closeReason = null;
function sendPrompt() {
    if (evtSource) {
        evtSource.close();
        evtSource = null;
    }
    
    const responseEl = document.getElementById("response");
    responseEl.innerHTML = "";

    fetch("/api/status")
    .then(res => res.json())
    .then(async data => {
        if (data.output === "offline") {
            for await (const c of slowType("Model initializing...")) {
                responseEl.innerHTML += c;
            }
        }
    })

    const prompt = document.getElementById("prompt").value;

    const temperature = document.getElementById("tempinput").value;
    const top_k = document.getElementById("top_k").value;
    const top_p = document.getElementById("top_p").value;

    evtSource = new EventSource(`/api/chat?prompt=${encodeURIComponent(prompt)}&temp=${encodeURIComponent(temperature)}&top_k=${encodeURIComponent(top_k)}&top_p=${encodeURIComponent(top_p)}`);

    let boldCounter = 1;
    let codeCounter = 1;
    let streamIndex = 0;

    let streamQueue = Promise.resolve();

    evtSource.onmessage = function(e) {
        let html = e.data;
        if (html === "") {
            console.log("data was empty")
            html = "\n";
        }
        /*
        html = html.replaceAll("<", "&lt;");
        
        if (html.includes("**")) {
            html = html.replaceAll("**", boldCounter % 2 == 1 ? "<span class='bold'>" : "</span>");
            boldCounter++;
        }
        if (html.includes("```")) {
            html = html.replaceAll("```", codeCounter % 2 == 1 ? "<span class='code'>" : "</span>");
            codeCounter++;
        }
*/
        streamQueue = streamQueue.then(async () => {
            if (streamIndex == 0) {
                responseEl.innerHTML = "";
            }
            for await (const c of slowType(html)) {
                if (evtSource === null && closeReason == 1) {
                    throw new Error("rejected")
                };
                responseEl.innerHTML += c;
                responseEl.scrollTop = responseEl.scrollHeight;
            }
            streamIndex++;
        });
    };

    evtSource.addEventListener("done", () => {
        evtSource.close();
        evtSource = null;
        closeReason = 0;
    });

    evtSource.addEventListener("error", () => {
        responseEl.innerHTML += "<br><em>[Error]</em>";
        evtSource.close();
        evtSource = null;
        closeReason = 1;
    });
}

function stopGen() {
    if (evtSource !== null) {
        const responseEl = document.getElementById("response");
        responseEl.innerHTML += "<br><em>[Stopped]</em>";
        console.log("stopping generation")
        evtSource.close();
        evtSource = null;
        closeReason = 0;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("tempinput").value = getCookie("temperature");
    document.getElementById("top_k").value = getCookie("top_k");
    document.getElementById("top_p").value = getCookie("top_p");
    cyclePlaceHolder();
    setInterval(cyclePlaceHolder, 5000)

    document.getElementById("prompt").addEventListener("keydown", (e) => {
        if (e.code == "Enter") {
            if (e.shiftKey) return 0;
            e.preventDefault();
            sendPrompt();
        }
    })

    document.getElementById("tempinput").addEventListener("change", () => {
        console.log(document.getElementById("tempinput").value)
        setCookie("temperature", document.getElementById("tempinput").value);
    })
    document.getElementById("top_k").addEventListener("change", () => {
        console.log(document.getElementById("top_k").value)
        setCookie("top_k", document.getElementById("top_k").value);
    })
    document.getElementById("top_p").addEventListener("change", () => {
        console.log(document.getElementById("top_p").value)
        setCookie("top_p", document.getElementById("top_p").value);
    })


})
