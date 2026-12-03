import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import Group from "../model/Group.model.js";
import Message from "../model/Message.model.js";
import User from "../model/User.model.js";
import { corsOptions } from "../config/cors.js";
import { sendPushToUsers } from "../services/notification.service.js";

export const setupSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: corsOptions,
  });

  // ─── Auth middleware ──────────────────────────────────────────────────────
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Not authenticated"));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);
      if (!user) return next(new Error("User not found"));

      socket.user = user;
      next();
    } catch (error) {
      next(new Error("Invalid token"));
    }
  });

  // ─── Connection ──────────────────────────────────────────────────────────
  io.on("connection", (socket) => {
    console.log(`🟢 Socket connected: ${socket.user.fullname}`);

    // Join a group room
    socket.on("joinGroup", async (groupId) => {
      try {
        const group = await Group.findById(groupId);
        if (!group) return socket.emit("error", "Group not found.");

        const isMember = group.members.some(
          (m) => m.toString() === socket.user.id
        );
        if (!isMember) return socket.emit("error", "Not a member.");

        const roomName = `group:${group._id}`;
        socket.join(roomName);
        socket.emit("joinedGroup", { room: roomName });
        console.log(`👥 ${socket.user.fullname} → ${roomName}`);
      } catch (error) {
        socket.emit("error", error.message);
      }
    });

    // Send message
    socket.on("sendMessage", async (data) => {
      try {
        const { groupId, content, type = "text", expiryHours = 24 } = data;

        const group = await Group.findById(groupId);
        if (!group) return socket.emit("error", "Group not found.");

        const isMember = group.members.some(
          (m) => m.toString() === socket.user.id
        );
        if (!isMember) return socket.emit("error", "Not a member.");

        // Only organizer/admin can send "announcement"
        const isOrganizer = group.createdBy.toString() === socket.user.id;
        const isAdmin = socket.user.role === "admin";
        const messageType =
          type === "announcement" && (isOrganizer || isAdmin)
            ? "announcement"
            : "text";

        const message = await Message.create({
          group: group._id,
          sender: socket.user.id,
          content,
          type: messageType,
          expiresAt: new Date(Date.now() + expiryHours * 60 * 60 * 1000),
        });

        await message.populate("sender", "fullname role");

        // Broadcast to everyone in the room
        io.to(`group:${group._id}`).emit("newMessage", message);

        // Push notification failures must not block chat delivery (batched in 1 DB query).
        const recipientIds = group.members.filter(
          (memberId) => memberId.toString() !== socket.user.id
        );
        void sendPushToUsers(recipientIds, {
          title: `💬 ${socket.user.fullname}`,
          body: content.slice(0, 100),
          data: {
            groupId: group._id.toString(),
            eventId: group.event.toString(),
          },
        }).catch((error) => {
          console.error("Group message push failed:", error);
        });
      } catch (error) {
        socket.emit("error", error.message);
      }
    });

    socket.on("disconnect", () => {
      console.log(`🔴 Socket disconnected: ${socket.user.fullname}`);
    });
  });

  return io;
};