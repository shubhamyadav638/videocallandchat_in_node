const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

const rooms = {}; // roomId -> [socketIds]

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.on("join-room", (roomId) => {
    if (!rooms[roomId]) rooms[roomId] = [];
    rooms[roomId].push(socket.id);
    socket.join(roomId);

    // Notify existing users
    socket.to(roomId).emit("user-connected", socket.id);

    // Send current users to the joining user
    socket.emit(
      "all-users",
      rooms[roomId].filter((id) => id !== socket.id)
    );

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
      rooms[roomId] = rooms[roomId].filter((id) => id !== socket.id);
      socket.to(roomId).emit("user-disconnected", socket.id);
    });

    // Relay offers, answers, and ICE candidates
    socket.on("offer", (data) => {
      socket.to(data.target).emit("offer", { sdp: data.sdp, from: socket.id });
    });

    socket.on("answer", (data) => {
      socket.to(data.target).emit("answer", { sdp: data.sdp, from: socket.id });
    });

    socket.on("ice-candidate", (data) => {
      socket
        .to(data.target)
        .emit("ice-candidate", { candidate: data.candidate, from: socket.id });
    });
  });
});

server.listen(3000, () =>
  console.log("Server running on http://localhost:3000")
);
