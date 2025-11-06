const socket = io();
const videosContainer = document.getElementById("videos");
const peers = {};
let localStream;

async function init() {
  localStream = await navigator.mediaDevices.getUserMedia({
    video: true,
    audio: true,
  });
  addVideo(localStream, "local");

  const roomId = prompt("Enter room ID:");
  socket.emit("join-room", roomId);

  socket.on("all-users", (users) => {
    users.forEach((userId) => createPeer(userId, true));
  });

  socket.on("user-connected", (userId) => {
    createPeer(userId, false);
  });

  socket.on("offer", async ({ sdp, from }) => {
    const pc = createPeer(from, false, true);
    await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    socket.emit("answer", { sdp: answer, target: from });
  });

  socket.on("answer", async ({ sdp, from }) => {
    await peers[from].setRemoteDescription(new RTCSessionDescription(sdp));
  });

  socket.on("ice-candidate", ({ candidate, from }) => {
    peers[from]?.addIceCandidate(new RTCIceCandidate(candidate));
  });

  socket.on("user-disconnected", (userId) => {
    if (peers[userId]) {
      peers[userId].close();
      delete peers[userId];
      document.getElementById(userId)?.remove();
    }
  });
}

function createPeer(userId, isInitiator, isOffer = false) {
  const pc = new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
  });
  peers[userId] = pc;

  localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));

  pc.ontrack = (event) => {
    addVideo(event.streams[0], userId);
  };

  pc.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit("ice-candidate", {
        candidate: event.candidate,
        target: userId,
      });
    }
  };

  if (isInitiator) {
    pc.createOffer().then((offer) => {
      pc.setLocalDescription(offer);
      socket.emit("offer", { sdp: offer, target: userId });
    });
  }

  return pc;
}

function addVideo(stream, id) {
  let video = document.getElementById(id);
  if (!video) {
    video = document.createElement("video");
    video.id = id;
    video.autoplay = true;
    video.playsInline = true;
    videosContainer.appendChild(video);
  }
  video.srcObject = stream;
}

init();
