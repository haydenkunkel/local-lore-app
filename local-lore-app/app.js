// DOM Elements
const geoBtn = document.getElementById('geo-btn');
const manualForm = document.getElementById('manual-form');
const cityInput = document.getElementById('city-input');
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorText = document.getElementById('error-text');
const resultSection = document.getElementById('result-section');
const resultTitle = document.getElementById('result-title');
const resultImg = document.getElementById('result-img');
const resultText = document.getElementById('result-text');
const speakBtn = document.getElementById('speak-btn');

// --- Event Listeners ---
geoBtn.addEventListener('click', handleGeolocation);
manualForm.addEventListener('submit', handleManualSearch);
speakBtn.addEventListener('click', toggleSpeech);

// Variables for Speech Synthesis
let isSpeaking = false;
let currentUtterance = null;

// --- Browser API 1: Geolocation ---
function handleGeolocation() {
    hideErrorsAndResults();
    showLoading();

    if (!navigator.geolocation) {
        showError("Your browser does not support Geolocation. Please use the manual search.");
        return;
    }

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;
            await reverseGeocode(lat, lon);
        },
        (error) => {
            // Graceful handling of browser API denial
            hideLoading();
            if (error.code === error.PERMISSION_DENIED) {
                showError("Location access denied. No worries, you can type a city name manually!");
            } else {
                showError("Unable to retrieve your location. Please try the manual search.");
            }
        }
    );
}

// --- Data API 1: BigDataCloud (Reverse Geocoding) ---
async function reverseGeocode(lat, lon) {
    try {
        // Free client API, no key needed
        const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
        
        if (!response.ok) throw new Error("Network response was not ok");
        
        const data = await response.json();
        // Fallback hierarchy to ensure we get a usable name
        const locationName = data.city || data.locality || data.principalSubdivision; 
        
        if (locationName) {
            await fetchWikipediaLore(locationName);
        } else {
            throw new Error("Could not determine your city name from coordinates.");
        }
    } catch (error) {
        hideLoading();
        showError("Failed to translate coordinates into a city name. " + error.message);
    }
}

// Manual search handler
async function handleManualSearch(event) {
    event.preventDefault(); // Prevent page reload
    const city = cityInput.value.trim();
    if (city) {
        hideErrorsAndResults();
        showLoading();
        await fetchWikipediaLore(city);
    }
}

// --- Data API 2: Wikipedia REST API ---
async function fetchWikipediaLore(cityName) {
    try {
        const response = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cityName)}`);
        
        if (response.status === 404) {
            hideLoading();
            showError(`We couldn't find a historical summary for "${cityName}". Try searching for a major nearby city!`);
            return;
        }

        if (!response.ok) throw new Error("Wikipedia API error");

        const data = await response.json();
        
        // Handle case where Wikipedia redirects to a disambiguation page rather than a summary
        if (data.type === "disambiguation") {
            hideLoading();
            showError(`"${cityName}" is too broad. Please try a more specific city name.`);
            return;
        }

        displayResults(data.title, data.extract, data.thumbnail);

    } catch (error) {
        hideLoading();
        showError("Failed to fetch historical lore. Please try again later.");
    }
}

// --- Browser API 2: Web Speech API ---
function toggleSpeech() {
    const textToRead = resultText.textContent;
    
    if (isSpeaking) {
        window.speechSynthesis.cancel();
        isSpeaking = false;
        speakBtn.innerHTML = '<span class="icon">🔊</span> Read Aloud';
        return;
    }

    if ('speechSynthesis' in window) {
        // Cancel any pending speech before starting new
        window.speechSynthesis.cancel(); 
        
        currentUtterance = new SpeechSynthesisUtterance(textToRead);
        
        // Optional: Tweak voice properties
        currentUtterance.rate = 0.9; 
        currentUtterance.pitch = 1;

        currentUtterance.onend = () => {
            isSpeaking = false;
            speakBtn.innerHTML = '<span class="icon">🔊</span> Read Aloud';
        };

        window.speechSynthesis.speak(currentUtterance);
        isSpeaking = true;
        speakBtn.innerHTML = '<span class="icon">⏸️</span> Stop Reading';
    } else {
        alert("Sorry, your browser doesn't support text-to-speech.");
    }
}

// --- UI Helper Functions ---
function displayResults(title, text, thumbnailObj) {
    hideLoading();
    resultTitle.textContent = `The Lore of ${title}`;
    resultText.textContent = text;

    if (thumbnailObj && thumbnailObj.source) {
        resultImg.src = thumbnailObj.source;
        // Updating semantic alt text dynamically
        resultImg.alt = `Historical image representing ${title}`; 
        resultImg.classList.remove('hidden');
    } else {
        resultImg.classList.add('hidden');
    }

    // Reset speech state if results change
    window.speechSynthesis.cancel();
    isSpeaking = false;
    speakBtn.innerHTML = '<span class="icon">🔊</span> Read Aloud';

    resultSection.classList.remove('hidden');
}

function showLoading() {
    loadingState.classList.remove('hidden');
}

function hideLoading() {
    loadingState.classList.add('hidden');
}

function showError(message) {
    errorText.textContent = message;
    errorState.classList.remove('hidden');
}

function hideErrorsAndResults() {
    errorState.classList.add('hidden');
    resultSection.classList.add('hidden');
}