// Real WebRTC P2P Voice Chat (Audio Only, up to 4 players, Multiplayer only)
window.DesertVoice = (function() {
  let localStream = null;
  let audioCtx = null;
  let analyser = null;
  let speakTimer = null;
  let micEnabled = false;
  let muted = true;
  let pttActive = false;
  let selfUid = "";
  let onSpeakingChange = null;
  let onStatusChange = null;
  const peers = new Map(); // uid -> { pc, audioEl }
  const remoteSpeaking = new Map();

  const ICE_CONFIG = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" }
    ]
  };

  function setStatus(msg) {
    if (typeof onStatusChange === "function") onStatusChange(msg);
  }

  function applyTrackEnabled() {
    if (!localStream) return;
    const live = micEnabled && (!muted || pttActive);
    localStream.getAudioTracks().forEach((tr) => { tr.enabled = live; });
    setStatus(live ? window.t("voice_live") : window.t("voice_muted"));
  }

  async function enableMic(uid, speakingCb, statusCb) {
    selfUid = uid || selfUid;
    onSpeakingChange = speakingCb || onSpeakingChange;
    onStatusChange = statusCb || onStatusChange;

    if (localStream) {
      micEnabled = true;
      muted = false;
      applyTrackEnabled();
      return true;
    }

    if (window.DesertBridge && typeof window.DesertBridge.requestMicPermission === "function") {
      try { window.DesertBridge.requestMicPermission(); } catch (_) {}
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus(window.t("voice_denied"));
      return false;
    }

    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      });
      micEnabled = true;
      muted = false;
      applyTrackEnabled();

      // Speaking indicator analyzer
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        audioCtx = new AC();
        const src = audioCtx.createMediaStreamSource(localStream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        let prevSpeaking = false;
        speakTimer = setInterval(() => {
          if (!analyser || (!micEnabled) || (muted && !pttActive)) {
            if (prevSpeaking) {
              prevSpeaking = false;
              if (onSpeakingChange) onSpeakingChange(false);
            }
            return;
          }
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          const nowSpeaking = avg > 18;
          if (nowSpeaking !== prevSpeaking) {
            prevSpeaking = nowSpeaking;
            if (onSpeakingChange) onSpeakingChange(nowSpeaking);
          }
        }, 180);
      }

      // Attach track to any existing peer connections
      peers.forEach(({ pc }) => {
        localStream.getTracks().forEach((tr) => {
          try { pc.addTrack(tr, localStream); } catch (_) {}
        });
      });

      setStatus(window.t("voice_ready"));
      return true;
    } catch (e) {
      setStatus(window.t("voice_denied"));
      return false;
    }
  }

  function toggleMute() {
    if (!localStream) return false;
    muted = !muted;
    applyTrackEnabled();
    return !muted;
  }

  function setPushToTalk(active) {
    pttActive = !!active;
    if (localStream) applyTrackEnabled();
  }

  function sendSignal(toUid, payload) {
    if (window.DesertBridge && typeof window.DesertBridge.sendVoiceSignal === "function") {
      try {
        window.DesertBridge.sendVoiceSignal(JSON.stringify({ toUid, ...payload }));
      } catch (_) {}
    }
  }

  function getOrCreatePeer(remoteUid) {
    if (peers.has(remoteUid)) return peers.get(remoteUid).pc;
    const pc = new RTCPeerConnection(ICE_CONFIG);
    const audioEl = document.createElement("audio");
    audioEl.autoplay = true;
    audioEl.playsInline = true;
    document.body.appendChild(audioEl);

    if (localStream) {
      localStream.getTracks().forEach((tr) => {
        try { pc.addTrack(tr, localStream); } catch (_) {}
      });
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        sendSignal(remoteUid, {
          kind: "ice",
          candidate: ev.candidate.candidate || "",
          sdpMid: ev.candidate.sdpMid || "",
          sdpMLineIndex: ev.candidate.sdpMLineIndex != null ? ev.candidate.sdpMLineIndex : 0
        });
      }
    };

    pc.ontrack = (ev) => {
      if (ev.streams && ev.streams[0]) {
        audioEl.srcObject = ev.streams[0];
        audioEl.play().catch(() => {});
      }
    };

    peers.set(remoteUid, { pc, audioEl });
    return pc;
  }

  async function callPeer(remoteUid) {
    if (!remoteUid || remoteUid === selfUid || !selfUid) return;
    if (selfUid > remoteUid) return; // deterministic initiator avoids glare
    try {
      const pc = getOrCreatePeer(remoteUid);
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      sendSignal(remoteUid, { kind: "offer", sdp: offer.sdp || "" });
    } catch (_) {}
  }

  async function handleSignal(sig) {
    if (!sig || !sig.fromUid || sig.fromUid === selfUid) return;
    try {
      const pc = getOrCreatePeer(sig.fromUid);
      if (sig.kind === "offer" && sig.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription({ type: "offer", sdp: sig.sdp }));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal(sig.fromUid, { kind: "answer", sdp: answer.sdp || "" });
      } else if (sig.kind === "answer" && sig.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription({ type: "answer", sdp: sig.sdp }));
      } else if (sig.kind === "ice" && sig.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate({
          candidate: sig.candidate,
          sdpMid: sig.sdpMid || "",
          sdpMLineIndex: sig.sdpMLineIndex != null ? sig.sdpMLineIndex : 0
        }));
      }
    } catch (_) {}
  }

  function syncMembers(uids, self) {
    selfUid = self;
    const active = new Set(uids || []);
    peers.forEach((entry, uid) => {
      if (!active.has(uid)) {
        try { entry.pc.close(); } catch (_) {}
        if (entry.audioEl.parentNode) entry.audioEl.parentNode.removeChild(entry.audioEl);
        peers.delete(uid);
      }
    });
    (uids || []).forEach((uid) => {
      if (uid !== selfUid && !peers.has(uid)) {
        callPeer(uid);
      }
    });
  }

  function cleanup() {
    if (speakTimer) clearInterval(speakTimer);
    speakTimer = null;
    if (localStream) {
      localStream.getTracks().forEach((tr) => tr.stop());
      localStream = null;
    }
    if (audioCtx) {
      try { audioCtx.close(); } catch (_) {}
      audioCtx = null;
    }
    peers.forEach((entry) => {
      try { entry.pc.close(); } catch (_) {}
      if (entry.audioEl.parentNode) entry.audioEl.parentNode.removeChild(entry.audioEl);
    });
    peers.clear();
    micEnabled = false;
    muted = true;
    pttActive = false;
  }

  return {
    enableMic,
    toggleMute,
    setPushToTalk,
    handleSignal,
    syncMembers,
    cleanup,
    isMuted: () => muted,
    isEnabled: () => micEnabled,
    remoteSpeaking
  };
})();
