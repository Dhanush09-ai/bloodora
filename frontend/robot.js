
// ============================================
// BLOODORA AI - CHATBOT JAVASCRIPT
// ============================================

// DOM Elements
const robotButton = document.getElementById("robotButton");
const chatWidget = document.getElementById("chatWidget");
const closeChat = document.getElementById("closeChat");

const chatForm = document.getElementById("chatForm");
const userInput = document.getElementById("userInput");
const chatMessages = document.getElementById("chatMessages");
const sendButton = document.getElementById("sendButton");

// Backend URL
const API_URL = "http://127.0.0.1:8000";

// Conversation and location
let conversationHistory = [];
let userLocation = null;

// Drag variables
let isDragging = false;
let hasMoved = false;
let startX = 0;
let startY = 0;
let offsetX = 0;
let offsetY = 0;


// ============================================
// CHECK REQUIRED ELEMENTS
// ============================================

if (
    !robotButton ||
    !chatWidget ||
    !closeChat ||
    !chatForm ||
    !userInput ||
    !chatMessages ||
    !sendButton
) {
    console.error("BloodOra AI: Required HTML elements are missing.");
    throw new Error("Chatbot initialization failed.");
}


// ============================================
// CHECK MARKDOWN LIBRARIES
// ============================================

if (
    typeof marked === "undefined" ||
    typeof DOMPurify === "undefined"
) {
    console.error("Marked.js or DOMPurify failed to load.");
}


// ============================================
// OPEN CHATBOT
// ============================================

function openChat() {
    chatWidget.classList.add("active");

    robotButton.setAttribute(
        "aria-expanded",
        "true"
    );

    userInput.focus();
}


// ============================================
// CLOSE CHATBOT
// ============================================

function closeChatWindow() {
    chatWidget.classList.remove("active");

    robotButton.setAttribute(
        "aria-expanded",
        "false"
    );
}


// ============================================
// ROBOT BUTTON CLICK
// ============================================

robotButton.addEventListener("click", () => {

    if (hasMoved || robotButton.dataset.dragged === "true") {
        return;
    }

    if (chatWidget.classList.contains("active")) {
        closeChatWindow();
    } else {
        openChat();
    }
});

closeChat.addEventListener(
    "click",
    closeChatWindow
);


// ============================================
// DRAG FUNCTIONALITY
// ============================================

robotButton.addEventListener("pointerdown", (event) => {

    isDragging = true;
    hasMoved = false;

    const rect = robotButton.getBoundingClientRect();

    startX = event.clientX;
    startY = event.clientY;

    offsetX = event.clientX - rect.left;
    offsetY = event.clientY - rect.top;

    robotButton.style.left = rect.left + "px";
    robotButton.style.top = rect.top + "px";

    robotButton.style.right = "auto";
    robotButton.style.bottom = "auto";

    robotButton.setPointerCapture(event.pointerId);
});


robotButton.addEventListener("pointermove", (event) => {

    if (!isDragging) return;

    const moveX = event.clientX - startX;
    const moveY = event.clientY - startY;

    if (
        Math.abs(moveX) > 5 ||
        Math.abs(moveY) > 5
    ) {
        hasMoved = true;
    }

    if (!hasMoved) return;

    const maxX =
        window.innerWidth - robotButton.offsetWidth;

    const maxY =
        window.innerHeight - robotButton.offsetHeight;

    const x = Math.max(
        0,
        Math.min(event.clientX - offsetX, maxX)
    );

    const y = Math.max(
        0,
        Math.min(event.clientY - offsetY, maxY)
    );

    robotButton.style.left = x + "px";
    robotButton.style.top = y + "px";
});


function stopDragging() {

    if (!isDragging) return;

    isDragging = false;

    if (hasMoved) {

        robotButton.dataset.dragged = "true";

        setTimeout(() => {

            robotButton.dataset.dragged = "false";
            hasMoved = false;

        }, 150);
    }
}


robotButton.addEventListener(
    "pointerup",
    stopDragging
);

robotButton.addEventListener(
    "pointercancel",
    stopDragging
);


// ============================================
// MARKDOWN MESSAGE RENDERING
// ============================================

function addMessage(text, sender) {

    const message = document.createElement("div");

    message.className = "message " + sender;

    if (sender === "bot") {

        if (
            typeof marked !== "undefined" &&
            typeof DOMPurify !== "undefined"
        ) {

            const html = marked.parse(text, {
                gfm: true,
                breaks: true
            });

            message.innerHTML =
                DOMPurify.sanitize(html);

        } else {

            message.textContent = text;

        }

    } else {

        // User messages remain plain text
        message.textContent = text;

    }

    chatMessages.appendChild(message);

    chatMessages.scrollTop =
        chatMessages.scrollHeight;

    return message;
}


// ============================================
// GET USER LOCATION
// ============================================

function getUserLocation() {

    return new Promise((resolve, reject) => {

        if (!navigator.geolocation) {

            reject(
                new Error("Geolocation is not supported.")
            );

            return;
        }

        navigator.geolocation.getCurrentPosition(

            (position) => {

                userLocation = {
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude
                };

                console.log(
                    "User location:",
                    userLocation
                );

                resolve(userLocation);
            },

            (error) => {

                reject(error);

            },

            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 60000
            }
        );
    });
}


// ============================================
// SEND MESSAGE TO FASTAPI
// ============================================

chatForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const message = userInput.value.trim();

    if (!message || sendButton.disabled) {
        return;
    }

    // Display user message
    addMessage(message, "user");

    userInput.value = "";

    sendButton.disabled = true;

    // Loading message
    const loading = addMessage(
        "BloodOra AI is thinking...",
        "bot"
    );

    try {

        let locationForRequest = null;

        // Check if location is needed
        const needsLocation =
            /\b(near me|nearby|nearest|around me)\b/i.test(message);

        // Request browser location when required
        if (needsLocation) {

            try {

                locationForRequest =
                    await getUserLocation();

            } catch (error) {

                loading.textContent =
                    "Please enable location access or mention your city to find nearby facilities.";

                console.error(
                    "Location error:",
                    error
                );

                return;
            }
        }

        // Send request to FastAPI
        const response = await fetch(
            `${API_URL}/chat`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({

                    message: message,

                    history: conversationHistory,

                    latitude:
                        locationForRequest?.latitude ?? null,

                    longitude:
                        locationForRequest?.longitude ?? null

                })
            }
        );

        // Parse response
        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.detail || "Server error"
            );
        }

        // Render AI response as Markdown
        const reply =
            typeof data.reply === "string"
                ? data.reply
                : "Sorry, I couldn't generate a response.";

        if (
            typeof marked !== "undefined" &&
            typeof DOMPurify !== "undefined"
        ) {

            loading.innerHTML = DOMPurify.sanitize(
                marked.parse(reply, {
                    gfm: true,
                    breaks: true
                })
            );

        } else {

            loading.textContent = reply;

        }

        chatMessages.scrollTop =
            chatMessages.scrollHeight;

        // Update conversation history
        conversationHistory.push(

            {
                role: "user",
                content: message
            },

            {
                role: "assistant",
                content: reply
            }

        );

        // Keep last 10 messages
        conversationHistory =
            conversationHistory.slice(-10);

    } catch (error) {

        console.error(
            "BloodOra AI Error:",
            error
        );

        loading.textContent =
            "Unable to connect to BloodOra AI. Please check your server and try again.";

        loading.classList.add("error");

    } finally {

        sendButton.disabled = false;

        userInput.focus();

    }

});


// ============================================
// END OF BLOODORA AI
// ============================================
