
// ==========================================
// SAFESHE - MAIN JAVASCRIPT
// ==========================================

// Global variables
let emergencyId = null;
let emergencyActive = false;
let currentLocation = null;
let trustedContacts = [];
let emergencyBusy = false;


// ==========================================
// HTML ELEMENTS
// ==========================================

const sosButton = document.getElementById("sosButton");
const emergencyStatus = document.getElementById("emergencyStatus");
const endEmergencyButton = document.getElementById("endEmergencyButton");

const locationButton = document.getElementById("locationButton");
const locationStatus = document.getElementById("locationStatus");
const mapLink = document.getElementById("mapLink");

const fakeCallButton = document.getElementById("fakeCallButton");
const fakeCallScreen = document.getElementById("fakeCallScreen");
const rejectFakeCall = document.getElementById("rejectFakeCall");
const acceptFakeCall = document.getElementById("acceptFakeCall");


// ==========================================
// STATUS MESSAGE
// ==========================================

function showEmergencyStatus(message) {
    if (emergencyStatus) {
        emergencyStatus.textContent = message;
    }
}


// ==========================================
// LOAD EMERGENCY CONTACTS
// ==========================================

async function loadEmergencyContacts() {
    try {
        const response = await fetch("/api/contacts");

        if (!response.ok) {
            throw new Error("Unable to load contacts");
        }

        trustedContacts = await response.json();

    } catch (error) {
        console.error("Contact loading error:", error);
        trustedContacts = [];
    }
}


// ==========================================
// GET GPS LOCATION
// ==========================================

function getGPSLocation() {
    return new Promise((resolve, reject) => {

        if (!navigator.geolocation) {
            reject(new Error("GPS is not supported"));
            return;
        }

        navigator.geolocation.getCurrentPosition(

            position => {
                const location = {
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    accuracy: position.coords.accuracy
                };

                currentLocation = location;
                resolve(location);
            },

            error => {
                reject(error);
            },

            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 0
            }
        );
    });
}


// ==========================================
// DISPLAY LOCATION
// ==========================================

function displayLocation(location) {

    if (locationStatus) {
        locationStatus.textContent =
            "Location detected successfully!";
    }

    if (mapLink) {
        mapLink.href =
            `https://www.google.com/maps?q=${location.latitude},${location.longitude}`;

        mapLink.hidden = false;
    }
}


// ==========================================
// PREPARE EMERGENCY MESSAGE
// ==========================================

function prepareEmergencySMS(location) {

    const oldSection = document.getElementById("smsAlertButton");

    if (oldSection) {
        oldSection.remove();
    }

    if (!trustedContacts || trustedContacts.length === 0) {
        showEmergencyStatus(
            "SOS is active, but no emergency contacts are saved."
        );
        return;
    }

    const contact = trustedContacts[0];

    const locationText = location
        ? `My location: https://www.google.com/maps?q=${location.latitude},${location.longitude}`
        : "My GPS location is not available yet.";

    const message =
        `EMERGENCY! I need help. Please contact me immediately. ${locationText}`;

    const section = document.createElement("div");

    section.id = "smsAlertButton";
    section.className = "action-card";

    const heading = document.createElement("h3");
    heading.textContent =
        `Emergency message for ${contact.name}`;

    const phone = document.createElement("p");
    phone.textContent = `Phone: ${contact.phone}`;

    const messageBox = document.createElement("textarea");

    messageBox.value = message;
    messageBox.readOnly = true;
    messageBox.rows = 5;
    messageBox.style.width = "100%";

    const copyButton = document.createElement("button");

    copyButton.type = "button";
    copyButton.textContent = "Copy Emergency Message";

    copyButton.addEventListener("click", async () => {

        try {
            await navigator.clipboard.writeText(message);
            copyButton.textContent = "Message Copied!";
        }

        catch (error) {
            messageBox.select();
            document.execCommand("copy");
            copyButton.textContent = "Message Copied!";
        }
    });

    const whatsappButton = document.createElement("button");

    whatsappButton.type = "button";
    whatsappButton.textContent = "Send through WhatsApp";

    whatsappButton.addEventListener("click", () => {

        const number = contact.phone.replace(/\D/g, "");

        if (!number) {
            alert("Please check the saved contact phone number.");
            return;
        }

        const url =
            `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

        window.open(url, "_blank");
    });

    section.append(
        heading,
        phone,
        messageBox,
        copyButton,
        whatsappButton
    );

    if (emergencyStatus) {
        emergencyStatus.insertAdjacentElement("afterend", section);
    }
}


// ==========================================
// ONE-TAP SOS
// ==========================================

async function activateSOS() {

    if (emergencyActive || emergencyBusy) {
        return;
    }

    emergencyBusy = true;

    if (sosButton) {
        sosButton.disabled = true;
    }

    showEmergencyStatus("Starting emergency assistance...");

    try {

        await loadEmergencyContacts();

        // Save SOS immediately without waiting for GPS
        const response = await fetch("/api/emergency", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                latitude: null,
                longitude: null,
                accuracy: null
            })

        });

        if (!response.ok) {
            throw new Error("Unable to activate SOS");
        }

        const result = await response.json();

        emergencyId = result.emergency_id;
        emergencyActive = true;

        showEmergencyStatus(
            "SOS is active. Prepare your emergency message now."
        );

        if (endEmergencyButton) {
            endEmergencyButton.hidden = false;
        }

        if (trustedContacts.length > 0) {
            prepareEmergencySMS(null);
        } else {
            showEmergencyStatus(
                "SOS is active, but no emergency contacts are saved."
            );
        }

        // Get GPS after saving the SOS
        try {

            const location = await getGPSLocation();

            displayLocation(location);

            // Update emergency location in database
            const locationResponse = await fetch(
                `/api/emergency/${emergencyId}/location`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(location)
                }
            );

            if (!locationResponse.ok) {
                console.error("Could not save GPS location.");
            }

            prepareEmergencySMS(location);

        } catch (gpsError) {

            console.error("GPS error:", gpsError);

            if (locationStatus) {
                locationStatus.textContent =
                    "Unable to get GPS location.";
            }

        }

    } catch (error) {

        console.error("SOS error:", error);

        showEmergencyStatus(
            "Unable to activate SOS. Please try again."
        );

        emergencyActive = false;
        emergencyId = null;

    } finally {

        emergencyBusy = false;

        if (sosButton) {
            sosButton.disabled = emergencyActive;
        }

    }
}


// ==========================================
// END EMERGENCY
// ==========================================

async function endEmergency() {

    if (!emergencyActive || !emergencyId) {
        return;
    }

    const confirmEnd = confirm(
        "Are you sure you want to end the emergency?"
    );

    if (!confirmEnd) {
        return;
    }

    try {

        const response = await fetch(
            `/api/emergency/${emergencyId}/end`,
            {
                method: "POST"
            }
        );

        if (!response.ok) {
            throw new Error("Unable to end emergency");
        }

        emergencyActive = false;
        emergencyId = null;

        showEmergencyStatus(
            "Emergency assistance ended."
        );

        if (sosButton) {
            sosButton.disabled = false;
        }

        if (endEmergencyButton) {
            endEmergencyButton.hidden = true;
        }

        const smsSection =
            document.getElementById("smsAlertButton");

        if (smsSection) {
            smsSection.remove();
        }

    } catch (error) {

        console.error(error);

        showEmergencyStatus(
            "Unable to end emergency. Please try again."
        );

    }
}


// ==========================================
// MANUAL LIVE LOCATION
// ==========================================

async function startLiveLocation() {

    if (locationStatus) {
        locationStatus.textContent = "Getting your location...";
    }

    try {

        const location = await getGPSLocation();

        displayLocation(location);

    } catch (error) {

        console.error(error);

        if (locationStatus) {
            locationStatus.textContent =
                "Location permission denied or unavailable.";
        }

    }
}


// ==========================================
// FAKE CALL
// ==========================================

function startFakeCall() {

    if (fakeCallScreen) {
        fakeCallScreen.hidden = false;
    }

}

function closeFakeCall() {

    if (fakeCallScreen) {
        fakeCallScreen.hidden = true;
    }

}


// ==========================================
// BUTTON EVENTS
// ==========================================

if (sosButton) {
    sosButton.addEventListener("click", activateSOS);
}

if (endEmergencyButton) {
    endEmergencyButton.addEventListener("click", endEmergency);
}

if (locationButton) {
    locationButton.addEventListener("click", startLiveLocation);
}

if (fakeCallButton) {
    fakeCallButton.addEventListener("click", startFakeCall);
}

if (rejectFakeCall) {
    rejectFakeCall.addEventListener("click", closeFakeCall);
}

if (acceptFakeCall) {
    acceptFakeCall.addEventListener("click", closeFakeCall);
}


// ==========================================
// PAGE START
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    loadEmergencyContacts();

    showEmergencyStatus(
        "Press once to start your emergency assistance."
    );

    if (endEmergencyButton) {
        endEmergencyButton.hidden = true;
    }

});
