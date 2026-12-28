import React, { useCallback, useEffect, useRef, useState } from "react";
import { MdCameraAlt, MdRefresh } from "react-icons/md";
import AppModal from "../Common/AppModal";
import Button from "../Common/Button";
import "./SelfieCaptureModal.css";

const MAX_WIDTH = 480;
const QUALITY = 0.72;

/** Draws a video frame or image to a small JPEG data URL (about 30–60 KB). */
const toJpeg = (source, width, height) => {
  const scale = Math.min(1, MAX_WIDTH / (width || MAX_WIDTH));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((width || MAX_WIDTH) * scale);
  canvas.height = Math.round((height || MAX_WIDTH) * scale);
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", QUALITY);
};

/**
 * Takes a live selfie before a punch when the organization requires one.
 * Uses the front camera; falls back to the phone's camera picker when live
 * video is not available.
 */
function SelfieCaptureModal({ show, onCancel, onCapture, punchLabel = "Punch in", busy = false }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileRef = useRef(null);
  const [photo, setPhoto] = useState(null);
  const [cameraError, setCameraError] = useState("");
  const [starting, setStarting] = useState(false);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks?.().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Live camera is not available here. Use the button below to take a photo.");
      return;
    }
    setStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => null);
      }
    } catch (error) {
      setCameraError(
        error?.name === "NotAllowedError"
          ? "Camera is blocked. Allow camera for this site in your browser settings, or take a photo below."
          : "Could not open the camera. Take a photo below instead."
      );
    } finally {
      setStarting(false);
    }
  }, []);

  useEffect(() => {
    if (show && !photo) startCamera();
    if (!show) {
      stopCamera();
      setPhoto(null);
      setCameraError("");
    }
    return undefined;
  }, [show, photo, startCamera, stopCamera]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    setPhoto(toJpeg(video, video.videoWidth, video.videoHeight));
    stopCamera();
  };

  const onFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => setPhoto(toJpeg(image, image.naturalWidth, image.naturalHeight));
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const retake = () => {
    setPhoto(null);
  };

  const close = () => {
    stopCamera();
    onCancel?.();
  };

  return (
    <AppModal
      show={show}
      onHide={close}
      size="sm"
      centered
      backdrop="static"
      title="Take a selfie to punch"
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={busy}>
            Cancel
          </Button>
          {photo ? (
            <Button variant="primary" onClick={() => onCapture?.(photo)} loading={busy}>
              {punchLabel}
            </Button>
          ) : (
            <Button
              variant="primary"
              icon={MdCameraAlt}
              onClick={capture}
              disabled={Boolean(cameraError) || starting}
            >
              Capture
            </Button>
          )}
        </>
      }
    >
      <div className="selfie-capture">
        <div className="selfie-capture-frame">
          {photo ? (
            <img src={photo} alt="Your selfie" />
          ) : (
            <video ref={videoRef} playsInline muted autoPlay />
          )}
        </div>
        {photo ? (
          <button type="button" className="selfie-capture-link" onClick={retake} disabled={busy}>
            <MdRefresh size={15} aria-hidden="true" /> Retake
          </button>
        ) : null}
        {!photo && cameraError ? (
          <>
            <p className="selfie-capture-note">{cameraError}</p>
            <button type="button" className="selfie-capture-link" onClick={() => fileRef.current?.click()}>
              <MdCameraAlt size={15} aria-hidden="true" /> Take a photo
            </button>
          </>
        ) : null}
        {!photo && !cameraError ? (
          <p className="selfie-capture-note">Your company asks for a photo with each punch.</p>
        ) : null}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="user"
          onChange={onFile}
          hidden
        />
      </div>
    </AppModal>
  );
}

export default SelfieCaptureModal;
