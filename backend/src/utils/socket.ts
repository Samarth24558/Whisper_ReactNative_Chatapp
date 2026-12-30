import { Socket, Server as SocketServer } from "socket.io";
import { Server as HttpServer } from "http";
import { verifyToken } from "@clerk/backend";
import { Message } from "../models/Message";
import { Chat } from "../models/Chat";
import { User } from "../models/User";

// store online users in memory: userId -> socketId
export const onlineUsers: Map<string, string> = new Map();

async function sendExpoPushNotifications(
  pushTokens: string[],
  title: string,
  body: string,
  data: Record<string, string>
) {
  if (pushTokens.length === 0) return;

  const response = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(
      pushTokens.map((to) => ({
        to,
        title,
        body,
        sound: "default",
        data,
      }))
    ),
  });

  const result = (await response.json()) as {
    data?: Array<{ status?: string; message?: string; details?: unknown }>;
  };

  if (!response.ok) {
    console.error("Expo push request failed", response.status, result);
    return;
  }

  const errors = result.data?.filter((receipt) => receipt.status === "error") ?? [];
  if (errors.length > 0) {
    console.error("Expo push delivery rejected", errors);
  } else {
    console.log(`Expo push submitted for ${pushTokens.length} device token(s)`);
  }
}

export const initializeSocket = (httpServer: HttpServer) => {
  const allowedOrigins = [
    "http://localhost:8081", // Expo mobile
    "http://localhost:5173", // Vite web dev
    process.env.FRONTEND_URL, // production
  ].filter(Boolean) as string[];

  const io = new SocketServer(httpServer, { cors: { origin: allowedOrigins } });

  // verify socket connection - if the user is authenticated, we will store the user id in the socket

  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token; // this is what user will send from client
    if (!token) return next(new Error("Authentication error"));

    try {
      const session = await verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY! });

      const clerkId = session.sub;

      const user = await User.findOne({ clerkId });
      if (!user) return next(new Error("User not found"));

      socket.data.userId = user._id.toString();

      next();
    } catch (error: any) {
      next(new Error(error));
    }
  });

  // this "connection" event name is special and should be written like this
  // it's the event that is triggered when a new client connects to the server
  io.on("connection", (socket) => {
    const userId = socket.data.userId;

    // send list of currently online users to the newly connected client
    socket.emit("online-users", { userIds: Array.from(onlineUsers.keys()) });

    // store user in the onlineUsers map
    onlineUsers.set(userId, socket.id);

    // notify others that this current user is online
    socket.broadcast.emit("user-online", { userId });

    socket.join(`user:${userId}`);

    socket.on("join-chat", (chatId: string) => {
      socket.join(`chat:${chatId}`);
    });

    socket.on("leave-chat", (chatId: string) => {
      socket.leave(`chat:${chatId}`);
    });

    // handle sending messages
    socket.on("send-message", async (data: { chatId: string; text: string }) => {
      try {
        const { chatId, text } = data;

        const chat = await Chat.findOne({
          _id: chatId,
          participants: userId,
        });

        if (!chat) {
          socket.emit("socket-error", { message: "Chat not found" });
          return;
        }

        const message = await Message.create({
          chat: chatId,
          sender: userId,
          text,
        });

        chat.lastMessage = message._id;
        chat.lastMessageAt = new Date();
        await chat.save();

        await message.populate("sender", "name avatar");

        // emit to chat room (for users inside the chat)
        io.to(`chat:${chatId}`).emit("new-message", message);

        // also emit to participants' personal rooms (for chat list view)
        for (const participantId of chat.participants) {
          io.to(`user:${participantId}`).emit("new-message", message);

          const participantIdString = participantId.toString();
          if (participantIdString === userId || onlineUsers.has(participantIdString)) continue;

          const recipient = await User.findById(participantIdString).select("name pushTokens");
          if (!recipient?.pushTokens?.length) continue;

          const sender = message.sender as unknown as { name?: string };
          await sendExpoPushNotifications(
            recipient.pushTokens,
            sender.name || "New message",
            text,
            {
              chatId: chatId.toString(),
              messageId: message._id.toString(),
            }
          );
        }
      } catch (error) {
        socket.emit("socket-error", { message: "Failed to send message" });
      }
    });

    socket.on("typing", async (data: { chatId: string; isTyping: boolean }) => {
      const typingPayload = {
        userId,
        chatId: data.chatId,
        isTyping: data.isTyping,
      };

      // emit to chat room (for users inside the chat)
      socket.to(`chat:${data.chatId}`).emit("typing", typingPayload);

      // also emit to other participant's personal room (for chat list view)
      try {
        const chat = await Chat.findById(data.chatId);
        if (chat) {
          const otherParticipantId = chat.participants.find((p: any) => p.toString() !== userId);
          if (otherParticipantId) {
            socket.to(`user:${otherParticipantId}`).emit("typing", typingPayload);
          }
        }
      } catch (error) {
        // silently fail - typing indicator is not critical
      }
    });

    socket.on("disconnect", () => {
      onlineUsers.delete(userId);

      // notify others
      socket.broadcast.emit("user-offline", { userId });
    });
  });

  return io;
};
