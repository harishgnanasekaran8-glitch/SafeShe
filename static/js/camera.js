
// ==========================================
// SAFESHE - EMERGENCY VIDEO RECORDING
// ==========================================

const cameraButton = document.getElementById("cameraButton");
const videoPreview = document.getElementById("videoPreview");
const cameraStatus = document.getElementById("cameraStatus");

let cameraStream = null;
let mediaRecorder = null;
let recordedChunks = [];
let isRecording = false;

// Display camera messages
function updateCameraStatus(message) {
    if (cameraStatus) {
        cameraStatus.textContent = message;
    }
}

// Start camera and microphone
async function startCamera() {

    try {

        updateCameraStatus("Requesting camera permission...");

        if (!navigator.mediaDevices ||
            !navigator.mediaDevices.getUserMedia) {

            throw new Error(
                "Camera API is unavailable. Use localhost or HTTPS."
            );
        }

        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: true
        });

        videoPreview.srcObject = cameraStream;
        videoPreview.muted = true;
        videoPreview.style.display = "block";

        await videoPreview.play();

        updateCameraStatus(
            "Camera started successfully. You can now record."
        );

        cameraButton.textContent = "Start Recording";

    } catch (error) {

        console.error("SafeShe Camera Error:", error);

        if (error.name === "NotAllowedError") {
            updateCameraStatus(
                "Camera permission denied. Allow camera and microphone in Chrome settings."
            );
        } else if (error.name === "NotFoundError") {
            updateCameraStatus(
                "No camera or microphone was found."
            );
        } else if (error.name === "NotReadableError") {
            updateCameraStatus(
                "Camera is being used by another application. Close it and retry."
            );
        } else {
            updateCameraStatus(error.message);
        }

        cameraButton.textContent = "Try Camera Again";
    }
}

// Start recording
function startRecording() {

    if (!cameraStream) {
        updateCameraStatus("Please start the camera first.");
        return;
    }

    recordedChunks = [];

    try {

        let options = {};

        if (MediaRecorder.isTypeSupported("video/webm;codecs=vp9")) {
            options.mimeType = "video/webm;codecs=vp9";
        } else if (MediaRecorder.isTypeSupported("video/webm")) {
            options.mimeType = "video/webm";
        }

        mediaRecorder = new MediaRecorder(cameraStream, options);

        mediaRecorder.ondataavailable = function(event) {

            if (event.data && event.data.size > 0) {
                recordedChunks.push(event.data);
            }

        };

        mediaRecorder.onstop = function() {

            const videoBlob = new Blob(recordedChunks, {
                type: mediaRecorder.mimeType || "video/webm"
            });

            const videoURL = URL.createObjectURL(videoBlob);

            const oldLink =
                document.getElementById("videoDownloadLink");

            if (oldLink) {
                oldLink.remove();
            }

            const downloadLink = document.createElement("a");

            downloadLink.id = "videoDownloadLink";
            downloadLink.href = videoURL;
            downloadLink.download = "SafeShe_Emergency_Video.webm";
            downloadLink.textContent = "Download Recorded Video";
            downloadLink.className = "download-video";

            cameraStatus.insertAdjacentElement(
                "afterend",
                downloadLink
            );

            updateCameraStatus(
                "Video recording completed successfully."
            );

            cameraButton.textContent = "Start Recording";

        };

        mediaRecorder.onerror = function(event) {

            console.error("Recording error:", event.error);

            updateCameraStatus("Video recording failed.");

        };

        mediaRecorder.start();

        isRecording = true;

        cameraButton.textContent = "Stop Recording";

        updateCameraStatus("Recording in progress...");

    } catch (error) {

        console.error(error);

        updateCameraStatus(
            "Unable to start recording: " + error.message
        );

    }
}

// Stop recording
function stopRecording() {

    if (mediaRecorder &&
        mediaRecorder.state === "recording") {

        mediaRecorder.stop();
        isRecording = false;

    }

}

// Camera button
if (cameraButton) {

    cameraButton.addEventListener("click", async function() {

        if (isRecording) {

            stopRecording();

        } else if (!cameraStream) {

            await startCamera();

        } else {

            startRecording();

        }

    });

} else {

    console.error("SafeShe: cameraButton was not found.");

}

// Release camera when leaving page
window.addEventListener("beforeunload", function() {

    if (cameraStream) {

        cameraStream.getTracks().forEach(function(track) {
            track.stop();
        });

    }

});
